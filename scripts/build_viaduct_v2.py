"""
Blender 5.3.1 — Phase 3.8: Realistic Viaduct Bridge Reconstruction
Creates:
  1. public/story/models/viaduct-bridge-v2.glb (Meshopt-ready, metric UVs, COLOR_0 weathering, CC0 PBR)
  2. scratch/viaduct-v2-renders/{01_full_bridge,02_side_arches,03_traveller_walkway,04_underside,05_island_connections}.png
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_GLB = os.path.join(ROOT_DIR, "public", "story", "models", "viaduct-bridge-v2.glb")
TEX_ROOT = os.path.join(ROOT_DIR, "public", "story", "textures")
RENDER_DIR = os.path.join(ROOT_DIR, "scratch", "viaduct-v2-renders")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_image(path, colorspace="sRGB"):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_pbr_mat(name, tex_folder, tint_rgb, tex_strength=0.40, roughness_base=0.82, normal_strength=0.55):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"

    folder = os.path.join(TEX_ROOT, tex_folder)
    diff_path = os.path.join(folder, "diffuse.jpg")
    nor_path = os.path.join(folder, "nor_gl.jpg")
    rough_path = os.path.join(folder, "rough.jpg")

    if os.path.exists(diff_path):
        tex_diff = nt.nodes.new("ShaderNodeTexImage")
        tex_diff.image = load_image(diff_path, "sRGB")
        mix_tex = nt.nodes.new("ShaderNodeMix")
        mix_tex.data_type = "RGBA"
        mix_tex.blend_type = "MULTIPLY"
        mix_tex.inputs["Factor"].default_value = tex_strength
        mix_tex.inputs[6].default_value = (*tint_rgb, 1.0)
        nt.links.new(tex_diff.outputs["Color"], mix_tex.inputs[7])

        mix_ao = nt.nodes.new("ShaderNodeMix")
        mix_ao.data_type = "RGBA"
        mix_ao.blend_type = "MULTIPLY"
        mix_ao.inputs["Factor"].default_value = 1.0
        nt.links.new(mix_tex.outputs[2], mix_ao.inputs[6])
        nt.links.new(vcol.outputs["Color"], mix_ao.inputs[7])
        nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*tint_rgb, 1.0)

    if os.path.exists(rough_path):
        tex_rough = nt.nodes.new("ShaderNodeTexImage")
        tex_rough.image = load_image(rough_path, "Non-Color")
        map_r = nt.nodes.new("ShaderNodeMapRange")
        map_r.inputs["To Min"].default_value = max(0.45, roughness_base - 0.14)
        map_r.inputs["To Max"].default_value = min(0.96, roughness_base + 0.10)
        nt.links.new(tex_rough.outputs["Color"], map_r.inputs["Value"])
        nt.links.new(map_r.outputs["Result"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = roughness_base

    if os.path.exists(nor_path):
        tex_nor = nt.nodes.new("ShaderNodeTexImage")
        tex_nor.image = load_image(nor_path, "Non-Color")
        nor_map = nt.nodes.new("ShaderNodeNormalMap")
        nor_map.inputs["Strength"].default_value = normal_strength
        nt.links.new(tex_nor.outputs["Color"], nor_map.inputs["Color"])
        nt.links.new(nor_map.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_accent_mat(name, base_color, roughness=0.4, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(bm, center, size, mat_index=0, bevel=0.025, segments=1, rot=None, tint=(1.0, 1.0, 1.0), tint_records=None):
    m = Matrix.Translation(center)
    if rot is not None:
        m = m @ rot
    m = m @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_index
        f.smooth = False
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        b_ret = bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segments, affect="EDGES", clamp_overlap=True)
        faces = list({f for f in faces if f.is_valid} | {f for f in b_ret.get("faces", []) if f.is_valid})
        for f in faces:
            f.material_index = mat_index
    if tint_records is not None:
        tint_records.append((faces, tint))
    return verts


def add_cyl(bm, center, r1, r2, h, segs=10, mat_index=0, rot=None, smooth=True, tint=(1.0, 1.0, 1.0), tint_records=None):
    m = Matrix.Translation(center)
    if rot is not None:
        m = m @ rot
    m = m @ Matrix.Rotation(-math.pi * 0.5, 4, "X")
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=m
    )
    faces = list({f for v in ret["verts"] for f in v.link_faces})
    for f in faces:
        f.material_index = mat_index
        f.smooth = smooth
    if tint_records is not None:
        tint_records.append((faces, tint))
    return ret["verts"]


def add_lathe_profile(bm, center, profile_ry, segs=10, mat_index=0, smooth=True, tint=(1.0, 1.0, 1.0), tint_records=None):
    cx, cy, cz = center
    rings = []
    for r, y_off in profile_ry:
        if r <= 0.001:
            rings.append([bm.verts.new((cx, cy + y_off, cz))])
        else:
            ring = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                ring.append(bm.verts.new((cx + math.cos(a) * r, cy + y_off, cz + math.sin(a) * r)))
            rings.append(ring)

    faces = []
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        if len(r0) == 1 and len(r1) > 1:
            for s in range(segs):
                sn = (s + 1) % segs
                f = bm.faces.new((r0[0], r1[sn], r1[s]))
                f.material_index = mat_index
                f.smooth = smooth
                faces.append(f)
        elif len(r1) == 1 and len(r0) > 1:
            for s in range(segs):
                sn = (s + 1) % segs
                f = bm.faces.new((r0[s], r0[sn], r1[0]))
                f.material_index = mat_index
                f.smooth = smooth
                faces.append(f)
        elif len(r0) > 1 and len(r1) > 1:
            for s in range(segs):
                sn = (s + 1) % segs
                f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                f.material_index = mat_index
                f.smooth = smooth
                faces.append(f)

    if tint_records is not None:
        tint_records.append((faces, tint))
    return faces


def add_wedge_voussoir_z(bm, r_in, r_out, a0, a1, cy, cz, width_x, mat_index=0, bevel=0.025, tint=(1.0, 1.0, 1.0), tint_records=None):
    """Wedge-shaped arch stone spanning along Z (bridge axis) with width along X."""
    hx = width_x * 0.5
    pts = [
        Vector((-hx, cy + math.sin(a0) * r_in, cz + math.cos(a0) * r_in)),
        Vector((-hx, cy + math.sin(a0) * r_out, cz + math.cos(a0) * r_out)),
        Vector((-hx, cy + math.sin(a1) * r_out, cz + math.cos(a1) * r_out)),
        Vector((-hx, cy + math.sin(a1) * r_in, cz + math.cos(a1) * r_in)),
        Vector((hx, cy + math.sin(a0) * r_in, cz + math.cos(a0) * r_in)),
        Vector((hx, cy + math.sin(a0) * r_out, cz + math.cos(a0) * r_out)),
        Vector((hx, cy + math.sin(a1) * r_out, cz + math.cos(a1) * r_out)),
        Vector((hx, cy + math.sin(a1) * r_in, cz + math.cos(a1) * r_in)),
    ]
    vs = [bm.verts.new(p) for p in pts]
    faces_idx = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (2, 6, 7, 3), (1, 5, 6, 2), (3, 7, 4, 0)]
    faces = []
    for fi in faces_idx:
        f = bm.faces.new([vs[k] for k in fi])
        f.material_index = mat_index
        f.smooth = False
        faces.append(f)
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        b_ret = bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
        faces = list({f for f in faces if f.is_valid} | {f for f in b_ret.get("faces", []) if f.is_valid})
        for f in faces:
            f.material_index = mat_index
    if tint_records is not None:
        tint_records.append((faces, tint))


def add_baluster(bm, x, y_base, z, mat_index=1, tint=(0.95, 0.94, 0.92), tint_records=None):
    profile = [
        (0.14, 0.0),
        (0.14, 0.08),
        (0.08, 0.16),
        (0.13, 0.30),
        (0.11, 0.44),
        (0.07, 0.58),
        (0.13, 0.68),
        (0.13, 0.76),
    ]
    add_lathe_profile(bm, (x, y_base, z), profile, segs=8, mat_index=mat_index, smooth=True, tint=tint, tint_records=tint_records)


def add_lantern(bm, x, y_base, z, mat_bronze=4, mat_glass=5, tint_records=None):
    add_cyl(bm, (x, y_base + 0.08, z), 0.16, 0.10, 0.14, segs=8, mat_index=mat_bronze, tint_records=tint_records)
    add_cyl(bm, (x, y_base + 0.85, z), 0.07, 0.05, 1.42, segs=8, mat_index=mat_bronze, tint_records=tint_records)
    add_box(bm, (x, y_base + 1.58, z), (0.42, 0.07, 0.42), mat_index=mat_bronze, bevel=0.01, tint_records=tint_records)
    add_box(bm, (x, y_base + 1.85, z), (0.32, 0.44, 0.32), mat_index=mat_glass, bevel=0.01, tint_records=tint_records)
    add_cyl(bm, (x, y_base + 2.20, z), 0.32, 0.03, 0.26, segs=6, mat_index=mat_bronze, tint_records=tint_records)


def add_hanging_ivy(bm, x, y_top, z, length=2.4, mat_index=3, seed=1, tint_records=None):
    rng = random.Random(seed)
    # Continuous vine stem so leaves are never disconnected
    add_cyl(bm, (x, y_top - length * 0.5, z), 0.035, 0.015, length, segs=6, mat_index=mat_index, tint=(0.82, 0.90, 0.78), tint_records=tint_records)
    steps = 9
    for s in range(steps):
        t = s / (steps - 1)
        px = x + math.sin(t * 3.5 + seed) * 0.08
        py = y_top - t * length
        pz = z + math.cos(t * 2.8 + seed) * 0.07
        rad = 0.24 * (1.0 - t * 0.45) * rng.uniform(0.85, 1.15)
        ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rad, matrix=Matrix.Translation((px, py, pz)))
        faces = list({f for v in ret["verts"] for f in v.link_faces})
        for f in faces:
            f.material_index = mat_index
            f.smooth = True
        if tint_records is not None:
            tint_records.append((faces, (0.90, 0.96, 0.85)))


def apply_metric_box_uv(bm, metres_per_tile=2.8):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            p = loop.vert.co
            if ay >= ax and ay >= az:
                u, v = p.x, (-p.z if n.y >= 0 else p.z)
            elif ax >= az:
                u, v = (-p.z if n.x >= 0 else p.z), p.y
            else:
                u, v = (p.x if n.z >= 0 else -p.x), p.y
            loop[uv_layer].uv = (u / metres_per_tile, v / metres_per_tile)


def bake_weathering(bm, tint_records):
    col_layer = bm.loops.layers.color.verify()
    face_tint = {}
    for faces, tint in tint_records:
        for f in faces:
            if f.is_valid:
                face_tint[f] = tint

    for f in bm.faces:
        tr, tg, tb = face_tint.get(f, (1.0, 1.0, 1.0))
        for loop in f.loops:
            p = loop.vert.co
            # Subtle mossy/weathered darkening under arches & near pier bases
            under_ao = 0.84 + 0.16 * min(1.0, max(0.0, (p.y + 4.5) / 5.5))
            edge_ao = 1.0 - 0.08 * min(1.0, max(0.0, (abs(p.x) - 2.0) / 1.2))
            ao = max(0.76, min(1.0, under_ao * edge_ao))
            loop[col_layer] = (tr * ao, tg * ao, tb * (ao * 0.98), 1.0)


def build_viaduct_v2():
    clear_scene()
    rng = random.Random(3801)

    mat_walkway = make_pbr_mat("Sty_Walkway", "walkway", (0.86, 0.80, 0.70), tex_strength=0.44, roughness_base=0.80, normal_strength=0.58)
    mat_limestone = make_pbr_mat("Sty_Limestone", "sandstone", (0.90, 0.84, 0.74), tex_strength=0.38, roughness_base=0.78, normal_strength=0.52)
    mat_sandstone = make_pbr_mat("Sty_Sandstone", "sandstone", (0.76, 0.64, 0.49), tex_strength=0.44, roughness_base=0.84, normal_strength=0.60)
    mat_moss = make_pbr_mat("Sty_Moss", "grass", (0.44, 0.58, 0.34), tex_strength=0.42, roughness_base=0.90, normal_strength=0.45)
    mat_bronze = make_accent_mat("Sty_Bronze", (0.22, 0.19, 0.16), roughness=0.40, metallic=0.74)
    mat_lantern = make_accent_mat("Sty_Lantern", (1.0, 0.90, 0.66), roughness=0.20, emission=(1.0, 0.78, 0.40), emission_strength=2.6)

    mats = [mat_walkway, mat_limestone, mat_sandstone, mat_moss, mat_bronze, mat_lantern]
    bm = bmesh.new()
    tint_records = []

    def stone_tint(base=0.95, spread=0.06):
        v = base + rng.uniform(-spread, spread)
        return (v * rng.uniform(0.98, 1.02), v * rng.uniform(0.97, 1.01), v * rng.uniform(0.94, 0.99))

    length = 34.0
    width = 5.2

    # ==========================================================================
    # 1. STRUCTURAL DECK SUB-BASE, CORNICE & RUNNING-BOND PAVING SLABS
    # ==========================================================================
    add_box(bm, (0, 0.02, 0), (width, 0.74, length), mat_index=2, bevel=0.03, tint=(0.88, 0.86, 0.82), tint_records=tint_records)
    # Projecting upper deck cornice molding along both sides
    for side in (-1, 1):
        add_box(bm, (side * (width * 0.5 + 0.06), 0.28, 0), (0.28, 0.24, length + 0.4), mat_index=1, bevel=0.025, tint=(0.95, 0.93, 0.90), tint_records=tint_records)

    # Individual beveled sandstone paving slabs (top surface at y = +0.42, matching v1 deck height)
    z_cur = -17.0
    row_i = 0
    while z_cur < 17.0:
        row_len = 1.45 if row_i % 2 == 0 else 1.25
        z1 = min(17.0, z_cur + row_len)
        rl = z1 - z_cur
        if rl > 0.3:
            x_cur = -2.1 + (-0.4 if row_i % 2 == 1 else 0.0)
            while x_cur < 2.1:
                sw = 1.35 if (row_i + int(x_cur)) % 2 == 0 else 1.05
                x0 = max(-2.1, x_cur)
                x1 = min(2.1, x_cur + sw)
                w = x1 - x0
                if w > 0.3:
                    dy = rng.uniform(-0.006, 0.006)
                    add_box(
                        bm,
                        ((x0 + x1) * 0.5, 0.38 + dy, (z_cur + z1) * 0.5),
                        (w - 0.03, 0.09, rl - 0.03),
                        mat_index=0 if row_i % 3 != 0 else 1,
                        bevel=0.015,
                        tint=stone_tint(0.96, 0.05),
                        tint_records=tint_records,
                    )
                x_cur += sw
        z_cur += row_len
        row_i += 1

    # ==========================================================================
    # 2. CARVED BALUSTRADES, PEDESTAL PIERS & ARCHITECTURAL LANTERNS
    # ==========================================================================
    pier_zs = [-15.0, -10.0, -5.0, 0.0, 5.0, 10.0, 15.0]
    for side in (-1, 1):
        bx = side * (width * 0.5 - 0.26)
        add_box(bm, (bx, 0.48, 0), (0.48, 0.24, length), mat_index=2, bevel=0.02, tint=(0.90, 0.88, 0.85), tint_records=tint_records)

        for p_idx, pz in enumerate(pier_zs):
            add_box(bm, (bx, 0.92, pz), (0.68, 0.96, 0.68), mat_index=1, bevel=0.025, tint=stone_tint(0.95, 0.03), tint_records=tint_records)
            add_box(bm, (bx, 1.44, pz), (0.78, 0.14, 0.78), mat_index=1, bevel=0.02, tint=(0.97, 0.95, 0.92), tint_records=tint_records)

            if p_idx < len(pier_zs) - 1:
                z0, z1 = pz + 0.36, pier_zs[p_idx + 1] - 0.36
                span = z1 - z0
                add_box(bm, (bx, 1.40, (z0 + z1) * 0.5), (0.36, 0.12, span), mat_index=1, bevel=0.018, tint=(0.96, 0.94, 0.91), tint_records=tint_records)
                for b_i in range(4):
                    bz = z0 + (b_i + 0.5) * (span / 4.0)
                    add_baluster(bm, bx, 0.58, bz, mat_index=1, tint=stone_tint(0.95, 0.03), tint_records=tint_records)

        for lz in (-10.0, 0.0, 10.0):
            add_lantern(bm, bx, 1.51, lz, mat_bronze=4, mat_glass=5, tint_records=tint_records)

    # ==========================================================================
    # 3. STRUCTURAL PIERS, ABUTMENTS, ARCH VOUSSOIRS, KEYSTONES & IVY
    # ==========================================================================
    for p_idx, pz in enumerate([-15.0, -7.5, 0.0, 7.5, 15.0]):
        # Stepped pier shaft & plinth + impost capital
        add_box(bm, (0, -7.6, pz), (width * 0.96, 3.2, 2.2), mat_index=2, bevel=0.05, tint=(0.86, 0.84, 0.80), tint_records=tint_records)
        add_box(bm, (0, -4.4, pz), (width * 0.86, 5.4, 1.85), mat_index=2, bevel=0.04, tint=stone_tint(0.92, 0.04), tint_records=tint_records)
        add_box(bm, (0, -1.55, pz), (width * 0.92, 0.45, 2.15), mat_index=1, bevel=0.03, tint=(0.95, 0.93, 0.90), tint_records=tint_records)
        add_box(bm, (0, -0.58, pz), (width * 0.94, 0.65, 2.25), mat_index=1, bevel=0.03, tint=(0.96, 0.94, 0.91), tint_records=tint_records)

    # Flared stone abutment wing-walls connecting cleanly to both islands
    for end_z in (-16.8, 16.8):
        add_box(bm, (0, -2.2, end_z), (width * 1.18, 4.4, 1.4), mat_index=2, bevel=0.04, tint=(0.88, 0.86, 0.82), tint_records=tint_records)

    # 4 Semicircular Arches with 13 trapezoidal wedge voussoirs + projecting keystones
    arch_cy = -3.35
    r_in, r_out = 2.55, 3.35
    num_v = 13
    for span in range(-2, 2):
        z_mid = (span + 0.5) * 7.5
        # Solid spandrel infill above arch haunches
        add_box(bm, (0, -0.65, z_mid), (width * 0.82, 0.85, 5.8), mat_index=2, bevel=0.02, tint=(0.90, 0.88, 0.85), tint_records=tint_records)

        for i in range(num_v):
            a0 = (i / num_v) * math.pi + 0.012
            a1 = ((i + 1) / num_v) * math.pi - 0.012
            is_key = i == num_v // 2
            v_rin = r_in - (0.06 if is_key else 0.0)
            v_rout = r_out + (0.28 if is_key else 0.0)
            v_w = width * (0.90 if is_key else 0.85)
            add_wedge_voussoir_z(
                bm,
                v_rin,
                v_rout,
                a0,
                a1,
                arch_cy,
                z_mid,
                v_w,
                mat_index=1 if (is_key or i % 2 == 0) else 2,
                bevel=0.025,
                tint=stone_tint(0.96, 0.04),
                tint_records=tint_records,
            )

    # Restrained hanging ivy clusters beneath cornices & spandrels
    ivy_spots = [
        (-2.45, 0.15, -11.2, 2.4),
        (2.45, 0.15, -3.8, 2.1),
        (-2.45, 0.15, 3.7, 2.6),
        (2.45, 0.15, 11.2, 2.0),
        (-2.30, -1.60, -7.5, 2.2),
        (2.30, -1.60, 7.5, 2.3),
    ]
    for idx, (ix, iy, iz, ilen) in enumerate(ivy_spots):
        add_hanging_ivy(bm, ix, iy, iz, length=ilen, mat_index=3, seed=810 + idx, tint_records=tint_records)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_metric_box_uv(bm, metres_per_tile=2.8)
    bake_weathering(bm, tint_records)

    mesh = bpy.data.meshes.new("ViaductBridgeV2Mesh")
    bm.to_mesh(mesh)
    bm.free()

    tri_count = sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
    print(f"ViaductV2 raw polygon count: {len(mesh.polygons)}, est tris: {tri_count}")

    obj = bpy.data.objects.new("ViaductBridgeV2", mesh)
    bpy.context.collection.objects.link(obj)
    for m in mats:
        obj.data.materials.append(m)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        use_selection=True,
        export_format="GLB",
        export_yup=False,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
    )
    print(f"Exported raw GLB: {OUT_GLB}")

    # ==========================================================================
    # 5 BLENDER PREVIEW RENDERS
    # ==========================================================================
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.exposure = 0.12

    world = bpy.data.worlds.new("GoldenHour")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.45, 0.60, 0.78, 1.0)
        bg.inputs["Strength"].default_value = 0.65

    sun_data = bpy.data.lights.new("GoldenSun", type="SUN")
    sun_data.energy = 4.2
    sun_data.color = (1.0, 0.84, 0.62)
    sun_obj = bpy.data.objects.new("GoldenSun", sun_data)
    sun_obj.rotation_euler = (math.radians(52), math.radians(12), math.radians(-42))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new("SkyFill", type="SUN")
    fill_data.energy = 0.75
    fill_data.color = (0.58, 0.76, 0.98)
    fill_obj = bpy.data.objects.new("SkyFill", fill_data)
    fill_obj.rotation_euler = (math.radians(125), 0.0, math.radians(138))
    bpy.context.collection.objects.link(fill_obj)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 30.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def render_view(filename, loc, target):
        cam_obj.location = Vector(loc)
        direction = Vector(target) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(RENDER_DIR, filename)
        bpy.ops.render.render(write_still=True)

    obj.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.view_layer.update()

    render_view("01_full_bridge.png", (-24.0, -24.0, 9.0), (0.0, 0.0, -1.0))
    render_view("02_side_arches.png", (-30.0, 0.0, -2.0), (0.0, 0.0, -2.0))
    render_view("03_traveller_walkway.png", (0.0, -20.0, 2.2), (0.0, 8.0, 1.0))
    render_view("04_underside.png", (-18.0, -14.0, -9.0), (0.0, 0.0, -2.0))
    render_view("05_island_connections.png", (16.0, -28.0, 8.0), (0.0, 2.0, -1.0))


if __name__ == "__main__":
    build_viaduct_v2()

"""
Blender 5.3.1 — Phase 3.6: Chapter 01 Realistic Courtyard Reconstruction
Creates:
  1. public/story/models/chapter01-courtyard-v2.glb (Meshopt-ready, metric UVs, COLOR_0 weathering, CC0 PBR)
  2. scratch/courtyard-v2-renders/{01_opening_courtyard,02_traveller_level,03_overhead,04_gateway_passage}.png
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_GLB = os.path.join(ROOT_DIR, "public", "story", "models", "chapter01-courtyard-v2.glb")
TEX_ROOT = os.path.join(ROOT_DIR, "public", "story", "textures")
RENDER_DIR = os.path.join(ROOT_DIR, "scratch", "courtyard-v2-renders")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_image(path, colorspace="sRGB"):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_pbr_mat(name, tex_folder, tint_rgb, tex_strength=0.42, roughness_base=0.82, normal_strength=0.55):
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
        map_r.inputs["To Min"].default_value = max(0.45, roughness_base - 0.16)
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


def add_cyl(bm, center, r1, r2, h, segs=12, mat_index=0, rot=None, smooth=True, tint=(1.0, 1.0, 1.0), tint_records=None):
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


def add_lathe_profile(bm, center, profile_ry, segs=12, mat_index=0, smooth=True, tint=(1.0, 1.0, 1.0), tint_records=None):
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


def add_baluster(bm, x, y_base, z, mat_index=1, tint=(0.95, 0.94, 0.92), tint_records=None):
    profile = [
        (0.16, 0.0),
        (0.16, 0.10),
        (0.09, 0.18),
        (0.15, 0.34),
        (0.13, 0.50),
        (0.08, 0.66),
        (0.14, 0.78),
        (0.14, 0.86),
    ]
    add_lathe_profile(bm, (x, y_base, z), profile, segs=10, mat_index=mat_index, smooth=True, tint=tint, tint_records=tint_records)


def add_lantern(bm, x, y_base, z, mat_bronze=4, mat_glass=5, mat_stone=1, tint_records=None):
    # Chamfered stone plinth + bronze base collar
    add_box(bm, (x, y_base + 0.12, z), (0.62, 0.24, 0.62), mat_index=mat_stone, bevel=0.02, tint_records=tint_records)
    add_cyl(bm, (x, y_base + 0.32, z), 0.18, 0.12, 0.16, segs=8, mat_index=mat_bronze, tint_records=tint_records)
    # Tapered bronze post
    add_cyl(bm, (x, y_base + 1.25, z), 0.08, 0.06, 1.72, segs=8, mat_index=mat_bronze, tint_records=tint_records)
    # Lantern cage frame & warm emissive glass (OPAQUE, zero transmission)
    add_box(bm, (x, y_base + 2.15, z), (0.48, 0.08, 0.48), mat_index=mat_bronze, bevel=0.01, tint_records=tint_records)
    add_box(bm, (x, y_base + 2.46, z), (0.36, 0.52, 0.36), mat_index=mat_glass, bevel=0.01, tint_records=tint_records)
    for cx_off in (-0.18, 0.18):
        for cz_off in (-0.18, 0.18):
            add_cyl(bm, (x + cx_off, y_base + 2.46, z + cz_off), 0.02, 0.02, 0.54, segs=6, mat_index=mat_bronze, tint_records=tint_records)
    # Pagoda-style bronze cap & finial
    add_cyl(bm, (x, y_base + 2.86, z), 0.36, 0.04, 0.30, segs=6, mat_index=mat_bronze, tint_records=tint_records)
    add_cyl(bm, (x, y_base + 3.08, z), 0.05, 0.01, 0.16, segs=6, mat_index=mat_bronze, tint_records=tint_records)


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


def bake_courtyard_weathering(bm, tint_records):
    """Apply per-slab color variation + subtle moss/dirt weathering along pathway edges."""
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
            # Subtle mossy/earthy darkening near outer curb edges (|x| > 4.6) & lower plinths
            edge_dist = max(0.0, (abs(p.x) - 4.2) / 3.0)
            edge_ao = 1.0 - 0.16 * min(1.0, edge_dist)
            low_ao = 0.84 + 0.16 * min(1.0, max(0.0, (p.y + 0.8) / 1.4))
            ao = max(0.72, min(1.0, edge_ao * low_ao))
            # Slight greenish-ochre moss tint along outer edges
            moss_g = 1.0 + 0.03 * min(1.0, edge_dist)
            moss_b = 1.0 - 0.05 * min(1.0, edge_dist)
            loop[col_layer] = (tr * ao, min(1.0, tg * ao * moss_g), tb * ao * moss_b, 1.0)


def build_courtyard_v2():
    clear_scene()
    rng = random.Random(3601)

    mat_walkway = make_pbr_mat("Sty_Walkway", "walkway", (0.86, 0.80, 0.70), tex_strength=0.45, roughness_base=0.80, normal_strength=0.60)
    mat_limestone = make_pbr_mat("Sty_Limestone", "sandstone", (0.90, 0.84, 0.74), tex_strength=0.38, roughness_base=0.78, normal_strength=0.52)
    mat_sandstone = make_pbr_mat("Sty_Sandstone", "sandstone", (0.76, 0.64, 0.49), tex_strength=0.44, roughness_base=0.84, normal_strength=0.60)
    mat_grass = make_pbr_mat("Sty_Grass", "grass", (0.50, 0.62, 0.38), tex_strength=0.55, roughness_base=0.90, normal_strength=0.50)
    mat_bronze = make_accent_mat("Sty_Bronze", (0.22, 0.19, 0.16), roughness=0.40, metallic=0.74)
    mat_lantern = make_accent_mat("Sty_Lantern", (1.0, 0.90, 0.66), roughness=0.20, emission=(1.0, 0.78, 0.40), emission_strength=2.6)

    mats = [mat_walkway, mat_limestone, mat_sandstone, mat_grass, mat_bronze, mat_lantern]
    bm = bmesh.new()
    tint_records = []

    def slab_tint(base=0.95, spread=0.07):
        v = base + rng.uniform(-spread, spread)
        return (v * rng.uniform(0.98, 1.02), v * rng.uniform(0.97, 1.01), v * rng.uniform(0.94, 0.99))

    # ==========================================================================
    # 1. SUB-BASE FOUNDATION SLAB (prevents any seam gaps under beveled slabs)
    # ==========================================================================
    add_box(bm, (0.0, -0.22, 12.0), (13.4, 0.36, 44.0), mat_index=2, bevel=0.02, tint=(0.82, 0.80, 0.76), tint_records=tint_records)

    # ==========================================================================
    # 2. INDIVIDUAL SANDSTONE PAVING SLABS (level at y=0.0 so Traveller feet rest solidly)
    # ==========================================================================
    # Central running-bond ashlar causeway (x = -4.6 .. +4.6, z = -10.0 .. +33.0)
    z_cur = -10.0
    row_idx = 0
    while z_cur < 33.0:
        row_len = 1.65 if row_idx % 2 == 0 else 1.45
        x_cur = -4.6 + (-0.55 if row_idx % 2 == 1 else 0.0)
        while x_cur < 4.6:
            slab_w = 1.55 if (row_idx + int(x_cur)) % 3 != 0 else 2.05
            x0 = max(-4.6, x_cur)
            x1 = min(4.6, x_cur + slab_w)
            w = x1 - x0
            if w > 0.35:
                cx = (x0 + x1) * 0.5
                cz = z_cur + row_len * 0.5
                # Subtle micro-imperfection in height & tilt (±8mm, never trips Traveller)
                dy = rng.uniform(-0.008, 0.008)
                rx = rng.uniform(-0.006, 0.006)
                rz = rng.uniform(-0.006, 0.006)
                rot = Matrix.Rotation(rx, 4, "X") @ Matrix.Rotation(rz, 4, "Z")
                add_box(
                    bm,
                    (cx, -0.05 + dy, cz),
                    (w - 0.035, 0.10, row_len - 0.035),
                    mat_index=0 if (row_idx % 3 != 0) else 1,
                    bevel=0.018,
                    rot=rot,
                    tint=slab_tint(0.96, 0.06),
                    tint_records=tint_records,
                )
            x_cur += slab_w
        z_cur += row_len
        row_idx += 1

    # Flanking sandstone border bands (x = ±5.3m)
    for side in (-1, 1):
        for b_i in range(22):
            bz = -9.0 + b_i * 1.95
            add_box(
                bm,
                (side * 5.35, -0.03, bz),
                (1.42, 0.12, 1.90),
                mat_index=2,
                bevel=0.022,
                tint=slab_tint(0.91, 0.05),
                tint_records=tint_records,
            )

    # ==========================================================================
    # 2B. NORTH CAUSEWAY EXTENSION CONNECTING GATEWAY PLAZA TO VIADUCT BRIDGE
    # Viaduct south entrance is at world [-4.47, 2.35, -23.60] = local [-4.47, 0.0, -20.60], yaw 0.56 rad
    # ==========================================================================
    num_conn = 9
    p_start = Vector((0.0, 0.08, -9.5))
    p_end = Vector((-4.65, 0.04, -20.9))
    for k in range(num_conn):
        t = (k + 0.5) / num_conn
        # Smooth cubic curve tangent from straight -Z into 0.56 rad viaduct angle
        ease_x = t * t * (3.0 - 2.0 * t)
        cx = p_start.x + (p_end.x - p_start.x) * ease_x
        cy = p_start.y + (p_end.y - p_start.y) * t
        cz = p_start.z + (p_end.z - p_start.z) * t
        yaw = 0.56 * t
        width = 8.4 - 3.2 * t  # tapers smoothly from 8.4m gateway exit to 5.2m viaduct deck
        rot = Matrix.Rotation(yaw, 4, "Y")
        # Sub-base + stone paving course (elevated +0.08m so terrain grass never pokes through)
        add_box(bm, (cx, cy - 0.14, cz), (width + 0.6, 0.34, 1.65), mat_index=2, bevel=0.02, rot=rot, tint=(0.86, 0.84, 0.80), tint_records=tint_records)
        add_box(bm, (cx, cy - 0.02, cz), (width, 0.18, 1.56), mat_index=0 if k % 2 == 0 else 1, bevel=0.018, rot=rot, tint=slab_tint(0.95, 0.05), tint_records=tint_records)
        # Low sandstone edge curbs matching viaduct parapets
        for side in (-1, 1):
            off = rot @ Vector((side * (width * 0.5 + 0.28), 0.18, 0.0))
            add_box(bm, (cx + off.x, cy + off.y, cz + off.z), (0.48, 0.42, 1.60), mat_index=1, bevel=0.02, rot=rot, tint=(0.91, 0.89, 0.86), tint_records=tint_records)

    # ==========================================================================
    # 3. SYMMETRICAL COURTYARD RAILINGS, CURBS, BALUSTERS & PLANTING BEDS
    # ==========================================================================
    for side in (-1, 1):
        # Continuous stepped stone curb base (x = ±6.45m, z = +5.5 .. +31.5)
        add_box(bm, (side * 6.45, 0.18, 18.5), (0.95, 0.42, 26.2), mat_index=2, bevel=0.03, tint=(0.90, 0.88, 0.85), tint_records=tint_records)

        # Raised planting beds outboard of the courtyard curbs (x = ±8.3m, z = +7.5 .. +29.5)
        add_box(bm, (side * 8.45, 0.06, 18.5), (3.1, 0.36, 22.4), mat_index=2, bevel=0.03, tint=(0.88, 0.85, 0.80), tint_records=tint_records)
        add_box(bm, (side * 8.45, 0.24, 18.5), (2.55, 0.14, 21.4), mat_index=3, bevel=0.04, tint=(0.92, 0.96, 0.88), tint_records=tint_records)
        # Outer retaining border of planting bed
        add_box(bm, (side * 9.85, 0.22, 18.5), (0.42, 0.44, 22.4), mat_index=1, bevel=0.025, tint=(0.90, 0.88, 0.85), tint_records=tint_records)

        # Top handrail segments + classical balusters between pedestal piers
        pier_zs = [6.2, 12.4, 18.6, 24.8, 31.0]
        for p_idx, pz in enumerate(pier_zs):
            add_box(bm, (side * 6.45, 0.62, pz), (1.05, 0.92, 1.05), mat_index=1, bevel=0.03, tint=slab_tint(0.94, 0.03), tint_records=tint_records)
            add_box(bm, (side * 6.45, 1.14, pz), (1.16, 0.16, 1.16), mat_index=0, bevel=0.025, tint=(0.97, 0.95, 0.92), tint_records=tint_records)

            if p_idx < len(pier_zs) - 1:
                z0, z1 = pz + 0.55, pier_zs[p_idx + 1] - 0.55
                span = z1 - z0
                # Top molded rail
                add_box(bm, (side * 6.45, 1.18, (z0 + z1) * 0.5), (0.46, 0.14, span), mat_index=1, bevel=0.02, tint=(0.96, 0.94, 0.91), tint_records=tint_records)
                # 5 turned balusters per bay
                for b_i in range(5):
                    bz = z0 + (b_i + 0.5) * (span / 5.0)
                    add_baluster(bm, side * 6.45, 0.34, bz, mat_index=1, tint=slab_tint(0.95, 0.03), tint_records=tint_records)

        # 3 Ornate Courtyard Lanterns per side (on piers at z = 6.2, 18.6, 31.0)
        for lz in (6.2, 18.6, 31.0):
            add_lantern(bm, side * 6.45, 1.22, lz, mat_bronze=4, mat_glass=5, mat_stone=1, tint_records=tint_records)

    # ==========================================================================
    # 4. METRIC UVs & WEATHERING VERTEX COLORS
    # ==========================================================================
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_metric_box_uv(bm, metres_per_tile=2.8)
    bake_courtyard_weathering(bm, tint_records)

    mesh = bpy.data.meshes.new("Chapter01CourtyardV2Mesh")
    bm.to_mesh(mesh)
    bm.free()

    tri_count = sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
    print(f"CourtyardV2 raw polygon count: {len(mesh.polygons)}, est tris: {tri_count}")

    obj = bpy.data.objects.new("Chapter01CourtyardV2", mesh)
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
    # 5. BLENDER PREVIEW RENDERS (OPENING, TRAVELLER-LEVEL, OVERHEAD, PASSAGE)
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
    cam_data.lens = 32.0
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

    render_view("01_opening_courtyard.png", (-4.5, -42.0, 3.2), (-1.0, -10.0, 1.8))
    render_view("02_traveller_level.png", (1.2, -29.0, 1.8), (0.0, -6.0, 1.2))
    render_view("03_overhead.png", (-18.0, -34.0, 22.0), (0.0, -14.0, 0.5))
    render_view("04_gateway_passage.png", (0.0, -6.0, 3.0), (0.0, 12.0, 1.5))


if __name__ == "__main__":
    build_courtyard_v2()

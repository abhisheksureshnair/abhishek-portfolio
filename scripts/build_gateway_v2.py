"""
Blender 5.3.1 — Phase 3.5.1: Gateway of Awakening v2 (Architectural Realism)
Creates:
  1. public/story/models/gateway-of-awakening-v2.glb (~18k-24k tris, metric UVs, COLOR_0 weathering, CC0 PBR)
  2. scratch/gateway-v2-renders/{01_front,02_side,03_three_quarter,04_traveller_level}.png
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_GLB = os.path.join(ROOT_DIR, "public", "story", "models", "gateway-of-awakening-v2.glb")
TEX_DIR = os.path.join(ROOT_DIR, "public", "story", "textures", "sandstone")
RENDER_DIR = os.path.join(ROOT_DIR, "scratch", "gateway-v2-renders")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_image(path, colorspace="sRGB"):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_stone_pbr_mat(name, tint_rgb, tex_strength=0.38, roughness_base=0.82, normal_strength=0.55):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Vertex color (COLOR_0) for subtle block variation & ground/joint weathering
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"

    diff_path = os.path.join(TEX_DIR, "diffuse.jpg")
    nor_path = os.path.join(TEX_DIR, "nor_gl.jpg")
    rough_path = os.path.join(TEX_DIR, "rough.jpg")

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
        mix_ao = nt.nodes.new("ShaderNodeMix")
        mix_ao.data_type = "RGBA"
        mix_ao.blend_type = "MULTIPLY"
        mix_ao.inputs["Factor"].default_value = 1.0
        mix_ao.inputs[6].default_value = (*tint_rgb, 1.0)
        nt.links.new(vcol.outputs["Color"], mix_ao.inputs[7])
        nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])

    if os.path.exists(rough_path):
        tex_rough = nt.nodes.new("ShaderNodeTexImage")
        tex_rough.image = load_image(rough_path, "Non-Color")
        map_r = nt.nodes.new("ShaderNodeMapRange")
        map_r.inputs["To Min"].default_value = max(0.42, roughness_base - 0.16)
        map_r.inputs["To Max"].default_value = min(0.96, roughness_base + 0.12)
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


def make_copper_patina_mat(name):
    """Authentic aged copper roofing with subtle procedural patina variation."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.48
    bsdf.inputs["Roughness"].default_value = 0.42
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs[6].default_value = (0.28, 0.56, 0.49, 1.0)
    nt.links.new(vcol.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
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


def tag_faces_tint(faces, tint_rgb):
    """Store per-face tint on custom float layer? Better: write directly to loop color layer after geometry creation."""
    return (faces, tint_rgb)


def add_box(bm, center, size, mat_index=0, bevel=0.035, segments=1, rot=None, tint=(1.0, 1.0, 1.0), tint_records=None):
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


def add_cyl(bm, center, r1, r2, h, segs=16, mat_index=0, rot=None, smooth=True, tint=(1.0, 1.0, 1.0), tint_records=None):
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


def add_lathe_profile(bm, center, profile_ry, segs=24, mat_index=0, smooth=True, tint=(1.0, 1.0, 1.0), tint_records=None):
    """Build a smooth continuous surface of revolution around Y axis from (radius, y_offset) pairs."""
    cx, cy, cz = center
    rings = []
    for r, y_off in profile_ry:
        if r <= 0.001:
            v = bm.verts.new((cx, cy + y_off, cz))
            rings.append([v])
        else:
            ring = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                ring.append(bm.verts.new((cx + math.cos(a) * r, cy + y_off, cz + math.sin(a) * r)))
            rings.append(ring)

    faces = []
    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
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


def add_copper_dome(bm, center, radius, height, mat_dome=4, mat_rib=6, mat_gold=5, segs=24, tint_records=None):
    """Authentic curved ogee copper roof with molded drum, standing seams, and finial."""
    cx, cy, cz = center
    # Molded copper drum collar
    add_cyl(bm, (cx, cy + 0.14, cz), radius * 1.04, radius * 1.01, 0.28, segs=segs, mat_index=mat_rib, tint=(0.92, 0.95, 0.92), tint_records=tint_records)

    # Smooth ogee dome profile (10 rings)
    profile = []
    steps = 10
    for i in range(steps + 1):
        t = i / steps
        # Graceful bell/ogee curve: swells slightly then tapers to spire neck
        r = radius * math.cos(t * math.pi * 0.48) * (1.0 + 0.08 * math.sin(t * math.pi * 2.0))
        if i == steps:
            r = radius * 0.08
        y_off = 0.28 + t * height
        profile.append((r, y_off))
    add_lathe_profile(bm, (cx, cy, cz), profile, segs=segs, mat_index=mat_dome, smooth=True, tint=(0.96, 1.0, 0.97), tint_records=tint_records)

    # 8 raised vertical standing-seam ribs along the dome meridian
    for rib_i in range(8):
        ang = (rib_i / 8.0) * math.pi * 2.0
        for i in range(steps - 1):
            t0 = (i + 0.5) / steps
            r_mid = radius * math.cos(t0 * math.pi * 0.48) * (1.0 + 0.08 * math.sin(t0 * math.pi * 2.0)) + 0.03
            y_mid = cy + 0.28 + t0 * height
            rx = cx + math.cos(ang) * r_mid
            rz = cz + math.sin(ang) * r_mid
            tilt = math.atan2(height / steps, (radius / steps) * 1.1)
            rot = Matrix.Rotation(-ang, 4, "Y") @ Matrix.Rotation(math.pi * 0.5 - tilt, 4, "Z")
            add_box(bm, (rx, y_mid, rz), (0.06, height / steps * 1.06, 0.05), mat_index=mat_rib, bevel=0.0, rot=rot, tint=(0.86, 0.92, 0.88), tint_records=tint_records)

    # Turned gold finial spire
    add_cyl(bm, (cx, cy + 0.28 + height + 0.12, cz), radius * 0.14, radius * 0.10, 0.24, segs=12, mat_index=mat_gold, tint_records=tint_records)
    add_cyl(bm, (cx, cy + 0.28 + height + 0.72, cz), radius * 0.07, 0.015, 0.96, segs=10, mat_index=mat_gold, tint_records=tint_records)


def add_stone_finial(bm, x, y_base, z, scale=1.0, mat_stone=0, mat_trim=1, mat_gold=5, tint_records=None):
    """Detailed carved classical stone urn/acorn finial replacing placeholder cubes."""
    add_box(bm, (x, y_base + 0.09 * scale, z), (0.78 * scale, 0.18 * scale, 0.78 * scale), mat_index=mat_trim, bevel=0.02, tint_records=tint_records)
    profile = [
        (0.32 * scale, 0.18 * scale),
        (0.20 * scale, 0.28 * scale),
        (0.16 * scale, 0.36 * scale),
        (0.34 * scale, 0.56 * scale),
        (0.36 * scale, 0.72 * scale),
        (0.22 * scale, 0.92 * scale),
        (0.12 * scale, 1.04 * scale),
        (0.02 * scale, 1.16 * scale),
    ]
    add_lathe_profile(bm, (x, y_base, z), profile, segs=14, mat_index=mat_stone, smooth=True, tint=(0.98, 0.96, 0.93), tint_records=tint_records)
    add_cyl(bm, (x, y_base + 1.18 * scale, z), 0.06 * scale, 0.015 * scale, 0.18 * scale, segs=8, mat_index=mat_gold, tint_records=tint_records)


def add_classical_column(bm, x, y_base, z, height, r_bot=0.44, r_top=0.35, mat_shaft=0, mat_trim=1, segs=16, tint=(1.0, 1.0, 1.0), tint_records=None):
    add_box(bm, (x, y_base + 0.14, z), (r_bot * 2.7, 0.28, r_bot * 2.7), mat_index=mat_trim, bevel=0.025, tint=tint, tint_records=tint_records)
    add_cyl(bm, (x, y_base + 0.36, z), r_bot * 1.28, r_bot * 1.22, 0.16, segs=segs, mat_index=mat_trim, tint=tint, tint_records=tint_records)
    add_cyl(bm, (x, y_base + 0.52, z), r_bot * 1.15, r_bot * 1.04, 0.16, segs=segs, mat_index=mat_trim, tint=tint, tint_records=tint_records)

    shaft_h = height - 1.18
    shaft_y = y_base + 0.60 + shaft_h * 0.5
    add_cyl(bm, (x, shaft_y, z), r_bot, r_top, shaft_h, segs=segs, mat_index=mat_shaft, smooth=True, tint=tint, tint_records=tint_records)

    cap_y = y_base + 0.60 + shaft_h
    add_cyl(bm, (x, cap_y + 0.08, z), r_top * 1.08, r_top * 1.14, 0.14, segs=segs, mat_index=mat_trim, tint=tint, tint_records=tint_records)
    add_cyl(bm, (x, cap_y + 0.28, z), r_top * 1.05, r_top * 1.50, 0.28, segs=segs, mat_index=mat_trim, tint=tint, tint_records=tint_records)
    add_box(bm, (x, cap_y + 0.50, z), (r_top * 3.15, 0.20, r_top * 3.15), mat_index=mat_trim, bevel=0.03, tint=tint, tint_records=tint_records)


def add_wedge_voussoir(bm, r_in, r_out, a0, a1, cy, depth, mat_index=0, bevel=0.03, tint=(1.0, 1.0, 1.0), tint_records=None):
    hw = depth * 0.5
    pts = [
        Vector((math.cos(a0) * r_in, cy + math.sin(a0) * r_in, -hw)),
        Vector((math.cos(a0) * r_out, cy + math.sin(a0) * r_out, -hw)),
        Vector((math.cos(a1) * r_out, cy + math.sin(a1) * r_out, -hw)),
        Vector((math.cos(a1) * r_in, cy + math.sin(a1) * r_in, -hw)),
        Vector((math.cos(a0) * r_in, cy + math.sin(a0) * r_in, hw)),
        Vector((math.cos(a0) * r_out, cy + math.sin(a0) * r_out, hw)),
        Vector((math.cos(a1) * r_out, cy + math.sin(a1) * r_out, hw)),
        Vector((math.cos(a1) * r_in, cy + math.sin(a1) * r_in, hw)),
    ]
    vs = [bm.verts.new(p) for p in pts]
    faces_idx = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
    faces = []
    for fi in faces_idx:
        f = bm.faces.new([vs[k] for k in fi])
        f.material_index = mat_index
        f.smooth = False
        faces.append(f)
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        b_ret = bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
        faces = list({f for f in faces if f.is_valid} | {f for f in b_ret.get("faces", []) if f.is_valid})
        for f in faces:
            f.material_index = mat_index
    if tint_records is not None:
        tint_records.append((faces, tint))


def apply_metric_box_uv(bm, metres_per_tile=2.8):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            p = loop.vert.co
            if ay >= ax and ay >= az:
                u = p.x
                v = -p.z if n.y >= 0 else p.z
            elif ax >= az:
                u = -p.z if n.x >= 0 else p.z
                v = p.y
            else:
                u = p.x if n.z >= 0 else -p.x
                v = p.y
            loop[uv_layer].uv = (u / metres_per_tile, v / metres_per_tile)


def bake_weathering_vertex_colors(bm, tint_records):
    """Apply subtle per-block sandstone variation + ground/joint dirt accumulation into COLOR_0."""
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
            # Ground-level & stair-base dirt accumulation (y < 1.8)
            ground_ao = 0.80 + 0.20 * min(1.0, max(0.0, (p.y + 1.8) / 3.6))
            # Subtle warm ochre weathering near lower plinths
            ao = max(0.74, min(1.0, ground_ao))
            loop[col_layer] = (tr * ao, tg * (ao * 0.99), tb * (ao * 0.97), 1.0)


def build_gateway_v2():
    clear_scene()
    rng = random.Random(3510)

    mat_limestone = make_stone_pbr_mat("Sty_Limestone", (0.90, 0.84, 0.74), tex_strength=0.40, roughness_base=0.78, normal_strength=0.55)
    mat_limestone_warm = make_stone_pbr_mat("Sty_LimestoneWarm", (0.83, 0.75, 0.63), tex_strength=0.42, roughness_base=0.82, normal_strength=0.58)
    mat_sandstone = make_stone_pbr_mat("Sty_Sandstone", (0.75, 0.63, 0.48), tex_strength=0.45, roughness_base=0.86, normal_strength=0.62)
    mat_walkway = make_stone_pbr_mat("Sty_Walkway", (0.81, 0.75, 0.66), tex_strength=0.38, roughness_base=0.82, normal_strength=0.55)
    mat_verdigris = make_copper_patina_mat("Sty_Verdigris")
    mat_gold = make_accent_mat("Sty_Gold", (0.88, 0.70, 0.30), roughness=0.24, metallic=0.88)
    mat_bronze = make_accent_mat("Sty_Bronze", (0.24, 0.22, 0.19), roughness=0.44, metallic=0.68)
    mat_lantern = make_accent_mat("Sty_Lantern", (1.0, 0.88, 0.60), roughness=0.20, emission=(1.0, 0.76, 0.36), emission_strength=2.6)

    mats = [mat_limestone, mat_limestone_warm, mat_sandstone, mat_walkway, mat_verdigris, mat_gold, mat_bronze, mat_lantern]

    bm = bmesh.new()
    tint_records = []

    def rand_stone_tint(base=0.96, spread=0.06):
        v = base + rng.uniform(-spread, spread)
        return (v, v * rng.uniform(0.98, 1.01), v * rng.uniform(0.96, 1.00))

    # ==========================================================================
    # A. PAVED GATEWAY PLAZA (courtyard stairs, curbs & lanterns owned by chapter01-courtyard-v2.glb)
    # ==========================================================================
    add_box(bm, (0, -0.32, -1.0), (26.4, 0.64, 14.2), mat_index=3, bevel=0.05, tint=(0.95, 0.94, 0.92), tint_records=tint_records)
    add_box(bm, (0, 0.02, 0.0), (9.0, 0.08, 6.0), mat_index=1, bevel=0.02, tint=(0.92, 0.90, 0.88), tint_records=tint_records)

    # ==========================================================================
    # B. MONUMENTAL GATEHOUSE TOWERS (x = ±5.8m)
    # ==========================================================================
    for side in (-1, 1):
        tx = side * 5.8
        add_box(bm, (tx, 0.65, 0.0), (5.2, 1.3, 5.8), mat_index=2, bevel=0.06, tint=(0.88, 0.86, 0.84), tint_records=tint_records)
        add_box(bm, (tx, 1.75, 0.0), (4.85, 0.9, 5.4), mat_index=2, bevel=0.05, tint=(0.91, 0.89, 0.87), tint_records=tint_records)
        add_box(bm, (tx, 2.40, 0.0), (5.05, 0.42, 5.6), mat_index=0, bevel=0.04, tint=(0.96, 0.95, 0.93), tint_records=tint_records)

        num_courses = 6
        course_h = 1.82
        for c in range(num_courses):
            cy = 2.61 + (c + 0.5) * course_h
            w_scale = 1.0 - (c * 0.012)
            m_idx = 1 if c % 2 == 0 else 0
            add_box(bm, (tx, cy, 0.0), (4.15 * w_scale, course_h - 0.05, 4.60 * w_scale), mat_index=m_idx, bevel=0.04, tint=rand_stone_tint(0.96, 0.04), tint_records=tint_records)

        for px_off in (-1.45, 1.45):
            for pz_off in (-2.28, 2.28):
                add_box(bm, (tx + px_off, 8.1, pz_off), (0.66, 10.9, 0.38), mat_index=0, bevel=0.035, tint=(0.98, 0.97, 0.95), tint_records=tint_records)
                add_box(bm, (tx + px_off, 2.85, pz_off), (0.80, 0.45, 0.50), mat_index=2, bevel=0.03, tint=(0.92, 0.90, 0.88), tint_records=tint_records)
                add_box(bm, (tx + px_off, 13.35, pz_off), (0.82, 0.45, 0.52), mat_index=0, bevel=0.03, tint=(0.98, 0.97, 0.95), tint_records=tint_records)

        # Recessed arched niche on front face
        add_box(bm, (tx, 6.2, 2.25), (1.35, 3.2, 0.24), mat_index=2, bevel=0.03, tint=(0.89, 0.87, 0.85), tint_records=tint_records)
        for nx_off in (-0.80, 0.80):
            add_cyl(bm, (tx + nx_off, 6.2, 2.35), 0.12, 0.10, 3.1, segs=10, mat_index=0, tint_records=tint_records)
        add_box(bm, (tx, 7.95, 2.35), (1.95, 0.32, 0.38), mat_index=0, bevel=0.03, tint_records=tint_records)

        add_box(bm, (tx, 10.85, 0.0), (4.30, 0.24, 4.78), mat_index=5, bevel=0.02, tint_records=tint_records)

        # Corbelled cornice + brackets
        add_box(bm, (tx, 13.85, 0.0), (4.55, 0.45, 4.98), mat_index=1, bevel=0.04, tint_records=tint_records)
        for cb_x in (-1.6, -0.55, 0.55, 1.6):
            for cb_z in (-2.55, 2.55):
                add_box(bm, (tx + cb_x, 13.92, cb_z), (0.28, 0.32, 0.28), mat_index=2, bevel=0.02, tint_records=tint_records)
        add_box(bm, (tx, 14.32, 0.0), (4.95, 0.52, 5.38), mat_index=0, bevel=0.05, segments=2, tint_records=tint_records)

        # Belfry lantern pavilion + authentic curved copper dome with standing seams
        add_box(bm, (tx, 15.85, 0.0), (3.25, 2.6, 3.45), mat_index=1, bevel=0.04, tint_records=tint_records)
        for bx_off in (-1.35, 1.35):
            for bz_off in (-1.45, 1.45):
                add_cyl(bm, (tx + bx_off, 15.85, bz_off), 0.22, 0.18, 2.55, segs=10, mat_index=0, tint_records=tint_records)
        add_box(bm, (tx, 17.32, 0.0), (3.60, 0.36, 3.80), mat_index=0, bevel=0.04, segments=2, tint_records=tint_records)
        add_copper_dome(bm, (tx, 17.50, 0.0), radius=1.88, height=2.65, mat_dome=4, mat_rib=6, mat_gold=5, segs=24, tint_records=tint_records)

        # Flanking Classical Colonnade Wings
        add_box(bm, (side * 11.6, 0.55, 0.3), (7.2, 1.1, 2.3), mat_index=2, bevel=0.04, tint=(0.90, 0.88, 0.86), tint_records=tint_records)
        for c_i in range(3):
            cx = side * (9.2 + c_i * 2.4)
            add_classical_column(bm, cx, 1.10, 0.3, height=6.6, r_bot=0.44, r_top=0.35, mat_shaft=0, mat_trim=1, segs=14, tint=rand_stone_tint(0.97, 0.03), tint_records=tint_records)
        add_box(bm, (side * 11.6, 8.05, 0.3), (6.8, 0.55, 1.95), mat_index=1, bevel=0.035, tint_records=tint_records)
        add_box(bm, (side * 11.6, 8.62, 0.3), (7.0, 0.58, 2.10), mat_index=2, bevel=0.035, tint_records=tint_records)
        add_box(bm, (side * 11.6, 9.12, 0.3), (7.3, 0.42, 2.40), mat_index=0, bevel=0.04, tint_records=tint_records)

    # ==========================================================================
    # C. INDIVIDUALLY MODELED WEDGE VOUSSOIRS, ARCHIVOLT & KEYSTONE
    # ==========================================================================
    arch_cy = 7.0
    for side in (-1, 1):
        add_box(bm, (side * 3.95, arch_cy - 0.18, 0.0), (1.35, 0.42, 4.45), mat_index=0, bevel=0.04, tint_records=tint_records)
        add_box(bm, (side * 3.95, arch_cy - 0.52, 0.0), (1.15, 0.30, 4.25), mat_index=2, bevel=0.03, tint_records=tint_records)

    num_v = 19
    r_in = 3.90
    r_out = 5.45
    gap = 0.010
    for i in range(num_v):
        a0 = (i / num_v) * math.pi + gap
        a1 = ((i + 1) / num_v) * math.pi - gap
        is_key = i == num_v // 2
        v_rin = r_in - (0.08 if is_key else 0.0)
        v_rout = r_out + (0.45 if is_key else 0.0)
        v_depth = 4.25 + (0.48 if is_key else 0.0)
        v_mat = 0 if (is_key or i % 2 == 0) else 1
        add_wedge_voussoir(bm, v_rin, v_rout, a0, a1, arch_cy, v_depth, mat_index=v_mat, bevel=0.03, tint=rand_stone_tint(0.97, 0.04), tint_records=tint_records)

    # Outer molded archivolt framing ring (skips keystone at center)
    for i in range(num_v):
        if i == num_v // 2:
            continue
        a0 = (i / num_v) * math.pi
        a1 = ((i + 1) / num_v) * math.pi
        add_wedge_voussoir(bm, r_out + 0.02, r_out + 0.28, a0, a1, arch_cy, 4.45, mat_index=2, bevel=0.02, tint=(0.93, 0.91, 0.89), tint_records=tint_records)

    for kz in (-2.40, 2.40):
        add_cyl(bm, (0.0, arch_cy + (r_in + r_out) * 0.5 + 0.14, kz), 0.36, 0.36, 0.14, segs=12, mat_index=5,
                rot=Matrix.Rotation(math.pi * 0.5, 4, "X"), tint_records=tint_records)

    # ==========================================================================
    # D. CENTRAL ENTABLATURE, DENTILS, PEDIMENT & CURVED COPPER CUPOLA
    # ==========================================================================
    for side in (-1, 1):
        add_box(bm, (side * 3.05, 11.45, 0.0), (2.7, 2.6, 3.8), mat_index=1, bevel=0.04, tint_records=tint_records)
    add_box(bm, (0.0, 12.40, 0.0), (9.4, 0.75, 3.85), mat_index=1, bevel=0.03, tint_records=tint_records)

    add_box(bm, (0.0, 12.95, 0.0), (9.6, 0.65, 4.45), mat_index=1, bevel=0.04, segments=2, tint_records=tint_records)
    add_box(bm, (0.0, 13.55, 0.0), (9.8, 0.55, 4.60), mat_index=2, bevel=0.04, segments=2, tint_records=tint_records)
    # Dentil blocks along central cornice
    for d_i in range(-5, 6):
        dx = d_i * 0.72
        for dz in (-2.38, 2.38):
            add_box(bm, (dx, 13.78, dz), (0.28, 0.24, 0.22), mat_index=0, bevel=0.015, tint_records=tint_records)
    add_box(bm, (0.0, 14.10, 0.0), (10.2, 0.52, 4.95), mat_index=0, bevel=0.05, segments=2, tint_records=tint_records)

    add_box(bm, (0.0, 14.85, 0.0), (8.0, 0.95, 3.85), mat_index=1, bevel=0.04, segments=2, tint_records=tint_records)
    add_box(bm, (0.0, 15.70, 0.0), (5.8, 0.78, 3.25), mat_index=0, bevel=0.04, segments=2, tint_records=tint_records)
    add_box(bm, (0.0, 16.35, 0.0), (4.0, 0.52, 2.60), mat_index=5, bevel=0.03, tint_records=tint_records)
    add_copper_dome(bm, (0.0, 16.61, 0.0), radius=1.62, height=2.15, mat_dome=4, mat_rib=6, mat_gold=5, segs=24, tint_records=tint_records)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_metric_box_uv(bm, metres_per_tile=2.8)
    bake_weathering_vertex_colors(bm, tint_records)

    mesh = bpy.data.meshes.new("GatewayOfAwakeningV2Mesh")
    bm.to_mesh(mesh)
    bm.free()

    tri_count = sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
    print(f"GatewayV2 raw polygon count: {len(mesh.polygons)}, est tris: {tri_count}")

    obj = bpy.data.objects.new("GatewayOfAwakeningV2", mesh)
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
    # E. RAKING GOLDEN-HOUR PREVIEW RENDERS (FULL GATEWAY ROOF-TO-BASE)
    # ==========================================================================
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.exposure = 0.15

    world = bpy.data.worlds.new("GoldenHour")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.44, 0.59, 0.78, 1.0)
        bg.inputs["Strength"].default_value = 0.65

    sun_data = bpy.data.lights.new("GoldenSun", type="SUN")
    sun_data.energy = 4.4
    sun_data.color = (1.0, 0.84, 0.60)
    sun_data.angle = math.radians(1.5)
    sun_obj = bpy.data.objects.new("GoldenSun", sun_data)
    sun_obj.rotation_euler = (math.radians(52), math.radians(12), math.radians(-42))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new("SkyFill", type="SUN")
    fill_data.energy = 0.80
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

    render_view("01_front.png", (0.0, -44.0, 11.5), (0.0, 0.0, 9.8))
    render_view("02_side.png", (40.0, -8.0, 11.0), (0.0, -3.0, 9.5))
    render_view("03_three_quarter.png", (-28.0, -36.0, 16.0), (0.0, 0.0, 10.0))
    render_view("04_traveller_level.png", (-4.5, -36.0, 3.0), (-0.5, 0.0, 9.8))


if __name__ == "__main__":
    build_gateway_v2()

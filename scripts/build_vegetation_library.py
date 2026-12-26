"""
Blender 5.3.1 — Phase 3.9.1: Upgraded High-Quality Vegetation Asset Library
Generates:
  1. public/story/textures/vegetation/foliage_atlas.png (1024x1024 RGBA CC0 original)
  2. public/story/models/vegetation-library-v2.glb (15 detailed variants, Trunk/Foliage split)
  3. scratch/vegetation-v2-renders/{01_palms_closeup,02_trees_closeup,03_shrubs_ferns_closeup,04_grass_flowers_closeup}.png
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix
import numpy as np

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_GLB = os.path.join(ROOT_DIR, "public", "story", "models", "vegetation-library-v2.glb")
ATLAS_PATH = os.path.join(ROOT_DIR, "public", "story", "textures", "vegetation", "foliage_atlas.png")
RENDER_DIR = os.path.join(ROOT_DIR, "scratch", "vegetation-v2-renders")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(os.path.dirname(ATLAS_PATH), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

CELL_UVS = {
    "palm": (0.01, 0.51, 0.323, 0.99),
    "fern": (0.343, 0.51, 0.656, 0.99),
    "broadleaf": (0.676, 0.51, 0.99, 0.99),
    "cypress": (0.01, 0.01, 0.323, 0.49),
    "ivy": (0.343, 0.01, 0.656, 0.49),
    "flower": (0.676, 0.01, 0.99, 0.49),
}


def generate_foliage_atlas():
    W, H = 1024, 1024
    buf = np.zeros((H, W, 4), dtype=np.float32)

    def paint_ellipse(cx, cy, rx, ry, angle, col_rgba):
        x0 = max(0, int(cx - max(rx, ry) * 1.5))
        x1 = min(W, int(cx + max(rx, ry) * 1.5) + 1)
        y0 = max(0, int(cy - max(rx, ry) * 1.5))
        y1 = min(H, int(cy + max(rx, ry) * 1.5) + 1)
        if x1 <= x0 or y1 <= y0:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1]
        dx = xx - cx
        dy = yy - cy
        ca, sa = math.cos(-angle), math.sin(-angle)
        lx = (dx * ca - dy * sa) / max(1.0, rx)
        ly = (dx * sa + dy * ca) / max(1.0, ry)
        d = lx * lx + ly * ly
        mask = d <= 1.0
        shade = 0.84 + 0.16 * np.clip(1.0 - d, 0.0, 1.0)
        for ch in range(3):
            buf[y0:y1, x0:x1, ch][mask] = col_rgba[ch] * shade[mask]
        buf[y0:y1, x0:x1, 3][mask] = col_rgba[3]

    def paint_leaf(cx, cy, length, width, angle, col_rgb):
        paint_ellipse(cx, cy, width, length, angle, (*col_rgb, 1.0))

    # --- Cell (0,1) Palm Frond: dense, realistic pinnate leaflets ---
    cx_p = W * 0.166
    for i in range(36):
        t = i / 35.0
        y = H * (0.52 + t * 0.45)
        paint_ellipse(cx_p, y, 3.5, 9.0, 0.0, (0.34, 0.44, 0.20, 1.0))
        leaflet_len = 142.0 * math.sin(max(0.10, t) * math.pi * 0.88)
        for side in (-1, 1):
            ang = side * (0.58 + 0.36 * t)
            lx = cx_p + side * math.sin(abs(ang)) * leaflet_len * 0.55
            ly = y + math.cos(abs(ang)) * leaflet_len * 0.34
            g_var = 0.44 + 0.14 * t + (0.04 if i % 2 == 0 else -0.02)
            paint_leaf(lx, ly, leaflet_len * 0.54, 6.8, -ang, (0.26 + 0.09 * t, g_var, 0.17))

    # --- Cell (1,1) Fern Frond ---
    cx_f = W * 0.50
    for i in range(28):
        t = i / 27.0
        y = H * (0.52 + t * 0.44)
        paint_ellipse(cx_f, y, 3.2, 8.0, 0.0, (0.30, 0.44, 0.19, 1.0))
        pinna_len = 122.0 * (1.0 - t * 0.72) * (0.55 + 0.45 * math.sin(t * math.pi * 0.75 + 0.3))
        for side in (-1, 1):
            ang = side * 1.15
            lx = cx_f + side * pinna_len * 0.52
            ly = y + pinna_len * 0.14
            paint_leaf(lx, ly, pinna_len * 0.52, 9.5 * (1.0 - t * 0.35), -ang, (0.24 + 0.08 * t, 0.48 + 0.12 * t, 0.18))

    # --- Cell (2,1) Broadleaf Cluster (56 crisp varied leaves) ---
    rng = random.Random(3910)
    for i in range(56):
        ang = rng.uniform(0, math.pi * 2.0)
        dist = rng.uniform(0.0, 118.0)
        lx = W * 0.833 + math.cos(ang) * dist
        ly = H * 0.75 + math.sin(ang) * dist * 1.25
        l_ang = ang + rng.uniform(-0.6, 0.6)
        shade = rng.uniform(0.72, 1.16)
        paint_leaf(lx, ly, rng.uniform(22, 36), rng.uniform(14, 21), l_ang,
                   (min(1.0, 0.25 * shade), min(1.0, 0.46 * shade), min(1.0, 0.19 * shade)))

    # --- Cell (0,0) Cypress Tuft ---
    for i in range(54):
        t = rng.uniform(0.0, 1.0)
        lx = W * 0.166 + rng.uniform(-85, 85) * (1.0 - t * 0.58)
        ly = H * (0.05 + t * 0.40)
        shade = rng.uniform(0.76, 1.12)
        paint_leaf(lx, ly, rng.uniform(20, 34), rng.uniform(9, 14), rng.uniform(-0.35, 0.35),
                   (0.18 * shade, 0.37 * shade, 0.20 * shade))

    # --- Cell (1,0) Ivy / Shrub Leaves ---
    for i in range(44):
        t = i / 43.0
        lx = W * 0.50 + math.sin(t * 9.0) * 85.0 + rng.uniform(-24, 24)
        ly = H * (0.05 + t * 0.40)
        shade = rng.uniform(0.78, 1.15)
        paint_leaf(lx, ly, rng.uniform(19, 30), rng.uniform(15, 22), rng.uniform(-1.2, 1.2),
                   (0.24 * shade, 0.45 * shade, 0.18 * shade))

    # --- Cell (2,0) Wildflowers & Stems ---
    for s in range(8):
        sx = W * (0.71 + s * 0.034) + rng.uniform(-8, 8)
        sy_top = H * rng.uniform(0.26, 0.43)
        paint_ellipse(sx, (H * 0.04 + sy_top) * 0.5, 2.8, (sy_top - H * 0.04) * 0.5, 0.0, (0.28, 0.46, 0.20, 1.0))
        paint_leaf(sx - 16, sy_top * 0.55, 20, 9, 0.6, (0.26, 0.48, 0.20))
        paint_leaf(sx + 16, sy_top * 0.65, 20, 9, -0.6, (0.28, 0.50, 0.21))
        flower_cols = [(0.94, 0.70, 0.24), (0.90, 0.42, 0.38), (0.78, 0.62, 0.88), (0.96, 0.88, 0.56)]
        fc = flower_cols[s % len(flower_cols)]
        for p in range(5):
            pa = (p / 5.0) * math.pi * 2.0
            paint_ellipse(sx + math.cos(pa) * 13, sy_top + math.sin(pa) * 13, 10, 10, 0.0, (*fc, 1.0))
        paint_ellipse(sx, sy_top, 6, 6, 0.0, (0.98, 0.86, 0.32, 1.0))

    img = bpy.data.images.new("FoliageAtlas", width=W, height=H, alpha=True)
    img.pixels.foreach_set(buf.ravel())
    img.filepath_raw = ATLAS_PATH
    img.file_format = "PNG"
    img.save()
    return img


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_bark_mat(name, color_rgb):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color_rgb, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.90
    return mat


def make_foliage_mat(name, atlas_img):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = atlas_img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])

    mat.blend_method = "CLIP" if hasattr(mat, "blend_method") else "HASHED"
    if hasattr(mat, "alpha_threshold"):
        mat.alpha_threshold = 0.45
    return mat


def add_curved_trunk(bm, points, radii, segs=8):
    rings = []
    for idx, (pt, rad) in enumerate(zip(points, radii)):
        tangent = (points[idx + 1] - pt).normalized() if idx < len(points) - 1 else (pt - points[idx - 1]).normalized()
        q = Vector((0, 1, 0)).rotation_difference(tangent)
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            ring.append(bm.verts.new(pt + (q @ Vector((math.cos(a) * rad, 0.0, math.sin(a) * rad)))))
        rings.append(ring)

    for r in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            f = bm.faces.new((rings[r][s], rings[r][sn], rings[r + 1][sn], rings[r + 1][s]))
            f.smooth = True


def add_uv_quad(bm, uv_layer, p0, p1, p2, p3, cell_key):
    u0, v0, u1, v1 = CELL_UVS[cell_key]
    f = bm.faces.new([bm.verts.new(p) for p in (p0, p1, p2, p3)])
    f.smooth = True
    for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
        loop[uv_layer].uv = uv
    return f


def add_vfold_frond(bm, uv_layer, origin, yaw, pitch, length, width, cell_key="palm", segs=6):
    """Build a 3D V-folded arched frond (center ridge + left/right drooping halves) for rich volume & specular."""
    u0, v0, u1, v1 = CELL_UVS[cell_key]
    u_mid = (u0 + u1) * 0.5
    rot_y = Matrix.Rotation(yaw, 4, "Y")
    rows = []
    for i in range(segs + 1):
        t = i / segs
        fwd = t * length
        y_arc = math.sin(t * math.pi * 0.72) * length * 0.28 + t * length * math.sin(pitch) - (t ** 2.15) * length * 0.44
        hw = width * 0.5 * (0.55 + 0.45 * math.sin(t * math.pi * 0.85))
        v_drop = hw * 0.22  # subtle V-fold droop on leaflet edges
        p_l = origin + (rot_y @ Vector((-hw, y_arc - v_drop, fwd)))
        p_m = origin + (rot_y @ Vector((0.0, y_arc, fwd)))
        p_r = origin + (rot_y @ Vector((hw, y_arc - v_drop, fwd)))
        rows.append((bm.verts.new(p_l), bm.verts.new(p_m), bm.verts.new(p_r), v0 + (v1 - v0) * t))

    for i in range(segs):
        l0, m0, r0, va = rows[i]
        l1, m1, r1, vb = rows[i + 1]
        f1 = bm.faces.new((l0, m0, m1, l1))
        f1.smooth = True
        for loop, uv in zip(f1.loops, [(u0, va), (u_mid, va), (u_mid, vb), (u0, vb)]):
            loop[uv_layer].uv = uv
        f2 = bm.faces.new((m0, r0, r1, m1))
        f2.smooth = True
        for loop, uv in zip(f2.loops, [(u_mid, va), (u1, va), (u1, vb), (u_mid, vb)]):
            loop[uv_layer].uv = uv


def link_mesh_obj(name, bm, mat):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def build_palm_variant(name, height, lean_x, lean_z, num_fronds, seed, mat_bark, mat_foliage):
    rng = random.Random(seed)
    bm_t = bmesh.new()
    pts, rads = [], []
    segs = 9
    for i in range(segs + 1):
        t = i / segs
        pts.append(Vector((lean_x * (t ** 1.45), t * height, lean_z * (t ** 1.45))))
        rads.append(0.30 * (1.0 - t * 0.56))
    add_curved_trunk(bm_t, pts, rads, segs=9)
    trunk_obj = link_mesh_obj(f"{name}_Trunk", bm_t, mat_bark)

    bm_f = bmesh.new()
    uv_layer = bm_f.loops.layers.uv.verify()
    crown = pts[-1]
    for f_i in range(num_fronds):
        yaw = (f_i / num_fronds) * math.pi * 2.0 + rng.uniform(-0.15, 0.15)
        pitch = 0.52 if f_i % 3 == 0 else (0.30 if f_i % 3 == 1 else 0.12)
        flen = rng.uniform(2.7, 3.6)
        add_vfold_frond(bm_f, uv_layer, crown, yaw, pitch, flen, 1.45, cell_key="palm", segs=6)
    foliage_obj = link_mesh_obj(f"{name}_Foliage", bm_f, mat_foliage)
    return [trunk_obj, foliage_obj]


def build_broadleaf_variant(name, height, crown_r, seed, mat_bark, mat_foliage):
    rng = random.Random(seed)
    bm_t = bmesh.new()
    trunk_pts = [Vector((0, 0, 0)), Vector((0.14, height * 0.34, -0.09)), Vector((-0.08, height * 0.62, 0.10))]
    add_curved_trunk(bm_t, trunk_pts, [0.32, 0.23, 0.15], segs=8)
    fork = trunk_pts[-1]
    branch_tips = []
    for b in range(4):
        ang = (b / 4.0) * math.pi * 2.0 + rng.uniform(-0.28, 0.28)
        tip = fork + Vector((math.cos(ang) * crown_r * 0.58, height * rng.uniform(0.20, 0.30), math.sin(ang) * crown_r * 0.58))
        add_curved_trunk(bm_t, [fork, (fork + tip) * 0.5, tip], [0.13, 0.08, 0.04], segs=6)
        branch_tips.append(tip)
    trunk_obj = link_mesh_obj(f"{name}_Trunk", bm_t, mat_bark)

    bm_f = bmesh.new()
    uv_layer = bm_f.loops.layers.uv.verify()
    centers = [fork + Vector((0, height * 0.28, 0)), fork + Vector((0, height * 0.18, 0))] + branch_tips
    for c_pt in centers:
        for card_i in range(5):
            ang = (card_i / 5.0) * math.pi + rng.uniform(-0.25, 0.25)
            tilt = rng.uniform(-0.45, 0.45)
            sz = crown_r * rng.uniform(0.72, 1.05)
            rot = Matrix.Rotation(ang, 4, "Y") @ Matrix.Rotation(tilt, 4, "X")
            p0 = c_pt + (rot @ Vector((-sz, -sz * 0.78, 0)))
            p1 = c_pt + (rot @ Vector((sz, -sz * 0.78, 0)))
            p2 = c_pt + (rot @ Vector((sz, sz * 0.78, 0)))
            p3 = c_pt + (rot @ Vector((-sz, sz * 0.78, 0)))
            add_uv_quad(bm_f, uv_layer, p0, p1, p2, p3, "broadleaf")
    foliage_obj = link_mesh_obj(f"{name}_Foliage", bm_f, mat_foliage)
    return [trunk_obj, foliage_obj]


def build_cypress_variant(name, height, radius, seed, mat_bark, mat_foliage):
    rng = random.Random(seed)
    bm_t = bmesh.new()
    add_curved_trunk(bm_t, [Vector((0, 0, 0)), Vector((0, height * 0.5, 0)), Vector((0, height * 0.85, 0))], [0.22, 0.14, 0.06], segs=7)
    trunk_obj = link_mesh_obj(f"{name}_Trunk", bm_t, mat_bark)

    bm_f = bmesh.new()
    uv_layer = bm_f.loops.layers.uv.verify()
    tiers = 9
    for t_i in range(tiers):
        t = t_i / (tiers - 1)
        y_c = 1.4 + t * (height - 1.8)
        r = radius * (1.0 - t * 0.74) * (0.85 + 0.15 * math.sin(t * math.pi))
        for card_i in range(4):
            ang = (card_i / 4.0) * math.pi + t_i * 0.45 + rng.uniform(-0.15, 0.15)
            rot = Matrix.Rotation(ang, 4, "Y")
            hh = 1.25
            p0 = Vector((0, y_c - hh, 0)) + (rot @ Vector((-r, 0, 0)))
            p1 = Vector((0, y_c - hh, 0)) + (rot @ Vector((r, 0, 0)))
            p2 = Vector((0, y_c + hh, 0)) + (rot @ Vector((r * 0.72, 0, 0)))
            p3 = Vector((0, y_c + hh, 0)) + (rot @ Vector((-r * 0.72, 0, 0)))
            add_uv_quad(bm_f, uv_layer, p0, p1, p2, p3, "cypress")
    foliage_obj = link_mesh_obj(f"{name}_Foliage", bm_f, mat_foliage)
    return [trunk_obj, foliage_obj]


def build_shrub_variant(name, radius, seed, mat_foliage):
    rng = random.Random(seed)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    for i in range(10):
        ang = (i / 10.0) * math.pi * 2.0 + rng.uniform(-0.2, 0.2)
        tilt = rng.uniform(0.22, 0.72)
        rot = Matrix.Rotation(ang, 4, "Y") @ Matrix.Rotation(tilt, 4, "X")
        ox, oz = math.cos(ang) * radius * 0.26, math.sin(ang) * radius * 0.26
        c = Vector((ox, radius * rng.uniform(0.45, 0.65), oz))
        sz = radius * rng.uniform(0.72, 1.05)
        p0 = c + (rot @ Vector((-sz, -sz * 0.68, 0)))
        p1 = c + (rot @ Vector((sz, -sz * 0.68, 0)))
        p2 = c + (rot @ Vector((sz, sz * 0.68, 0)))
        p3 = c + (rot @ Vector((-sz, sz * 0.68, 0)))
        add_uv_quad(bm, uv_layer, p0, p1, p2, p3, "ivy")
    return [link_mesh_obj(name, bm, mat_foliage)]


def build_rosette_plant(name, num_fronds, length, width, cell_key, seed, mat_foliage):
    rng = random.Random(seed)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    for i in range(num_fronds):
        yaw = (i / num_fronds) * math.pi * 2.0 + rng.uniform(-0.18, 0.18)
        pitch = rng.uniform(0.28, 0.65)
        add_vfold_frond(bm, uv_layer, Vector((0, 0.04, 0)), yaw, pitch, length * rng.uniform(0.85, 1.15), width, cell_key=cell_key, segs=4)
    return [link_mesh_obj(name, bm, mat_foliage)]


def build_wildflower_cluster(name, mat_foliage):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    for i in range(4):
        ang = (i / 4.0) * math.pi
        rot = Matrix.Rotation(ang, 4, "Y")
        p0 = rot @ Vector((-0.58, 0.0, 0.0))
        p1 = rot @ Vector((0.58, 0.0, 0.0))
        p2 = rot @ Vector((0.58, 1.0, 0.0))
        p3 = rot @ Vector((-0.58, 1.0, 0.0))
        add_uv_quad(bm, uv_layer, p0, p1, p2, p3, "flower")
    return [link_mesh_obj(name, bm, mat_foliage)]


def build_hanging_ivy_asset(name, mat_foliage):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    for i, (ox, oz, h) in enumerate([(-0.35, 0.0, 2.2), (0.0, 0.12, 2.8), (0.35, -0.05, 2.0)]):
        rot = Matrix.Rotation((i - 1) * 0.35, 4, "Y")
        p0 = Vector((ox, -h, oz)) + (rot @ Vector((-0.48, 0, 0)))
        p1 = Vector((ox, -h, oz)) + (rot @ Vector((0.48, 0, 0)))
        p2 = Vector((ox, 0.05, oz)) + (rot @ Vector((0.48, 0, 0)))
        p3 = Vector((ox, 0.05, oz)) + (rot @ Vector((-0.48, 0, 0)))
        add_uv_quad(bm, uv_layer, p0, p1, p2, p3, "ivy")
    return [link_mesh_obj(name, bm, mat_foliage)]


def build_grass_clump(name, mat_foliage):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    u0, v0, u1, v1 = CELL_UVS["cypress"]
    u_mid = (u0 + u1) * 0.5
    rng = random.Random(3915)
    for i in range(9):
        ang = (i / 9.0) * math.pi * 2.0 + rng.uniform(-0.2, 0.2)
        h = rng.uniform(0.68, 1.05)
        lean = rng.uniform(0.16, 0.32)
        ox, oz = rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12)
        ca, sa = math.cos(ang), math.sin(ang)
        w = 0.09
        v_l0 = bm.verts.new((ox - sa * w, 0, oz + ca * w))
        v_r0 = bm.verts.new((ox + sa * w, 0, oz - ca * w))
        v_l1 = bm.verts.new((ox + ca * lean * 0.35 - sa * w * 0.55, h * 0.55, oz + sa * lean * 0.35 + ca * w * 0.55))
        v_r1 = bm.verts.new((ox + ca * lean * 0.35 + sa * w * 0.55, h * 0.55, oz + sa * lean * 0.35 - ca * w * 0.55))
        v_t = bm.verts.new((ox + ca * lean, h, oz + sa * lean))
        f1 = bm.faces.new((v_l0, v_r0, v_r1, v_l1))
        f1.smooth = True
        for loop, uv in zip(f1.loops, [(u0, v0), (u1, v0), (u1, (v0 + v1) * 0.5), (u0, (v0 + v1) * 0.5)]):
            loop[uv_layer].uv = uv
        f2 = bm.faces.new((v_l1, v_r1, v_t))
        f2.smooth = True
        for loop, uv in zip(f2.loops, [(u0, (v0 + v1) * 0.5), (u1, (v0 + v1) * 0.5), (u_mid, v1)]):
            loop[uv_layer].uv = uv
    return [link_mesh_obj(name, bm, mat_foliage)]


def main():
    clear_scene()
    atlas_img = generate_foliage_atlas()
    mat_bark = make_bark_mat("Veg_Bark", (0.14, 0.09, 0.06))
    mat_palm_bark = make_bark_mat("Veg_PalmBark", (0.20, 0.14, 0.10))
    mat_foliage = make_foliage_mat("Veg_FoliageAtlas", atlas_img)

    all_objs = []
    all_objs += build_palm_variant("Palm_A", 8.2, 1.35, 0.45, 16, 101, mat_palm_bark, mat_foliage)
    all_objs += build_palm_variant("Palm_B", 9.6, -1.55, 0.65, 18, 102, mat_palm_bark, mat_foliage)
    all_objs += build_palm_variant("Palm_C", 6.8, 0.85, -1.10, 15, 103, mat_palm_bark, mat_foliage)

    all_objs += build_broadleaf_variant("Broadleaf_A", 7.8, 2.4, 201, mat_bark, mat_foliage)
    all_objs += build_broadleaf_variant("Broadleaf_B", 9.2, 2.9, 202, mat_bark, mat_foliage)
    all_objs += build_broadleaf_variant("Broadleaf_C", 6.6, 2.1, 203, mat_bark, mat_foliage)

    all_objs += build_cypress_variant("Cypress_A", 8.8, 1.15, 301, mat_bark, mat_foliage)
    all_objs += build_cypress_variant("Cypress_B", 7.2, 0.95, 302, mat_bark, mat_foliage)

    all_objs += build_shrub_variant("Shrub_A", 0.95, 401, mat_foliage)
    all_objs += build_shrub_variant("Shrub_B", 1.25, 402, mat_foliage)

    all_objs += build_grass_clump("Grass_Clump", mat_foliage)
    all_objs += build_rosette_plant("Fern_Cluster", 8, 1.20, 0.62, "fern", 501, mat_foliage)
    all_objs += build_rosette_plant("Tropical_Plant", 7, 1.45, 0.88, "palm", 502, mat_foliage)
    all_objs += build_wildflower_cluster("Wildflower_Cluster", mat_foliage)
    all_objs += build_hanging_ivy_asset("Hanging_Ivy", mat_foliage)

    bpy.ops.object.select_all(action="DESELECT")
    for o in all_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = all_objs[0]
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
    print(f"Exported upgraded vegetation library: {OUT_GLB} ({len(all_objs)} objects)")

    # Close-up Blender preview renders
    palms_trees = ["Palm_A", "Palm_B", "Palm_C", "Broadleaf_A", "Broadleaf_B", "Broadleaf_C", "Cypress_A", "Cypress_B"]
    for idx, prefix in enumerate(palms_trees):
        x = (idx - 3.5) * 4.2
        for o in all_objs:
            if o.name.startswith(prefix):
                o.location = (x, 0.0, 0.0)
                o.rotation_euler = (math.radians(90), 0, 0)

    low_plants = ["Shrub_A", "Shrub_B", "Fern_Cluster", "Tropical_Plant", "Wildflower_Cluster", "Grass_Clump", "Hanging_Ivy"]
    for idx, prefix in enumerate(low_plants):
        x = (idx - 3.0) * 2.4
        for o in all_objs:
            if o.name.startswith(prefix):
                o.location = (x, -12.0, 1.5 if prefix == "Hanging_Ivy" else 0.0)
                o.rotation_euler = (math.radians(90), 0, 0)

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("GoldenHour")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.48, 0.62, 0.78, 1.0)
        bg.inputs["Strength"].default_value = 0.70

    sun_data = bpy.data.lights.new("GoldenSun", type="SUN")
    sun_data.energy = 3.8
    sun_data.color = (1.0, 0.86, 0.66)
    sun_obj = bpy.data.objects.new("GoldenSun", sun_data)
    sun_obj.rotation_euler = (math.radians(52), math.radians(12), math.radians(-38))
    bpy.context.collection.objects.link(sun_obj)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 42.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def render_view(filename, loc, target):
        cam_obj.location = Vector(loc)
        cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(RENDER_DIR, filename)
        bpy.ops.render.render(write_still=True)

    bpy.context.view_layer.update()
    render_view("01_palms_closeup.png", (-10.5, -16.0, 6.5), (-10.5, 0.0, 5.5))
    render_view("02_trees_closeup.png", (6.5, -18.0, 5.5), (6.5, 0.0, 4.5))
    render_view("03_shrubs_ferns_closeup.png", (-3.5, -18.0, 1.6), (-3.5, -12.0, 0.6))
    render_view("04_grass_flowers_closeup.png", (3.5, -17.5, 1.4), (3.5, -12.0, 0.5))


if __name__ == "__main__":
    main()

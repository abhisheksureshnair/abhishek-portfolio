"""
Blender 5.3+ procedural builder for Chapter 02: Island of Origins.
A Kerala-inspired floating academy village harmonizing with the warm golden
limestone Floating Kingdom aesthetic.

Exports: public/story/models/origins-academy-village.glb
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector, noise


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, base_color, roughness=0.84, metallic=0.0, emission_color=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_color and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_beveled_box(bm, center, size, rot_z=0.0, bevel=0.05):
    sx, sy, sz = size
    mat = Matrix.Translation(center) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    edges = [e for e in bm.edges if e.verts[0] in verts and e.verts[1] in verts]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)


def add_kerala_roof(bm_roof, bm_trim, bm_gold, center, width, depth, height, rot_z=0.0):
    """Creates a sweeping sloped Kerala gabled/hipped terracotta roof with deep eaves & brass finials."""
    cx, cy, cz = center
    hw, hd = width * 0.5, depth * 0.5
    ridge_hw = hw * 0.42
    rot = Matrix.Rotation(rot_z, 4, "Z")

    def xf(lx, ly, lz):
        return Vector((cx, cy, cz)) + (rot @ Vector((lx, ly, lz)))

    # Lower broad eave corners
    c0 = bm_roof.verts.new(xf(-hw, -hd, 0.0))
    c1 = bm_roof.verts.new(xf(hw, -hd, 0.0))
    c2 = bm_roof.verts.new(xf(hw, hd, 0.0))
    c3 = bm_roof.verts.new(xf(-hw, hd, 0.0))
    # Slightly flared mid-slope for classic Kerala roof curve
    m0 = bm_roof.verts.new(xf(-hw * 0.68, -hd * 0.52, height * 0.46))
    m1 = bm_roof.verts.new(xf(hw * 0.68, -hd * 0.52, height * 0.46))
    m2 = bm_roof.verts.new(xf(hw * 0.68, hd * 0.52, height * 0.46))
    m3 = bm_roof.verts.new(xf(-hw * 0.68, hd * 0.52, height * 0.46))
    # Ridge endpoints
    r0 = bm_roof.verts.new(xf(-ridge_hw, 0.0, height))
    r1 = bm_roof.verts.new(xf(ridge_hw, 0.0, height))

    bm_roof.faces.new((c0, c1, m1, m0))
    bm_roof.faces.new((c2, c3, m3, m2))
    bm_roof.faces.new((c1, c2, m2, m1))
    bm_roof.faces.new((c3, c0, m0, m3))
    bm_roof.faces.new((m0, m1, r1, r0))
    bm_roof.faces.new((m2, m3, r0, r1))
    bm_roof.faces.new((m1, m2, r1))
    bm_roof.faces.new((m3, m0, r0))
    # Underside soffit
    bm_roof.faces.new((c3, c2, c1, c0))

    # Carved dark teak fascia ridge beam
    add_beveled_box(bm_trim, xf(0.0, 0.0, height + 0.08), (ridge_hw * 2.05, 0.24, 0.22), rot_z, 0.02)

    # Golden brass upturned finials at both ridge ends
    for fx in (-ridge_hw, ridge_hw):
        bmesh.ops.create_cone(
            bm_gold,
            cap_ends=True,
            segments=8,
            radius1=0.14,
            radius2=0.03,
            depth=0.95,
            matrix=Matrix.Translation(xf(fx, 0.0, height + 0.5)),
        )


def add_coconut_palm(bm_trunk, bm_fronds, base_pos, height, lean_angle, lean_dir):
    segs = 7
    rings = []
    sides = 6
    bx, by, bz = base_pos
    for i in range(segs + 1):
        t = i / segs
        # Graceful tropical curve
        curve = math.sin(t * math.pi * 0.65) * height * lean_angle
        px = bx + math.cos(lean_dir) * curve
        py = by + math.sin(lean_dir) * curve
        pz = bz + t * height
        r = 0.28 * (1.0 - t * 0.55)
        ring = []
        for si in range(sides):
            a = (si / sides) * math.tau
            ring.append(bm_trunk.verts.new((px + math.cos(a) * r, py + math.sin(a) * r, pz)))
        rings.append(ring)

    for i in range(segs):
        for si in range(sides):
            sn = (si + 1) % sides
            bm_trunk.faces.new((rings[i][si], rings[i][sn], rings[i + 1][sn], rings[i + 1][si]))

    top_x = bx + math.cos(lean_dir) * math.sin(math.pi * 0.65) * height * lean_angle
    top_y = by + math.sin(lean_dir) * math.sin(math.pi * 0.65) * height * lean_angle
    top_z = bz + height

    # 7 radiating arched palm fronds
    frond_count = 7
    for fi in range(frond_count):
        ang = (fi / frond_count) * math.tau + lean_dir
        dx, dy = math.cos(ang), math.sin(ang)
        px, py = -dy, dx
        f_len = 2.6 + (fi % 2) * 0.45
        p0 = bm_fronds.verts.new((top_x, top_y, top_z))
        p1 = bm_fronds.verts.new((top_x + dx * f_len * 0.45 + px * 0.42, top_y + dy * f_len * 0.45 + py * 0.42, top_z + 0.68))
        p2 = bm_fronds.verts.new((top_x + dx * f_len * 0.45 - px * 0.42, top_y + dy * f_len * 0.45 - py * 0.42, top_z + 0.68))
        tip = bm_fronds.verts.new((top_x + dx * f_len, top_y + dy * f_len, top_z - 0.85))
        bm_fronds.faces.new((p0, p1, tip, p2))


def sculpt_island_slab(name, center, rx, ry, rz, seed_offset, mat_rock, mat_grass=None, subdivisions=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)
    for v in bm.verts:
        p = v.co.copy()
        if p.z > 0.08:
            mound = noise.noise(Vector((p.x * 2.0 + seed_offset, p.y * 2.0, 0.4))) * 0.05
            p.z = 0.08 + (p.z - 0.08) * 0.18 + mound
        else:
            q = Vector((p.x * 1.6 + seed_offset, p.y * 1.6 - seed_offset, p.z * 2.3))
            n1 = noise.noise(q)
            n2 = noise.noise(q * 2.5 + Vector((3.2, 1.4, 2.7)))
            strata = math.sin(p.z * 15.0 + n1 * 2.8) * 0.06
            disp = 1.0 + n1 * 0.22 + n2 * 0.09 + strata
            p.x *= disp
            p.y *= disp
            p.z *= 1.0 + n1 * 0.18
        v.co = Vector((center[0] + p.x * rx, center[1] + p.y * ry, center[2] + p.z * rz))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_rock)
    if mat_grass:
        obj.data.materials.append(mat_grass)
        for poly in mesh.polygons:
            if poly.normal.z > 0.55 and poly.center.z > center[2] - 0.25:
                poly.material_index = 1
                poly.use_smooth = True
            else:
                poly.material_index = 0
                poly.use_smooth = False
    else:
        mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
    return obj


def finalize(name, bm, mat, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def build_origins_island(out_path):
    clear_scene()

    mat_rock = make_pbr_mat("WarmLimestoneCliff", (0.72, 0.59, 0.43), roughness=0.92)
    mat_sand = make_pbr_mat("WarmOchreSandstone", (0.60, 0.47, 0.34), roughness=0.94)
    mat_grass = make_pbr_mat("TropicalSageMeadow", (0.35, 0.50, 0.23), roughness=0.88)
    mat_stone = make_pbr_mat("AcademyLimestone", (0.86, 0.80, 0.68), roughness=0.80)
    mat_teak = make_pbr_mat("CarvedTeakTimber", (0.34, 0.21, 0.13), roughness=0.72)
    mat_roof = make_pbr_mat("KeralaTerracotta", (0.64, 0.27, 0.17), roughness=0.76)
    mat_gold = make_pbr_mat("BrassFinial", (0.86, 0.66, 0.28), roughness=0.28, metallic=0.88)
    mat_water = make_pbr_mat("KulamWater", (0.24, 0.62, 0.72), roughness=0.12, metallic=0.12)
    mat_lantern = make_pbr_mat(
        "AmberOilLamp",
        (1.0, 0.86, 0.55),
        roughness=0.2,
        emission_color=(1.0, 0.66, 0.22),
        emission_strength=3.2,
    )
    mat_palm_trunk = make_pbr_mat("PalmTrunk", (0.42, 0.33, 0.24), roughness=0.94)
    mat_palm_leaf = make_pbr_mat("PalmFronds", (0.24, 0.45, 0.20), roughness=0.78)

    # Multi-mass sculpted floating island plateau (Z=0 top ~2.3m)
    sculpt_island_slab("Origins_MainMesa", (0.0, 0.0, 0.0), 23.0, 21.0, 10.2, 2.4, mat_rock, mat_grass, subdivisions=4)
    sculpt_island_slab("Origins_WestTerrace", (-14.5, 3.2, -2.1), 11.2, 9.8, 7.2, 6.1, mat_sand, mat_grass, subdivisions=3)
    sculpt_island_slab("Origins_EastTerrace", (14.2, -2.5, -1.9), 11.5, 10.2, 7.4, 9.8, mat_rock, mat_grass, subdivisions=3)
    sculpt_island_slab("Origins_Keel", (-2.0, -0.5, -6.8), 12.5, 10.5, 6.5, 14.2, mat_sand, None, subdivisions=2)

    bm_stone = bmesh.new()
    bm_teak = bmesh.new()
    bm_roof = bmesh.new()
    bm_gold = bmesh.new()
    bm_water = bmesh.new()
    bm_lamp = bmesh.new()
    bm_ptrunk = bmesh.new()
    bm_pleaf = bmesh.new()

    base_z = 2.1

    # 1. Central Nalukettu-Inspired Academy Hall (two-tiered sweeping Kerala roof!)
    ax, ay = 0.0, -3.5
    add_beveled_box(bm_stone, (ax, ay, base_z + 0.55), (12.8, 9.6, 1.2), 0.0, 0.08)
    add_beveled_box(bm_stone, (ax, ay, base_z + 2.65), (9.6, 6.8, 3.2), 0.0, 0.06)
    # Teak verandah pillars encircling the hall
    for px in (-5.6, -2.8, 0.0, 2.8, 5.6):
        for py in (ay - 4.1, ay + 4.1):
            add_beveled_box(bm_teak, (px, py, base_z + 2.45), (0.34, 0.34, 2.9), 0.0, 0.03)
    # Warm glowing interior window strips
    for wx in (-2.4, 0.0, 2.4):
        add_beveled_box(bm_lamp, (wx, ay + 3.45, base_z + 2.6), (1.05, 0.16, 1.35), 0.0, 0.01)
        add_beveled_box(bm_lamp, (wx, ay - 3.45, base_z + 2.6), (1.05, 0.16, 1.35), 0.0, 0.01)
    # Lower broad eave roof
    add_kerala_roof(bm_roof, bm_teak, bm_gold, (ax, ay, base_z + 3.9), 15.6, 12.0, 2.8)
    # Upper clerestory lantern & crowning roof tier
    add_beveled_box(bm_stone, (ax, ay, base_z + 6.4), (6.8, 4.4, 1.9), 0.0, 0.05)
    add_kerala_roof(bm_roof, bm_teak, bm_gold, (ax, ay, base_z + 7.25), 9.4, 6.8, 2.9)

    # 2. Flanking Scholar Pavilions (traditional sloped Kerala roofs)
    pavilions = [
        (-10.2, 1.6, 5.8, 4.6, 0.28),
        (10.0, 2.2, 5.4, 4.4, -0.32),
        (-9.6, -8.2, 4.8, 4.0, -0.18),
    ]
    for px, py, pw, pd, prz in pavilions:
        add_beveled_box(bm_stone, (px, py, base_z + 0.35), (pw + 1.0, pd + 0.8, 0.85), prz, 0.05)
        add_beveled_box(bm_stone, (px, py, base_z + 1.85), (pw - 0.6, pd - 0.6, 2.3), prz, 0.04)
        add_beveled_box(bm_lamp, (px, py + (pd * 0.42), base_z + 1.85), (1.1, 0.18, 1.0), prz, 0.01)
        add_kerala_roof(bm_roof, bm_teak, bm_gold, (px, py, base_z + 2.9), pw + 2.4, pd + 2.2, 2.3, rot_z=prz)

    # 3. Padippura Traditional Arched Entrance Gatehouse (south/east approach side)
    gx, gy = 0.0, 9.8
    for sx in (-2.4, 2.4):
        add_beveled_box(bm_stone, (gx + sx, gy, base_z + 1.85), (1.5, 2.0, 3.8), 0.0, 0.06)
        add_beveled_box(bm_teak, (gx + sx, gy + 0.9, base_z + 2.0), (0.3, 0.3, 3.2), 0.0, 0.02)
    add_kerala_roof(bm_roof, bm_teak, bm_gold, (gx, gy, base_z + 3.65), 8.2, 4.6, 2.45)

    # 4. Sacred Stepped Reflecting Courtyard Pond (Kulam) & Stone Walkways
    add_beveled_box(bm_stone, (0.0, 4.4, base_z + 0.05), (6.4, 4.6, 0.45), 0.0, 0.05)
    add_beveled_box(bm_water, (0.0, 4.4, base_z + 0.24), (5.0, 3.2, 0.14), 0.0, 0.0)
    # Axial pathway slabs connecting gatehouse -> pond -> academy hall
    for sy in (1.4, 7.6):
        add_beveled_box(bm_stone, (0.0, sy, base_z + 0.08), (3.4, 2.1, 0.22), 0.0, 0.03)
    # Slender Nilavilakku golden courtyard beacon lamp
    bmesh.ops.create_cone(
        bm_gold,
        cap_ends=True,
        segments=10,
        radius1=0.65,
        radius2=0.14,
        depth=4.4,
        matrix=Matrix.Translation((4.6, 4.4, base_z + 2.2)),
    )
    bmesh.ops.create_icosphere(bm_lamp, subdivisions=2, radius=0.45, matrix=Matrix.Translation((4.6, 4.4, base_z + 4.75)))

    # 5. Graceful Tropical Kerala Coconut Palms (distinct silhouette from Ch 01 cypresses!)
    palm_spots = [
        (-13.8, 5.2, 8.2, 0.24, 2.5),
        (-11.2, 8.4, 7.4, 0.2, 1.9),
        (12.8, 6.2, 8.8, 0.26, 0.6),
        (14.5, -0.8, 7.8, 0.22, -0.4),
        (11.4, -7.8, 8.4, 0.25, -1.2),
        (-14.2, -5.8, 7.6, 0.2, 3.1),
        (6.4, 8.8, 6.8, 0.18, 0.9),
        (-6.8, 8.6, 7.2, 0.22, 2.2),
    ]
    for px, py, ph, lean, ldir in palm_spots:
        add_coconut_palm(bm_ptrunk, bm_pleaf, (px, py, base_z - 0.1), ph, lean, ldir)

    finalize("Origins_Limestone", bm_stone, mat_stone)
    finalize("Origins_Teak", bm_teak, mat_teak)
    finalize("Origins_TerracottaRoofs", bm_roof, mat_roof)
    finalize("Origins_BrassGold", bm_gold, mat_gold)
    finalize("Origins_KulamWater", bm_water, mat_water)
    finalize("Origins_OilLamps", bm_lamp, mat_lantern, smooth=True)
    finalize("Origins_PalmTrunks", bm_ptrunk, mat_palm_trunk, smooth=True)
    finalize("Origins_PalmFronds", bm_pleaf, mat_palm_leaf, smooth=False)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True, export_yup=True)
    print(f"EXPORTED: {out_path}")


if __name__ == "__main__":
    out = sys.argv[-1] if len(sys.argv) > 1 and sys.argv[-1].endswith(".glb") else "public/story/models/origins-academy-village.glb"
    build_origins_island(out)

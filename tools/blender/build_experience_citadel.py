"""
Blender 5.3+ procedural builder for Chapter 03: Citadel of Experience.
A monumental golden-limestone floating fortress with colonnaded galleries,
copper-verdigris domes, slender turrets, arched viaduct bridge, and terraced
gardens.

Exports: public/story/models/experience-citadel.glb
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


def add_beveled_box(bm, center, size, rot_z=0.0, bevel=0.06):
    sx, sy, sz = size
    mat = Matrix.Translation(center) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    edges = [e for e in bm.edges if e.verts[0] in verts and e.verts[1] in verts]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)


def add_turret(bm_stone, bm_trim, bm_copper, bm_gold, bm_glow, x, y, z_base, radius, shaft_h, spire_h):
    # Plinth
    bmesh.ops.create_cone(
        bm_trim,
        cap_ends=True,
        segments=10,
        radius1=radius * 1.24,
        radius2=radius * 1.06,
        depth=1.4,
        matrix=Matrix.Translation((x, y, z_base + 0.7)),
    )
    # Main tower shaft
    bmesh.ops.create_cone(
        bm_stone,
        cap_ends=True,
        segments=10,
        radius1=radius,
        radius2=radius * 0.88,
        depth=shaft_h,
        matrix=Matrix.Translation((x, y, z_base + 1.4 + shaft_h * 0.5)),
    )
    # String course & corbelled parapet
    z_top = z_base + 1.4 + shaft_h
    bmesh.ops.create_cone(
        bm_trim,
        cap_ends=True,
        segments=10,
        radius1=radius * 0.94,
        radius2=radius * 1.16,
        depth=0.9,
        matrix=Matrix.Translation((x, y, z_top + 0.45)),
    )
    # Glowing lantern arcade
    bmesh.ops.create_cone(
        bm_glow,
        cap_ends=True,
        segments=8,
        radius1=radius * 0.55,
        radius2=radius * 0.55,
        depth=1.1,
        matrix=Matrix.Translation((x, y, z_top + 1.4)),
    )
    # Gold collar ring
    bmesh.ops.create_cone(
        bm_gold,
        cap_ends=True,
        segments=12,
        radius1=radius * 1.15,
        radius2=radius * 1.15,
        depth=0.22,
        matrix=Matrix.Translation((x, y, z_top + 2.0)),
    )
    # Swept two-stage copper roof
    bmesh.ops.create_cone(
        bm_copper,
        cap_ends=True,
        segments=10,
        radius1=radius * 1.12,
        radius2=radius * 0.52,
        depth=spire_h * 0.48,
        matrix=Matrix.Translation((x, y, z_top + 2.1 + spire_h * 0.24)),
    )
    bmesh.ops.create_cone(
        bm_copper,
        cap_ends=True,
        segments=10,
        radius1=radius * 0.54,
        radius2=0.05,
        depth=spire_h * 0.56,
        matrix=Matrix.Translation((x, y, z_top + 2.1 + spire_h * 0.48 + spire_h * 0.28)),
    )
    # Gilded finial
    bmesh.ops.create_cone(
        bm_gold,
        cap_ends=True,
        segments=6,
        radius1=0.18,
        radius2=0.02,
        depth=1.6,
        matrix=Matrix.Translation((x, y, z_top + 2.1 + spire_h + 0.7)),
    )


def add_dome(bm_copper, bm_gold, x, y, z_base, radius, segs=18):
    bm_tmp = bmesh.new()
    bmesh.ops.create_uvsphere(bm_tmp, u_segments=segs, v_segments=10, radius=radius)
    # Keep upper hemisphere only
    del_verts = [v for v in bm_tmp.verts if v.co.z < -0.05]
    bmesh.ops.delete(bm_tmp, geom=del_verts, context="VERTS")
    for v in bm_tmp.verts:
        v.co = Vector((x + v.co.x, y + v.co.y, z_base + v.co.z * 1.18))
    # Copy into bm_copper
    vert_map = {}
    for v in bm_tmp.verts:
        vert_map[v.index] = bm_copper.verts.new(v.co)
    for f in bm_tmp.faces:
        bm_copper.faces.new([vert_map[v.index] for v in f.verts])
    bm_tmp.free()

    # Gold meridian ribs / collar
    bmesh.ops.create_cone(
        bm_gold,
        cap_ends=True,
        segments=segs,
        radius1=radius * 1.04,
        radius2=radius * 1.04,
        depth=0.28,
        matrix=Matrix.Translation((x, y, z_base + 0.14)),
    )


def sculpt_island_slab(name, center, rx, ry, rz, seed_offset, mat_rock, mat_grass=None, subdivisions=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)
    for v in bm.verts:
        p = v.co.copy()
        if p.z > 0.08:
            mound = noise.noise(Vector((p.x * 2.0 + seed_offset, p.y * 2.0, 0.4))) * 0.045
            p.z = 0.08 + (p.z - 0.08) * 0.18 + mound
        else:
            q = Vector((p.x * 1.65 + seed_offset, p.y * 1.65 - seed_offset, p.z * 2.3))
            n1 = noise.noise(q)
            n2 = noise.noise(q * 2.5 + Vector((3.2, 1.4, 2.7)))
            strata = math.sin(p.z * 16.0 + n1 * 2.8) * 0.065
            overhang = math.exp(-((p.z + 0.05) ** 2) * 16.0) * 0.075
            disp = 1.0 + n1 * 0.24 + n2 * 0.1 + strata + overhang
            p.x *= disp
            p.y *= disp
            p.z *= 1.0 + n1 * 0.2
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
            if poly.normal.z > 0.54 and poly.center.z > center[2] - 0.25:
                poly.material_index = 1
                poly.use_smooth = True
            else:
                poly.material_index = 0
                poly.use_smooth = False
    else:
        mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
    return obj


def add_garden_tree(bm_trunk, bm_leaf, x, y, z, scale):
    bmesh.ops.create_cone(
        bm_trunk,
        cap_ends=True,
        segments=6,
        radius1=0.22 * scale,
        radius2=0.1 * scale,
        depth=1.8 * scale,
        matrix=Matrix.Translation((x, y, z + 0.9 * scale)),
    )
    for ox, oy, oz, r in ((0, 0, 2.2, 1.05), (0.55, 0.3, 1.9, 0.72), (-0.45, -0.25, 2.0, 0.75)):
        bmesh.ops.create_icosphere(
            bm_leaf,
            subdivisions=1,
            radius=r * scale,
            matrix=Matrix.Translation((x + ox * scale, y + oy * scale, z + oz * scale)),
        )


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


def build_citadel(out_path):
    clear_scene()

    mat_rock = make_pbr_mat("CitadelLimestoneCliff", (0.72, 0.60, 0.44), roughness=0.92)
    mat_sand = make_pbr_mat("CitadelSandstoneStrata", (0.60, 0.48, 0.35), roughness=0.94)
    mat_grass = make_pbr_mat("CitadelSageMeadow", (0.37, 0.49, 0.24), roughness=0.88)
    mat_stone = make_pbr_mat("CitadelLimestone", (0.87, 0.81, 0.69), roughness=0.78)
    mat_trim = make_pbr_mat("CitadelSandstoneTrim", (0.76, 0.62, 0.44), roughness=0.82)
    mat_copper = make_pbr_mat("CitadelCopperDome", (0.22, 0.36, 0.39), roughness=0.46, metallic=0.42)
    mat_gold = make_pbr_mat("CitadelGildedBronze", (0.86, 0.66, 0.27), roughness=0.26, metallic=0.88)
    mat_glow = make_pbr_mat(
        "CitadelWarmWindows",
        (1.0, 0.87, 0.56),
        roughness=0.2,
        emission_color=(1.0, 0.68, 0.24),
        emission_strength=3.0,
    )
    mat_trunk = make_pbr_mat("CitadelBark", (0.35, 0.26, 0.18), roughness=0.94)
    mat_leaf = make_pbr_mat("CitadelFoliage", (0.32, 0.47, 0.24), roughness=0.86)

    # Rugged multi-mass floating fortress plateau
    sculpt_island_slab("Citadel_MainMesa", (0.0, 0.0, 0.0), 27.5, 25.0, 12.2, 3.3, mat_rock, mat_grass, subdivisions=4)
    sculpt_island_slab("Citadel_WestShelf", (-18.0, 4.0, -2.6), 13.5, 11.5, 8.6, 7.7, mat_sand, mat_grass, subdivisions=3)
    sculpt_island_slab("Citadel_EastShelf", (18.2, -3.5, -2.4), 13.8, 12.0, 8.8, 11.2, mat_rock, mat_grass, subdivisions=3)
    sculpt_island_slab("Citadel_SouthTerrace", (-1.5, 14.8, -3.8), 11.5, 8.2, 7.5, 15.6, mat_sand, mat_grass, subdivisions=3)
    sculpt_island_slab("Citadel_KeelA", (-3.5, -1.0, -8.5), 15.0, 12.5, 8.4, 21.4, mat_sand, None, subdivisions=3)
    sculpt_island_slab("Citadel_KeelB", (5.0, 1.5, -10.8), 10.5, 9.0, 7.8, 26.8, mat_rock, None, subdivisions=2)

    bm_stone = bmesh.new()
    bm_trim = bmesh.new()
    bm_copper = bmesh.new()
    bm_gold = bmesh.new()
    bm_glow = bmesh.new()
    bm_trunk = bmesh.new()
    bm_leaf = bmesh.new()

    bz = 2.15

    # 1. Stepped Outer Citadel Rampart & Terraced Bastion Walls
    add_beveled_box(bm_trim, (0.0, 0.0, bz + 1.4), (22.4, 18.6, 3.2), 0.0, 0.12)
    add_beveled_box(bm_stone, (0.0, 0.0, bz + 3.8), (19.6, 15.8, 2.2), 0.0, 0.1)
    # Rampart merlons along front & back walls
    for mx in range(-9, 10, 2):
        add_beveled_box(bm_trim, (mx * 1.0, 9.0, bz + 3.35), (0.85, 0.65, 0.75), 0.0, 0.04)
        add_beveled_box(bm_trim, (mx * 1.0, -9.0, bz + 3.35), (0.85, 0.65, 0.75), 0.0, 0.04)

    # 2. Lower Classical Colonnaded Gallery Wings (front & flanks)
    for col_x in range(-8, 9, 2):
        bmesh.ops.create_cone(
            bm_stone,
            cap_ends=True,
            segments=10,
            radius1=0.38,
            radius2=0.32,
            depth=4.2,
            matrix=Matrix.Translation((col_x * 1.0, 7.6, bz + 6.9)),
        )
    add_beveled_box(bm_trim, (0.0, 7.6, bz + 9.2), (18.2, 1.4, 0.65), 0.0, 0.06)

    # 3. Grand Central Citadel Keep (3 architectural setbacks + copper dome + lantern spire)
    add_beveled_box(bm_stone, (0.0, -1.0, bz + 8.0), (13.4, 11.2, 7.6), 0.0, 0.1)
    # Buttress pilasters around central keep
    for bx in (-5.6, -2.2, 2.2, 5.6):
        add_beveled_box(bm_trim, (bx, 4.7, bz + 8.2), (1.05, 0.65, 7.4), 0.0, 0.05)
        add_beveled_box(bm_trim, (bx, -6.7, bz + 8.2), (1.05, 0.65, 7.4), 0.0, 0.05)
    # Glowing arched gallery windows
    for wx in (-3.8, 0.0, 3.8):
        add_beveled_box(bm_glow, (wx, 4.65, bz + 8.8), (1.1, 0.25, 2.5), 0.0, 0.01)
        add_beveled_box(bm_glow, (wx, -6.65, bz + 8.8), (1.1, 0.25, 2.5), 0.0, 0.01)

    # Decorative Gilded Engineering Astrolabe/Gear Ring Motif on front keep facade
    bmesh.ops.create_cone(
        bm_gold,
        cap_ends=False,
        segments=24,
        radius1=2.2,
        radius2=2.2,
        depth=0.25,
        matrix=Matrix.Translation((0.0, 4.85, bz + 12.2)) @ Matrix.Rotation(math.pi * 0.5, 4, "X"),
    )

    # Upper Rotunda Drum + Sweeping Copper Dome + Tall Spire Lantern
    bmesh.ops.create_cone(
        bm_stone,
        cap_ends=True,
        segments=16,
        radius1=5.4,
        radius2=5.0,
        depth=5.4,
        matrix=Matrix.Translation((0.0, -1.0, bz + 14.5)),
    )
    add_beveled_box(bm_trim, (0.0, -1.0, bz + 17.35), (10.8, 10.8, 0.6), 0.0, 0.08)
    add_dome(bm_copper, bm_gold, 0.0, -1.0, bz + 17.65, 4.7, segs=18)

    # Crown Cupola Lantern + Golden Spire Needle
    bmesh.ops.create_cone(
        bm_glow,
        cap_ends=True,
        segments=10,
        radius1=1.3,
        radius2=1.3,
        depth=2.4,
        matrix=Matrix.Translation((0.0, -1.0, bz + 23.8)),
    )
    for ci in range(6):
        ang = (ci / 6) * math.tau
        add_beveled_box(
            bm_stone,
            (math.cos(ang) * 1.65, -1.0 + math.sin(ang) * 1.65, bz + 23.8),
            (0.32, 0.32, 2.8),
            0.0,
            0.02,
        )
    bmesh.ops.create_cone(
        bm_copper,
        cap_ends=True,
        segments=10,
        radius1=1.9,
        radius2=0.12,
        depth=4.6,
        matrix=Matrix.Translation((0.0, -1.0, bz + 27.4)),
    )
    bmesh.ops.create_cone(
        bm_gold,
        cap_ends=True,
        segments=8,
        radius1=0.24,
        radius2=0.02,
        depth=2.8,
        matrix=Matrix.Translation((0.0, -1.0, bz + 30.8)),
    )

    # 4. Flanking Asymmetric Bastion Turrets + Secondary Copper Domes
    turrets = [
        (-9.8, 7.6, bz + 2.2, 2.1, 10.2, 5.2),
        (9.8, 7.6, bz + 2.2, 2.1, 11.4, 5.6),
        (-9.8, -7.6, bz + 2.2, 2.2, 12.6, 5.8),
        (9.8, -7.6, bz + 2.2, 1.9, 9.6, 4.8),
        (-5.8, -5.8, bz + 10.8, 1.4, 6.2, 3.8),
        (5.8, -5.8, bz + 10.8, 1.4, 6.8, 4.0),
    ]
    for tx, ty, tz, tr, th, ts in turrets:
        add_turret(bm_stone, bm_trim, bm_copper, bm_gold, bm_glow, tx, ty, tz, tr, th, ts)

    # Secondary side domes on west & east wings
    bmesh.ops.create_cone(
        bm_stone,
        cap_ends=True,
        segments=12,
        radius1=3.0,
        radius2=2.8,
        depth=4.2,
        matrix=Matrix.Translation((-8.2, -1.0, bz + 7.2)),
    )
    add_dome(bm_copper, bm_gold, -8.2, -1.0, bz + 9.3, 2.75, segs=14)
    bmesh.ops.create_cone(
        bm_stone,
        cap_ends=True,
        segments=12,
        radius1=2.8,
        radius2=2.6,
        depth=3.8,
        matrix=Matrix.Translation((8.2, -1.0, bz + 7.0)),
    )
    add_dome(bm_copper, bm_gold, 8.2, -1.0, bz + 8.9, 2.55, segs=14)

    # 5. Monumental Arched Stone Viaduct Bridge extending west toward Island of Origins
    add_beveled_box(bm_stone, (-18.5, 0.5, bz + 2.0), (16.0, 4.2, 1.1), 0.14, 0.06)
    for px in (-14.5, -22.5):
        add_beveled_box(bm_trim, (px, 0.5, bz - 1.2), (1.8, 3.6, 6.2), 0.14, 0.06)
    add_turret(bm_stone, bm_trim, bm_copper, bm_gold, bm_glow, -25.8, -0.5, bz + 0.5, 1.35, 6.4, 3.6)

    # 6. Terraced Sage Garden Trees tucked around ramparts
    tree_spots = [
        (-13.8, 9.6, bz - 0.1, 1.05),
        (-11.2, 11.4, bz - 0.1, 0.9),
        (13.2, 9.2, bz - 0.1, 1.1),
        (14.8, 3.5, bz - 0.1, 0.95),
        (-14.6, -7.8, bz - 0.1, 1.0),
        (13.6, -9.2, bz - 0.1, 0.95),
        (0.0, 12.2, bz - 0.2, 0.85),
        (-4.5, 11.6, bz - 0.2, 0.92),
        (5.2, 11.8, bz - 0.2, 0.88),
    ]
    for x, y, z, s in tree_spots:
        add_garden_tree(bm_trunk, bm_leaf, x, y, z, s)

    finalize("Citadel_Limestone", bm_stone, mat_stone)
    finalize("Citadel_SandstoneTrim", bm_trim, mat_trim)
    finalize("Citadel_CopperDomes", bm_copper, mat_copper, smooth=True)
    finalize("Citadel_GildedBronze", bm_gold, mat_gold)
    finalize("Citadel_WarmWindows", bm_glow, mat_glow)
    finalize("Citadel_TreeTrunks", bm_trunk, mat_trunk, smooth=True)
    finalize("Citadel_TreeCanopies", bm_leaf, mat_leaf, smooth=False)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True, export_yup=True)
    print(f"EXPORTED: {out_path}")


if __name__ == "__main__":
    out = sys.argv[-1] if len(sys.argv) > 1 and sys.argv[-1].endswith(".glb") else "public/story/models/experience-citadel.glb"
    build_citadel(out)

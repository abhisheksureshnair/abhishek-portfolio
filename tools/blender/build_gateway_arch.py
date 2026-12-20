"""
Blender 5.3+ procedural builder for Chapter 01: The Gateway of Awakening.
Exports: public/story/models/gateway-of-awakening.glb

Coordinates: Blender Z-up -> glTF Y-up automatically on export.
Clear inner archway opening: ~10.4m wide x ~13.6m high (matches camera flight path).
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, base_color, roughness=0.78, metallic=0.0, emission_color=None, emission_strength=0.0):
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


def add_beveled_box(bm, center, size, bevel_width=0.08, segments=2):
    sx, sy, sz = size
    mat = Matrix.Translation(center) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    edges = [e for e in bm.edges if e.verts[0] in verts and e.verts[1] in verts]
    if bevel_width > 0:
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel_width,
            segments=segments,
            profile=0.55,
            affect="EDGES",
            clamp_overlap=True,
        )
    return verts


def finalize_mesh(name, bm, material, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(material)
    return obj


def create_fluted_column(name, x, y, z_base, height, r_bottom, r_top, mat_shaft, mat_trim):
    # Shaft with 16 carved classical flutes and subtle entasis
    bm = bmesh.new()
    segs = 32  # alternating ridge/flute
    rings = 10
    ring_verts = []
    for ri in range(rings + 1):
        t = ri / rings
        z = z_base + t * height
        # Subtle classical entasis curve
        entasis = math.sin(t * math.pi) * 0.045 * r_bottom
        base_r = r_bottom * (1 - t) + r_top * t + entasis
        verts = []
        for si in range(segs):
            ang = (si / segs) * math.tau
            flute = -0.042 * r_bottom if (si % 2 == 1 and 0.06 < t < 0.94) else 0.0
            r = base_r + flute
            verts.append(bm.verts.new((x + math.cos(ang) * r, y + math.sin(ang) * r, z)))
        ring_verts.append(verts)

    for ri in range(rings):
        r0 = ring_verts[ri]
        r1 = ring_verts[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))

    shaft = finalize_mesh(f"{name}_shaft", bm, mat_shaft, smooth=True)

    # Attic base + flared capital + abacus
    bm_t = bmesh.new()
    add_beveled_box(bm_t, (x, y, z_base - 0.16), (r_bottom * 2.75, r_bottom * 2.75, 0.34), 0.05, 2)
    bmesh.ops.create_cone(
        bm_t,
        cap_ends=True,
        cap_tris=False,
        segments=20,
        radius1=r_bottom * 1.28,
        radius2=r_bottom * 1.06,
        depth=0.26,
        matrix=Matrix.Translation((x, y, z_base + 0.12)),
    )
    bmesh.ops.create_cone(
        bm_t,
        cap_ends=True,
        cap_tris=False,
        segments=20,
        radius1=r_top * 1.04,
        radius2=r_top * 1.56,
        depth=0.46,
        matrix=Matrix.Translation((x, y, z_base + height + 0.18)),
    )
    add_beveled_box(bm_t, (x, y, z_base + height + 0.52), (r_top * 3.1, r_top * 3.1, 0.24), 0.04, 2)
    finalize_mesh(f"{name}_trim", bm_t, mat_trim, smooth=False)
    return shaft


def create_arch_ring(name, inner_r, outer_r, depth, z_center, y_offset, segs, mat):
    bm = bmesh.new()
    front_y = y_offset + depth * 0.5
    back_y = y_offset - depth * 0.5

    for i in range(segs):
        a0 = (i / segs) * math.pi
        a1 = ((i + 1) / segs) * math.pi
        c0, s0 = math.cos(a0), math.sin(a0)
        c1, s1 = math.cos(a1), math.sin(a1)

        p0 = bm.verts.new((c0 * inner_r, front_y, z_center + s0 * inner_r))
        p1 = bm.verts.new((c0 * outer_r, front_y, z_center + s0 * outer_r))
        p2 = bm.verts.new((c1 * outer_r, front_y, z_center + s1 * outer_r))
        p3 = bm.verts.new((c1 * inner_r, front_y, z_center + s1 * inner_r))

        q0 = bm.verts.new((c0 * inner_r, back_y, z_center + s0 * inner_r))
        q1 = bm.verts.new((c0 * outer_r, back_y, z_center + s0 * outer_r))
        q2 = bm.verts.new((c1 * outer_r, back_y, z_center + s1 * outer_r))
        q3 = bm.verts.new((c1 * inner_r, back_y, z_center + s1 * inner_r))

        bm.faces.new((p0, p1, p2, p3))
        bm.faces.new((q3, q2, q1, q0))
        bm.faces.new((p1, q1, q2, p2))
        bm.faces.new((q0, p0, p3, q3))

    return finalize_mesh(name, bm, mat, smooth=False)


def build_gateway(out_path):
    clear_scene()

    mat_limestone = make_pbr_mat("LimestoneLight", (0.88, 0.83, 0.72), roughness=0.78)
    mat_sandstone = make_pbr_mat("SandstoneWarm", (0.76, 0.61, 0.43), roughness=0.82)
    mat_trim = make_pbr_mat("LimestoneCarved", (0.82, 0.75, 0.62), roughness=0.74)
    mat_roof = make_pbr_mat("VerdigrisCopperRoof", (0.24, 0.37, 0.34), roughness=0.52, metallic=0.35)
    mat_gold = make_pbr_mat("AgedBronzeGold", (0.82, 0.63, 0.28), roughness=0.28, metallic=0.88)
    mat_lantern = make_pbr_mat(
        "LanternAmber",
        (1.0, 0.88, 0.62),
        roughness=0.2,
        emission_color=(1.0, 0.68, 0.26),
        emission_strength=3.5,
    )
    mat_ivy = make_pbr_mat("IvyMoss", (0.24, 0.38, 0.21), roughness=0.9)

    bm_main = bmesh.new()
    bm_sand = bmesh.new()
    bm_trim = bmesh.new()
    bm_gold = bmesh.new()
    bm_roof = bmesh.new()
    bm_lantern = bmesh.new()

    # Twin massive stepped limestone piers (inner clearance ~10.4m)
    for side in (-1, 1):
        px = side * 7.2
        # Stepped ashlar plinth
        add_beveled_box(bm_sand, (px, 0.0, 0.65), (4.6, 5.2, 1.35), 0.1, 2)
        add_beveled_box(bm_trim, (px, 0.0, 1.55), (4.1, 4.7, 0.55), 0.07, 2)
        # Main masonry pier shaft
        add_beveled_box(bm_main, (px, 0.0, 5.7), (3.55, 4.1, 7.8), 0.09, 2)
        # Recessed horizontal string courses
        for cz in (3.6, 6.2, 8.6):
            add_beveled_box(bm_trim, (px, 0.0, cz), (3.85, 4.35, 0.36), 0.05, 1)
        # Impost capital cornice
        add_beveled_box(bm_sand, (px, 0.0, 9.9), (4.5, 5.1, 0.8), 0.09, 2)

        # Paired fluted classical columns on BOTH front (+Y) and back (-Y) faces
        for fy in (-2.35, 2.35):
            for ox in (-1.05, 1.05):
                create_fluted_column(
                    f"Col_{side}_{fy}_{ox}",
                    px + ox,
                    fy,
                    2.0,
                    7.15,
                    0.44,
                    0.36,
                    mat_limestone,
                    mat_sandstone,
                )

    # Triple concentric carved archivolts
    create_arch_ring("Arch_Inner", 5.2, 5.95, 4.2, 9.3, 0.0, 28, mat_sandstone)
    create_arch_ring("Arch_Mid", 5.95, 6.65, 4.6, 9.3, 0.0, 28, mat_limestone)
    create_arch_ring("Arch_Outer", 6.65, 7.2, 5.0, 9.3, 0.0, 28, mat_trim)

    # 17 Radial chamfered masonry voussoirs + gold keystone medallion
    v_count = 17
    for i in range(v_count):
        ang = (i / (v_count - 1)) * math.pi
        is_key = i == v_count // 2
        rad = 6.05
        vx = math.cos(ang) * rad
        vz = 9.3 + math.sin(ang) * rad
        target_bm = bm_gold if is_key else (bm_main if i % 2 == 0 else bm_trim)
        w = 1.45 if is_key else 1.15
        h = 2.05 if is_key else 1.45
        d = 5.45 if is_key else 4.8
        mat = (
            Matrix.Translation((vx, 0.0, vz))
            @ Matrix.Rotation(-(ang - math.pi * 0.5), 4, "Y")
            @ Matrix.Diagonal((w, d, h, 1.0))
        )
        ret = bmesh.ops.create_cube(target_bm, size=1.0, matrix=mat)
        verts = ret["verts"]
        edges = [e for e in target_bm.edges if e.verts[0] in verts and e.verts[1] in verts]
        bmesh.ops.bevel(target_bm, geom=edges, offset=0.06, segments=2, affect="EDGES", clamp_overlap=True)

    # Monumental upper entablature with dentils
    add_beveled_box(bm_main, (0.0, 0.0, 16.5), (19.4, 4.6, 1.35), 0.1, 2)
    add_beveled_box(bm_sand, (0.0, 0.0, 17.45), (20.6, 5.3, 0.62), 0.08, 2)
    for dx in range(-8, 9):
        add_beveled_box(bm_trim, (dx * 1.1, 2.38, 17.0), (0.48, 0.34, 0.44), 0.03, 1)
        add_beveled_box(bm_trim, (dx * 1.1, -2.38, 17.0), (0.48, 0.34, 0.44), 0.03, 1)

    # Flanking octagonal sentinel watchtowers with corbelled crowns & swept spires
    for side in (-1, 1):
        tx = side * 11.4
        ty = -0.6
        # Base plinth
        bmesh.ops.create_cone(
            bm_sand,
            cap_ends=True,
            segments=8,
            radius1=3.15,
            radius2=2.7,
            depth=2.6,
            matrix=Matrix.Translation((tx, ty, 1.3)),
        )
        # Main shaft
        bmesh.ops.create_cone(
            bm_main,
            cap_ends=True,
            segments=8,
            radius1=2.48,
            radius2=2.08,
            depth=11.4,
            matrix=Matrix.Translation((tx, ty, 8.3)),
        )
        # Decorative masonry bands & vertical buttress ribs (breaks up cylinder silhouette)
        for bz in (5.0, 9.2, 13.0):
            bmesh.ops.create_cone(
                bm_trim,
                cap_ends=True,
                segments=8,
                radius1=2.56,
                radius2=2.56,
                depth=0.48,
                matrix=Matrix.Translation((tx, ty, bz)),
            )
        for bi in range(4):
            bang = (bi / 4) * math.tau + math.pi * 0.25
            add_beveled_box(
                bm_sand,
                (tx + math.cos(bang) * 2.22, ty + math.sin(bang) * 2.22, 7.6),
                (0.48, 0.48, 10.6),
                0.04,
                1,
            )
        # Corbelled parapet crown + crenellation merlons
        bmesh.ops.create_cone(
            bm_sand,
            cap_ends=True,
            segments=8,
            radius1=2.25,
            radius2=2.9,
            depth=1.2,
            matrix=Matrix.Translation((tx, ty, 14.3)),
        )
        for ci in range(8):
            cang = (ci / 8) * math.tau
            add_beveled_box(
                bm_trim,
                (tx + math.cos(cang) * 2.65, ty + math.sin(cang) * 2.65, 15.15),
                (0.62, 0.62, 0.68),
                0.04,
                1,
            )
        # Gold collar ring beneath swept roof
        bmesh.ops.create_cone(
            bm_gold,
            cap_ends=True,
            segments=12,
            radius1=2.82,
            radius2=2.82,
            depth=0.28,
            matrix=Matrix.Translation((tx, ty, 16.48)),
        )
        # Glowing lantern belfry
        bmesh.ops.create_cone(
            bm_lantern,
            cap_ends=True,
            segments=8,
            radius1=1.05,
            radius2=1.05,
            depth=1.55,
            matrix=Matrix.Translation((tx, ty, 15.65)),
        )
        # Thin gold belfry mullions
        for mi in range(4):
            ang = (mi / 4) * math.tau
            add_beveled_box(
                bm_gold,
                (tx + math.cos(ang) * 1.45, ty + math.sin(ang) * 1.45, 15.65),
                (0.22, 0.22, 1.75),
                0.02,
                1,
            )
        # Swept verdigris copper spire roof
        bmesh.ops.create_cone(
            bm_roof,
            cap_ends=True,
            segments=8,
            radius1=2.75,
            radius2=1.25,
            depth=3.0,
            matrix=Matrix.Translation((tx, ty, 17.95)),
        )
        bmesh.ops.create_cone(
            bm_roof,
            cap_ends=True,
            segments=8,
            radius1=1.35,
            radius2=0.1,
            depth=4.4,
            matrix=Matrix.Translation((tx, ty, 21.65)),
        )
        # Bronze-gold finial needle
        bmesh.ops.create_cone(
            bm_gold,
            cap_ends=True,
            segments=8,
            radius1=0.22,
            radius2=0.02,
            depth=2.0,
            matrix=Matrix.Translation((tx, ty, 24.65)),
        )

    # Ceremonial approach steps + flanking lantern pedestals
    for si in range(5):
        add_beveled_box(
            bm_trim if si % 2 else bm_main,
            (0.0, 5.2 + si * 0.95, 0.85 - si * 0.2),
            (11.4 + si * 0.35, 1.05, 0.34),
            0.04,
            1,
        )
    for side in (-1, 1):
        lx, ly = side * 6.2, 9.6
        add_beveled_box(bm_sand, (lx, ly, 0.85), (1.15, 1.15, 1.8), 0.06, 2)
        bmesh.ops.create_cone(
            bm_gold,
            cap_ends=True,
            segments=8,
            radius1=0.34,
            radius2=0.48,
            depth=0.4,
            matrix=Matrix.Translation((lx, ly, 1.95)),
        )
        bmesh.ops.create_icosphere(
            bm_lantern,
            subdivisions=2,
            radius=0.32,
            matrix=Matrix.Translation((lx, ly, 2.38)),
        )

    finalize_mesh("Gateway_Limestone", bm_main, mat_limestone)
    finalize_mesh("Gateway_Sandstone", bm_sand, mat_sandstone)
    finalize_mesh("Gateway_Trim", bm_trim, mat_trim)
    finalize_mesh("Gateway_Gold", bm_gold, mat_gold)
    finalize_mesh("Gateway_Roof", bm_roof, mat_roof)
    finalize_mesh("Gateway_Lanterns", bm_lantern, mat_lantern, smooth=True)

    # Draped hanging ivy curtains & tapered vine ribbons (replaces round green spheres!)
    bm_ivy = bmesh.new()
    vine_drapes = [
        # (x, y, top_z, width, drop_len)
        (-8.9, 2.38, 10.6, 0.95, 2.8),
        (-8.1, 2.48, 10.4, 0.72, 1.9),
        (-5.7, 2.52, 15.8, 0.85, 2.2),
        (-4.6, 2.56, 15.7, 0.58, 1.5),
        (8.9, 2.38, 10.6, 0.95, 2.6),
        (8.0, 2.48, 10.3, 0.68, 1.8),
        (5.8, 2.52, 15.8, 0.82, 2.4),
        (4.7, 2.56, 15.6, 0.55, 1.4),
        (-9.4, -2.05, 10.4, 0.88, 2.3),
        (9.3, -2.05, 10.3, 0.86, 2.1),
    ]
    for vx, vy, vz, vw, vdrop in vine_drapes:
        # Three staggered tapering flat vine clusters hugging the stone face
        for k in range(3):
            t = k / 2.0
            w = vw * (1.0 - t * 0.45)
            h = vdrop * 0.42
            cz = vz - k * (vdrop * 0.34)
            add_beveled_box(bm_ivy, (vx + (k - 1) * 0.08, vy, cz), (w, 0.28, h), 0.08, 1)
    finalize_mesh("Gateway_Ivy", bm_ivy, mat_ivy, smooth=True)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
    )
    print(f"EXPORTED: {out_path}")


if __name__ == "__main__":
    out = sys.argv[-1] if len(sys.argv) > 1 and sys.argv[-1].endswith(".glb") else "public/story/models/gateway-of-awakening.glb"
    build_gateway(out)

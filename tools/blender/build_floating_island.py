"""
Blender 5.3+ procedural builder for the organic sculpted Hero Floating Island (Phase 1.7).
Exports: public/story/models/hero-floating-island.glb

Features:
  - Broad asymmetric multi-slab mesa with natural overhangs & stratified ledges
  - Rich warm limestone & ochre sandstone rock tones (never pale grey/black)
  - Subtle rolling meadow top & crisp weathered cliff facets
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, noise


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, base_color, roughness=0.9):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def sculpt_rock_slab(name, center, rx, ry, rz, seed_offset, mat_rock, mat_grass=None, subdivisions=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)

    for v in bm.verts:
        p = v.co.copy()
        # Gently rolling upper plateau instead of a dead-flat saucer
        if p.z > 0.08:
            mound = noise.noise(Vector((p.x * 2.1 + seed_offset, p.y * 2.1, 0.5))) * 0.06
            p.z = 0.08 + (p.z - 0.08) * 0.24 + mound
        else:
            # Taper underside naturally with asymmetric crags & overhangs
            q = Vector((p.x * 1.65 + seed_offset, p.y * 1.65 - seed_offset, p.z * 2.4))
            n1 = noise.noise(q)
            n2 = noise.noise(q * 2.6 + Vector((3.7, 1.3, 2.9)))
            n3 = noise.noise(q * 5.2 + Vector((1.8, 5.4, 2.1)))
            # Stepped sedimentary cliff ribs
            strata = math.sin(p.z * 16.0 + n1 * 3.0) * 0.065
            overhang = math.exp(-((p.z + 0.05) ** 2) * 18.0) * 0.08
            disp = 1.0 + n1 * 0.25 + n2 * 0.1 + n3 * 0.04 + strata + overhang
            p.x *= disp
            p.y *= disp
            p.z *= 1.0 + n1 * 0.2 + abs(n2) * 0.08

        v.co = Vector((
            center[0] + p.x * rx,
            center[1] + p.y * ry,
            center[2] + p.z * rz,
        ))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_rock)
    if mat_grass is not None:
        obj.data.materials.append(mat_grass)
        for poly in mesh.polygons:
            if poly.normal.z > 0.52 and poly.center.z > center[2] - 0.25:
                poly.material_index = 1
                poly.use_smooth = True
            else:
                poly.material_index = 0
                # Crisp sculpted rock facets catch golden-hour raking light dramatically
                poly.use_smooth = False
    else:
        mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
    return obj


def build_hero_island(out_path):
    clear_scene()

    # Warm golden-hour limestone/ochre sandstone palette
    mat_rock = make_pbr_mat("WarmLimestoneCliff", (0.72, 0.59, 0.43), roughness=0.92)
    mat_sand = make_pbr_mat("WarmOchreSandstone", (0.60, 0.47, 0.34), roughness=0.94)
    mat_grass = make_pbr_mat("SunlitSageMeadow", (0.37, 0.49, 0.24), roughness=0.88)

    # Rich asymmetric multi-slab cliff mass with deep sculpted underside overhangs
    sculpt_rock_slab("Island_MainMesa", (0.0, 0.0, 0.0), 27.5, 25.0, 11.2, 1.3, mat_rock, mat_grass, subdivisions=4)
    sculpt_rock_slab("Island_WestShelf", (-18.5, 4.2, -2.2), 14.2, 12.2, 8.2, 4.7, mat_sand, mat_grass, subdivisions=3)
    sculpt_rock_slab("Island_EastShelf", (17.8, -3.2, -1.8), 14.6, 12.6, 8.5, 8.9, mat_rock, mat_grass, subdivisions=3)
    sculpt_rock_slab("Island_SouthButtress", (-3.2, 15.2, -3.6), 11.2, 8.4, 7.6, 12.4, mat_sand, mat_grass, subdivisions=3)
    sculpt_rock_slab("Island_NorthSpur", (-4.8, -15.8, -3.2), 12.5, 10.5, 8.0, 16.8, mat_rock, mat_grass, subdivisions=3)
    # Layered under-keel rock masses for heroic floating silhouette
    sculpt_rock_slab("Island_KeelA", (-4.2, -1.8, -7.8), 14.8, 12.5, 7.8, 22.1, mat_sand, None, subdivisions=3)
    sculpt_rock_slab("Island_KeelB", (6.0, 2.2, -9.2), 11.2, 9.6, 7.2, 27.3, mat_rock, None, subdivisions=3)
    sculpt_rock_slab("Island_KeelTip", (-1.0, 0.2, -12.6), 6.8, 5.8, 5.8, 31.4, mat_sand, None, subdivisions=2)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
    )
    print(f"EXPORTED: {out_path}")


if __name__ == "__main__":
    out = sys.argv[-1] if len(sys.argv) > 1 and sys.argv[-1].endswith(".glb") else "public/story/models/hero-floating-island.glb"
    build_hero_island(out)

"""
Blender 5.3+ procedural builders for stylized-realistic cypress and broadleaf trees.
Exports:
  public/story/models/cypress-tree.glb
  public/story/models/broadleaf-tree.glb
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector, noise


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, base_color, roughness=0.88):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def add_leaf_puff(bm, center, rx, ry, rz, seed):
    ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    for v in ret["verts"]:
        p = v.co.copy()
        n = noise.noise(Vector((p.x * 1.9 + seed, p.y * 1.9 - seed, p.z * 1.9)))
        disp = 0.86 + n * 0.28
        v.co = Vector((
            center[0] + p.x * rx * disp,
            center[1] + p.y * ry * disp,
            center[2] + p.z * rz * disp,
        ))


def finalize(name, bm, mat, smooth=True):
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


def build_cypress(out_path):
    clear_scene()
    mat_bark = make_pbr_mat("BarkDark", (0.31, 0.24, 0.18), roughness=0.95)
    mat_pine = make_pbr_mat("CypressPine", (0.20, 0.34, 0.22), roughness=0.86)

    bm_t = bmesh.new()
    bmesh.ops.create_cone(
        bm_t,
        cap_ends=True,
        segments=8,
        radius1=0.28,
        radius2=0.1,
        depth=2.8,
        matrix=Matrix.Translation((0, 0, 1.4)),
    )
    finalize("Cypress_Trunk", bm_t, mat_bark, smooth=True)

    bm_f = bmesh.new()
    tiers = [
        (0.0, 0.0, 2.6, 1.15, 1.1, 1.45, 1.1),
        (0.12, -0.08, 4.1, 0.96, 0.92, 1.38, 3.4),
        (-0.08, 0.1, 5.45, 0.72, 0.74, 1.25, 5.8),
        (0.04, 0.02, 6.65, 0.44, 0.45, 1.05, 8.2),
    ]
    for cx, cy, cz, rx, ry, rz, sd in tiers:
        add_leaf_puff(bm_f, (cx, cy, cz), rx, ry, rz, sd)
    finalize("Cypress_Canopy", bm_f, mat_pine, smooth=False)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True, export_yup=True)
    print(f"EXPORTED: {out_path}")


def build_broadleaf(out_path):
    clear_scene()
    mat_bark = make_pbr_mat("BarkOak", (0.34, 0.26, 0.19), roughness=0.95)
    mat_sage = make_pbr_mat("CanopySage", (0.39, 0.52, 0.29), roughness=0.84)

    bm_t = bmesh.new()
    bmesh.ops.create_cone(
        bm_t,
        cap_ends=True,
        segments=8,
        radius1=0.34,
        radius2=0.18,
        depth=2.8,
        matrix=Matrix.Translation((0, 0, 1.4)),
    )
    finalize("Broadleaf_Trunk", bm_t, mat_bark, smooth=True)

    bm_f = bmesh.new()
    clusters = [
        (0.0, 0.0, 3.7, 1.65, 1.55, 1.15, 2.2),
        (1.05, 0.45, 3.35, 1.15, 1.05, 0.92, 4.7),
        (-0.95, 0.25, 3.25, 1.1, 1.15, 0.88, 7.3),
        (0.15, -0.85, 3.55, 1.05, 1.05, 0.86, 9.6),
        (0.2, 0.25, 4.6, 1.1, 1.0, 0.82, 12.1),
    ]
    for cx, cy, cz, rx, ry, rz, sd in clusters:
        add_leaf_puff(bm_f, (cx, cy, cz), rx, ry, rz, sd)
    finalize("Broadleaf_Canopy", bm_f, mat_sage, smooth=False)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True, export_yup=True)
    print(f"EXPORTED: {out_path}")


if __name__ == "__main__":
    out_dir = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith(".py") else "public/story/models"
    build_cypress(os.path.join(out_dir, "cypress-tree.glb"))
    build_broadleaf(os.path.join(out_dir, "broadleaf-tree.glb"))

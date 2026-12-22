"""
Blender 5.3.1 — Export Phase 3.2 Traveller Prototype (restyled Xbot.glb)
and Chapter 01 Poly Haven Courtyard Props (ferns, flowers, boulders, lanterns, trees).
"""

import math
import os
import random
import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSET_DIR = os.path.join(ROOT, "tools", "blender", "assets")
OUT_DIR = os.path.join(ROOT, "public", "story", "models")


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_traveller():
    clear_scene()
    src = os.path.join(ASSET_DIR, "traveller", "Xbot.glb")
    bpy.ops.import_scene.gltf(filepath=src)

    # Restyle Xbot's two materials into a warm stylized-fantasy traveller
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if not bsdf:
            continue
        lname = mat.name.lower()
        if "alpha_surface" in lname or "surface" in lname:
            # Slate-indigo cloak/tunic
            bsdf.inputs["Base Color"].default_value = (0.16, 0.23, 0.36, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.72
            bsdf.inputs["Metallic"].default_value = 0.08
        else:
            # Warm leather & gold trim joints
            bsdf.inputs["Base Color"].default_value = (0.76, 0.58, 0.32, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.45
            bsdf.inputs["Metallic"].default_value = 0.35

    out_path = os.path.join(OUT_DIR, "traveller.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_animations=True,
        export_skins=True,
        export_materials="EXPORT",
    )
    print(f"Exported Traveller: {out_path} (actions={[a.name for a in bpy.data.actions]})")


def import_normalized(filepath, target_height, decimate_ratio=0.15):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=filepath)
    objs = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new("TmpRoot", None)
    bpy.context.scene.collection.objects.link(root)
    for o in objs:
        if o.parent is None:
            o.parent = root
    bpy.context.view_layer.update()

    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type == "MESH":
            for c in o.bound_box:
                wc = o.matrix_world @ Vector(c)
                min_v.x, min_v.y, min_v.z = min(min_v.x, wc.x), min(min_v.y, wc.y), min(min_v.z, wc.z)
                max_v.x, max_v.y, max_v.z = max(max_v.x, wc.x), max(max_v.y, wc.y), max(max_v.z, wc.z)

    s = target_height / max(0.001, max_v.z - min_v.z)
    root.scale = (s, s, s)
    cx = (min_v.x + max_v.x) * 0.5 * s
    cy = (min_v.y + max_v.y) * 0.5 * s
    cz = min_v.z * s
    root.location = (-cx, -cy, -cz)
    bpy.context.view_layer.update()

    # Apply transforms & decimate high-poly scans so browser stays 60 FPS
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if decimate_ratio < 1.0:
        for o in objs:
            if o.type == "MESH" and len(o.data.polygons) > 350:
                mod = o.modifiers.new(name="Decimate", type="DECIMATE")
                mod.ratio = decimate_ratio
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(root, do_unlink=True)
    return objs


def export_courtyard_props():
    clear_scene()
    rng = random.Random(3202)
    # Build single clean instances of Poly Haven fern, flower, boulder, lantern
    # placed in a small collection so Three.js can clone/instance them or render directly
    boulder_objs = import_normalized(os.path.join(ASSET_DIR, "boulder_01", "boulder_01.gltf"), 1.7, decimate_ratio=0.08)
    fern_objs = import_normalized(os.path.join(ASSET_DIR, "fern_02", "fern_02.gltf"), 0.85, decimate_ratio=0.35)
    flower_objs = import_normalized(os.path.join(ASSET_DIR, "periwinkle_plant", "periwinkle_plant.gltf"), 0.55, decimate_ratio=0.22)
    lantern_objs = import_normalized(os.path.join(ASSET_DIR, "Lantern_01", "Lantern_01.gltf"), 0.95, decimate_ratio=0.18)

    # Duplicate along the courtyard (leaving templates at origin hidden or placed)
    placed_all = []

    def place_copy(src_objs, loc, rot_z, scale=1.0):
        for o in src_objs:
            c = o.copy()
            c.data = o.data
            c.location = (o.location.x * scale + loc[0], o.location.y * scale + loc[1], o.location.z * scale + loc[2])
            c.rotation_euler = (0, 0, rot_z)
            c.scale = (scale, scale, scale)
            bpy.context.scene.collection.objects.link(c)
            placed_all.append(c)

    for side in (-1, 1):
        for i in range(5):
            py = -25.0 + i * 5.0
            px = side * (10.5 + rng.uniform(0.5, 3.8))
            place_copy(boulder_objs, (px, py, 2.0), rng.uniform(0, 6.28), rng.uniform(0.85, 1.35))
            place_copy(fern_objs, (side * 7.2, py + 0.5, 2.2), rng.uniform(0, 6.28), rng.uniform(0.9, 1.25))
            place_copy(flower_objs, (side * 6.9, py - 0.7, 2.2), rng.uniform(0, 6.28), rng.uniform(0.9, 1.3))
        for l_i in range(2):
            ly = -19.0 + l_i * 12.8
            lx = side * (7.2 - l_i * 0.35)
            place_copy(lantern_objs, (lx, ly, 3.85), 0.0, 1.0)

    # Remove original templates at origin
    for o in boulder_objs + fern_objs + flower_objs + lantern_objs:
        bpy.data.objects.remove(o, do_unlink=True)

    out_path = os.path.join(OUT_DIR, "chapter01-props.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"Exported Chapter 01 Poly Haven Props: {out_path}")


if __name__ == "__main__":
    export_traveller()
    export_courtyard_props()

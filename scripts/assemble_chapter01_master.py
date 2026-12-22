"""
Blender 5.3.1 — Phase 3.2 Master Scene Assembler & Offline Preview Renderer.
Imports real CC0 Poly Haven 3D models, normalizes their scale, assembles
Chapter 01 (Arrival Courtyard, Sculpted Cliffs, Monumental Gateway, Bridge,
Geometry Nodes Vegetation Scattering), saves:
  tools/blender/scenes/chapter01-master.blend
and renders 3 offline Eevee preview compositions:
  tools/blender/previews/preview_A_courtyard.jpg
  tools/blender/previews/preview_B_gateway_low.jpg
  tools/blender/previews/preview_C_kingdom_through_arch.jpg
"""

import math
import os
import random
import bpy
from mathutils import Vector, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSET_DIR = os.path.join(ROOT, "tools", "blender", "assets")
SCENE_PATH = os.path.join(ROOT, "tools", "blender", "scenes", "chapter01-master.blend")
PREVIEW_DIR = os.path.join(ROOT, "tools", "blender", "previews")
HDRI_PATH = os.path.join(ROOT, "public", "story", "hdri", "kloppenheim_06_puresky_1k.hdr")
ISLAND_GLB = os.path.join(ROOT, "public", "story", "models", "hero-floating-island.glb")
GATEWAY_GLB = os.path.join(ROOT, "public", "story", "models", "gateway-of-awakening.glb")
VIADUCT_GLB = os.path.join(ROOT, "public", "story", "models", "viaduct-bridge.glb")

os.makedirs(os.path.dirname(SCENE_PATH), exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_collection(name, parent=None):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(col)
    return col


def import_gltf_to_collection(filepath, col_name, target_height=None, remove_keywords=(), parent_col=None):
    col = ensure_collection(col_name, parent=parent_col)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=filepath)
    imported = [o for o in bpy.data.objects if o not in before]

    # Optionally remove closed door panels etc.
    kept = []
    for obj in imported:
        lname = obj.name.lower()
        if any(k in lname for k in remove_keywords):
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        col.objects.link(obj)
        kept.append(obj)

    # Create a parent Empty so each asset can be instanced/placed cleanly
    root_empty = bpy.data.objects.new(f"{col_name}_Root", None)
    col.objects.link(root_empty)
    for obj in kept:
        if obj.parent is None:
            obj.parent = root_empty

    bpy.context.view_layer.update()
    # Compute world bounding box of meshes
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    has_mesh = False
    for obj in kept:
        if obj.type == "MESH":
            has_mesh = True
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                min_v.x = min(min_v.x, wc.x)
                min_v.y = min(min_v.y, wc.y)
                min_v.z = min(min_v.z, wc.z)
                max_v.x = max(max_v.x, wc.x)
                max_v.y = max(max_v.y, wc.y)
                max_v.z = max(max_v.z, wc.z)

    if has_mesh and target_height is not None:
        h = max(0.001, max_v.z - min_v.z)
        s = target_height / h
        root_empty.scale = (s, s, s)
        bpy.context.view_layer.update()
        # Re-center XY and ground Z=0
        cx = (min_v.x + max_v.x) * 0.5 * s
        cy = (min_v.y + max_v.y) * 0.5 * s
        cz = min_v.z * s
        root_empty.location = (-cx, -cy, -cz)
        bpy.context.view_layer.update()

    print(f"Imported {col_name}: meshes={sum(1 for o in kept if o.type=='MESH')}, bbox_z={min_v.z:.2f}..{max_v.z:.2f}")
    return root_empty, kept


def duplicate_hierarchy(src_root, col, location=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1)):
    new_root = src_root.copy()
    new_root.location = location
    new_root.rotation_euler = rotation
    new_root.scale = (
        src_root.scale[0] * scale[0],
        src_root.scale[1] * scale[1],
        src_root.scale[2] * scale[2],
    )
    col.objects.link(new_root)
    for child in src_root.children_recursive:
        nc = child.copy()
        nc.parent = new_root if child.parent == src_root else nc.parent
        col.objects.link(nc)
    return new_root


def add_geometry_nodes_scatter(emitter_obj, instance_col_name, seed, density=1.2, min_scale=0.75, max_scale=1.35):
    """Uses Blender 5.3.1 Geometry Nodes to scatter Poly Haven vegetation naturally
    outside the central stone walkway (|x| > 6.8)."""
    inst_col = bpy.data.collections.get(instance_col_name)
    if not inst_col:
        return

    mod = emitter_obj.modifiers.new(name=f"Scatter_{instance_col_name}", type="NODES")
    ng = bpy.data.node_groups.new(name=f"GN_{instance_col_name}", type="GeometryNodeTree")
    mod.node_group = ng

    ng.interface.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")

    nodes = ng.nodes
    links = ng.links
    n_in = nodes.new("NodeGroupInput")
    n_out = nodes.new("NodeGroupOutput")
    n_join = nodes.new("GeometryNodeJoinGeometry")

    n_dist = nodes.new("GeometryNodeDistributePointsOnFaces")
    n_dist.distribute_method = "POISSON"
    n_dist.inputs["Distance Min"].default_value = max(0.35, 1.5 / max(0.2, density))
    n_dist.inputs["Density Max"].default_value = density
    n_dist.inputs["Seed"].default_value = seed

    # Mask: only scatter on upward-facing terrain outside central stone path (|x| > 6.8)
    n_pos = nodes.new("GeometryNodeInputPosition")
    n_sep = nodes.new("ShaderNodeSeparateXYZ")
    n_abs = nodes.new("ShaderNodeMath")
    n_abs.operation = "ABSOLUTE"
    n_gt_path = nodes.new("ShaderNodeMath")
    n_gt_path.operation = "GREATER_THAN"
    n_gt_path.inputs[1].default_value = 6.8

    n_norm = nodes.new("GeometryNodeInputNormal")
    n_sep_n = nodes.new("ShaderNodeSeparateXYZ")
    n_gt_up = nodes.new("ShaderNodeMath")
    n_gt_up.operation = "GREATER_THAN"
    n_gt_up.inputs[1].default_value = 0.72

    n_and = nodes.new("ShaderNodeMath")
    n_and.operation = "MULTIPLY"

    links.new(n_pos.outputs["Position"], n_sep.inputs["Vector"])
    links.new(n_sep.outputs["X"], n_abs.inputs[0])
    links.new(n_abs.outputs["Value"], n_gt_path.inputs[0])
    links.new(n_norm.outputs["Normal"], n_sep_n.inputs["Vector"])
    links.new(n_sep_n.outputs["Z"], n_gt_up.inputs[0])
    links.new(n_gt_path.outputs["Value"], n_and.inputs[0])
    links.new(n_gt_up.outputs["Value"], n_and.inputs[1])
    links.new(n_and.outputs["Value"], n_dist.inputs["Selection"])

    n_col_info = nodes.new("GeometryNodeCollectionInfo")
    n_col_info.inputs["Collection"].default_value = inst_col
    if "Separate Children" in n_col_info.inputs:
        n_col_info.inputs["Separate Children"].default_value = True
    if "Reset Children" in n_col_info.inputs:
        n_col_info.inputs["Reset Children"].default_value = True

    n_rand_rot = nodes.new("FunctionNodeRandomValue")
    n_rand_rot.data_type = "FLOAT_VECTOR"
    n_rand_rot.inputs["Min"].default_value = (-0.06, -0.06, 0.0)
    n_rand_rot.inputs["Max"].default_value = (0.06, 0.06, math.pi * 2.0)
    n_rand_rot.inputs["Seed"].default_value = seed + 1

    n_rand_scale = nodes.new("FunctionNodeRandomValue")
    n_rand_scale.data_type = "FLOAT"
    n_rand_scale.inputs["Min"].default_value = min_scale
    n_rand_scale.inputs["Max"].default_value = max_scale
    n_rand_scale.inputs["Seed"].default_value = seed + 2

    n_inst = nodes.new("GeometryNodeInstanceOnPoints")
    n_inst.inputs["Pick Instance"].default_value = True

    links.new(n_in.outputs["Geometry"], n_dist.inputs["Mesh"])
    links.new(n_dist.outputs["Points"], n_inst.inputs["Points"])
    links.new(n_col_info.outputs["Instances"], n_inst.inputs["Instance"])
    links.new(n_rand_rot.outputs["Value"], n_inst.inputs["Rotation"])
    links.new(n_rand_scale.outputs["Value"], n_inst.inputs["Scale"])

    links.new(n_in.outputs["Geometry"], n_join.inputs["Geometry"])
    links.new(n_inst.outputs["Instances"], n_join.inputs["Geometry"])
    links.new(n_join.outputs["Geometry"], n_out.inputs["Geometry"])


def setup_world_and_lighting():
    scene = bpy.context.scene
    world = bpy.data.worlds.new("KingdomWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    n_out = nt.nodes.new("ShaderNodeOutputWorld")
    n_bg = nt.nodes.new("ShaderNodeBackground")
    n_bg.inputs["Strength"].default_value = 0.85

    if os.path.exists(HDRI_PATH):
        n_env = nt.nodes.new("ShaderNodeTexEnvironment")
        n_env.image = bpy.data.images.load(HDRI_PATH)
        nt.links.new(n_env.outputs["Color"], n_bg.inputs["Color"])
    else:
        n_bg.inputs["Color"].default_value = (0.55, 0.72, 0.88, 1.0)
    nt.links.new(n_bg.outputs["Background"], n_out.inputs["Surface"])

    # Golden-hour directional sun
    sun_data = bpy.data.lights.new("GoldenSun", type="SUN")
    sun_data.energy = 3.6
    sun_data.color = (1.0, 0.86, 0.64)
    sun_data.angle = math.radians(2.5)
    sun_obj = bpy.data.objects.new("GoldenSun", sun_data)
    scene.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(66), math.radians(12), math.radians(-145))


def render_preview(cam_loc, look_target, filename, lens=35.0):
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new(f"Cam_{filename}")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new(f"Cam_{filename}", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = cam_loc
    direction = Vector(look_target) - Vector(cam_loc)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    scene.camera = cam_obj
    scene.render.filepath = os.path.join(PREVIEW_DIR, filename)
    bpy.ops.render.render(write_still=True)
    print(f"Rendered preview: {scene.render.filepath}")


def main():
    clear_scene()
    setup_world_and_lighting()

    # 1. Import base sculpted island + gateway + viaduct (already Z-up from glTF importer)
    island_root, island_meshes = import_gltf_to_collection(ISLAND_GLB, "BaseTerrain")

    gw_root, _ = import_gltf_to_collection(GATEWAY_GLB, "BaseGateway")
    gw_root.location = (0, 3.0, 2.35)

    viaduct_root, _ = import_gltf_to_collection(VIADUCT_GLB, "BaseViaduct")
    viaduct_root.rotation_euler = (0, 0, math.radians(32))
    viaduct_root.location = (-13.5, 38.0, 2.2)

    # 2. Import real CC0 Poly Haven assets (into hidden AssetLibrary collection)
    lib_col = ensure_collection("AssetLibrary")
    lib_col.hide_render = True

    cliff_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "coastal_cliff_01", "coastal_cliff_01.gltf"), "Lib_CliffA", target_height=9.0, parent_col=lib_col)
    cliff_b, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "namaqualand_cliff_01", "namaqualand_cliff_01.gltf"), "Lib_CliffB", target_height=9.0, parent_col=lib_col)
    boulder_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "boulder_01", "boulder_01.gltf"), "Lib_BoulderA", target_height=1.8, parent_col=lib_col)
    boulder_grp, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "namaqualand_boulders_01", "namaqualand_boulders_01.gltf"), "Lib_BoulderGrp", target_height=2.2, parent_col=lib_col)
    lantern_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "Lantern_01", "Lantern_01.gltf"), "Lib_Lantern", target_height=0.95, parent_col=lib_col)
    tree_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "island_tree_01", "island_tree_01.gltf"), "Lib_TreeA", target_height=9.0, parent_col=lib_col)
    shrub_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "shrub_01", "shrub_01.gltf"), "Lib_Shrub", target_height=1.35, parent_col=lib_col)
    fern_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "fern_02", "fern_02.gltf"), "Lib_Fern", target_height=0.85, parent_col=lib_col)
    grass_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "grass_medium_01", "grass_medium_01.gltf"), "Lib_Grass", target_height=0.55, parent_col=lib_col)
    flower_a, _ = import_gltf_to_collection(os.path.join(ASSET_DIR, "periwinkle_plant", "periwinkle_plant.gltf"), "Lib_Flower", target_height=0.45, parent_col=lib_col)

    # 3. Place Poly Haven Cliffs & Boulders around the Floating Island Rim & Courtyard
    env_col = ensure_collection("Chapter01_Environment")
    rng = random.Random(3201)

    for i in range(8):
        side = -1 if i < 4 else 1
        px = side * (56.0 + rng.uniform(0.0, 4.0))
        py = -20.0 + (i % 4) * 16.0
        duplicate_hierarchy(cliff_b, env_col, location=(px, py, -12.0 + rng.uniform(-1.5, 0.5)), rotation=(0, 0, rng.uniform(0, 6.28)), scale=(0.25, 0.25, 0.75))

    # Courtyard boulders, ferns, shrubs, flowers, and trees framing the arrival path
    for side in (-1, 1):
        for i in range(5):
            py_pos = -26.0 + i * 5.2
            px = side * (11.2 + rng.uniform(0.8, 4.5))
            duplicate_hierarchy(boulder_a if i % 2 == 0 else boulder_grp, env_col, location=(px, py_pos, 2.0), rotation=(0, 0, rng.uniform(0, 6.28)))
            duplicate_hierarchy(shrub_a, env_col, location=(px * 0.88, py_pos + 1.4, 2.1), rotation=(0, 0, rng.uniform(0, 6.28)))
            duplicate_hierarchy(fern_a, env_col, location=(side * 7.2, py_pos + 0.6, 2.25), rotation=(0, 0, rng.uniform(0, 6.28)))
            duplicate_hierarchy(flower_a, env_col, location=(side * 6.9, py_pos - 0.8, 2.25), rotation=(0, 0, rng.uniform(0, 6.28)))

        for t_i in range(6):
            ty = -22.0 + t_i * 7.5 + rng.uniform(-1.5, 1.5)
            tx = side * (13.5 + rng.uniform(1.5, 12.0))
            sc = rng.uniform(0.9, 1.4)
            duplicate_hierarchy(tree_a, env_col, location=(tx, ty, 2.1), rotation=(0, 0, rng.uniform(0, 6.28)), scale=(sc, sc, sc))

        # Place Poly Haven Lantern_01 on forecourt plinths
        for l_i in range(2):
            ly = -19.0 + l_i * 12.8
            lx = side * (7.2 - l_i * 0.35)
            duplicate_hierarchy(lantern_a, env_col, location=(lx, ly, 3.85), rotation=(0, 0, 0))

    # 4. Geometry Nodes scattering on terrain mesh
    bpy.context.view_layer.update()
    for m_obj in island_meshes:
        if m_obj.type == "MESH" and "Island" in m_obj.name:
            add_geometry_nodes_scatter(m_obj, "Lib_Grass", seed=101, density=0.8, min_scale=0.8, max_scale=1.4)

    # 5. Save persistent editable master .blend
    bpy.ops.wm.save_as_mainfile(filepath=SCENE_PATH)
    print(f"Saved master Blender scene: {SCENE_PATH}")

    # 6. Render 3 offline Eevee previews
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 90

    # Note: In Blender Z-up, camera look target is (x, -z_three, y_three)
    render_preview((0, -28.0, 4.2), (0, 3.0, 8.2), "preview_A_courtyard.jpg", lens=32.0)
    render_preview((3.4, -14.5, 4.2), (0, 3.0, 9.5), "preview_B_gateway_low.jpg", lens=35.0)
    render_preview((0, 3.8, 6.8), (-12.0, 36.0, 3.5), "preview_C_kingdom_through_arch.jpg", lens=30.0)


if __name__ == "__main__":
    main()

"""
Blender 5.3.1 script to build the Phase 3.1 Chapter 01 (Gateway of Awakening)
hero environment:
  1. public/story/models/hero-floating-island.glb
  2. public/story/models/gateway-of-awakening.glb
  3. public/story/models/viaduct-bridge.glb
  4. public/story/models/cypress-tree.glb
  5. public/story/models/broadleaf-tree.glb

Run:
  blender --background --python scripts/build_chapter01_blender.py
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, noise

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "story", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_material(name, base_color, roughness=0.8, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_shared_materials():
    return {
        "grass": get_or_create_material("Mat_GrassTerrain", (0.36, 0.48, 0.27), roughness=0.92),
        "cliff": get_or_create_material("Mat_CliffRock", (0.48, 0.42, 0.36), roughness=0.92),
        "sandstone": get_or_create_material("Mat_SandstoneMasonry", (0.82, 0.74, 0.61), roughness=0.80),
        "limestone": get_or_create_material("Mat_LimestoneTrim", (0.90, 0.85, 0.76), roughness=0.76),
        "walkway": get_or_create_material("Mat_WalkwayCobble", (0.64, 0.59, 0.50), roughness=0.84),
        "verdigris": get_or_create_material("Mat_VerdigrisCopper", (0.28, 0.52, 0.46), roughness=0.48, metallic=0.35),
        "gold": get_or_create_material("Mat_GoldAccent", (0.85, 0.66, 0.28), roughness=0.28, metallic=0.88),
        "bronze": get_or_create_material("Mat_DarkBronze", (0.20, 0.17, 0.14), roughness=0.45, metallic=0.75),
        "moss": get_or_create_material("Mat_MossVine", (0.26, 0.40, 0.21), roughness=0.90),
        "lantern": get_or_create_material(
            "Mat_LanternGlow", (1.0, 0.86, 0.55), roughness=0.2, emission=(1.0, 0.74, 0.32), emission_strength=3.0
        ),
        "trunk": get_or_create_material("Mat_TreeTrunk", (0.34, 0.25, 0.18), roughness=0.92),
        "canopy_cy": get_or_create_material("Mat_CypressCanopy", (0.22, 0.36, 0.24), roughness=0.88),
        "canopy_bl": get_or_create_material("Mat_BroadleafCanopy", (0.34, 0.49, 0.26), roughness=0.86),
    }


def apply_box_uvs(obj, scale=0.18):
    """Assign clean world-space triplanar/box UVs so tiled PBR maps never stretch."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if ay >= ax and ay >= az:
                u, v = co.x * scale, co.z * scale
            elif ax >= ay and ax >= az:
                u, v = co.z * scale, co.y * scale
            else:
                u, v = co.x * scale, co.y * scale
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def export_glb(objects, filename):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        use_selection=True,
        export_format="GLB",
        export_yup=False,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
    )
    print(f"Exported: {out_path}")


def add_box(bm, center, size, mat_index=0, bevel=0.0):
    mat = Matrix.Translation(center) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_index
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    return verts


def add_cylinder(bm, center, radius_bottom, radius_top, height, segments=16, mat_index=0):
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=height,
        matrix=Matrix.Translation(center),
    )
    verts = ret["verts"]
    for v in verts:
        for f in v.link_faces:
            f.material_index = mat_index
    return verts


# ==============================================================================
# 1. HERO FLOATING ISLAND (Asymmetric Multi-Tiered Mesa + Crags + Waterfall Gorge)
# ==============================================================================
def build_hero_island(mats):
    clear_scene()
    mats = create_shared_materials()

    bm = bmesh.new()
    radius_base = 42.0
    depth = 34.0
    cols = 72
    rings_top = 14
    rings_side = 18
    total_rings = rings_top + rings_side

    rng = random.Random(1011)
    keel_x = 4.2
    keel_z = -3.8

    def rim_radius(angle):
        cx, cz = math.cos(angle), math.sin(angle)
        lobes = 1.0 + 0.14 * math.sin(angle * 2.0 + 0.6) + 0.09 * math.cos(angle * 3.0 - 0.4)
        n = noise.noise(Vector((cx * 1.8, cz * 1.8, 1.3))) * 0.22
        n2 = noise.noise(Vector((cx * 4.2, cz * 4.2, 5.1))) * 0.08
        return radius_base * lobes * (0.92 + n + n2)

    grid = []
    for r in range(total_rings + 1):
        row = []
        for c in range(cols):
            angle = (c / cols) * math.pi * 2.0
            rim_r = rim_radius(angle)
            if r <= rings_top:
                t = r / rings_top
                rad = rim_r * t
                px = math.cos(angle) * rad
                pz = math.sin(angle) * rad

                # Natural tiered terrain: flat central causeway corridor, rising flanking ridges
                corridor_mask = max(0.0, min(1.0, (abs(px) - 5.5) / 10.0))
                ridge = (
                    noise.turbulence_vector(Vector((px * 0.06, pz * 0.06, 2.4)), 3, False).x * 2.8
                    + 1.6 * math.sin(px * 0.08 + 0.5)
                ) * corridor_mask
                rim_drop = (t ** 4.5) * 1.4
                py = 2.4 + ridge * (0.25 + 0.75 * t) - rim_drop

                # Carve south landing ramp (z > 10, |x| < 7)
                if pz > 8.0 and abs(px) < 7.5:
                    ramp_t = max(0.0, min(1.0, (pz - 8.0) / 18.0))
                    side_t = 1.0 - (abs(px) / 7.5) ** 2
                    py -= ramp_t * side_t * 2.3

                # Carve right-front waterfall gorge (x in [15, 25], z in [4, 15])
                wf_dist = math.hypot(px - 20.5, pz - 10.5)
                if wf_dist < 6.5 and t > 0.35:
                    gorge = (1.0 - wf_dist / 6.5) * min(1.0, (t - 0.35) / 0.3)
                    py -= gorge * 2.2
            else:
                t = (r - rings_top) / rings_side
                cliff_profile = (
                    1.0 - t * 0.14
                    if t < 0.38
                    else ((max(0.0, 1.0 - (t - 0.38) / 0.62)) ** 0.64) * 0.946
                )
                ledge = math.sin(t * math.pi * 7.0 + noise.noise(Vector((angle * 2.0, t * 3.0, 0.0))) * 2.0) * 0.05
                crag = noise.noise(Vector((math.cos(angle) * 2.8, math.sin(angle) * 2.8, t * 4.5)))
                rad = max(0.2, rim_r * (cliff_profile + ledge * (1.0 - t * 0.5)) * (0.92 + crag * 0.18))
                shift = t ** 1.45
                px = math.cos(angle) * rad + keel_x * shift
                pz = math.sin(angle) * rad + keel_z * shift
                py = 1.15 - (t ** 1.12) * depth + crag * (1.2 + t * 2.2)

            v = bm.verts.new((px, py, pz))
            row.append(v)
        grid.append(row)

    # Bottom keel cap vertex
    bottom_v = bm.verts.new((keel_x, -depth * 0.96, keel_z))

    for r in range(total_rings):
        for c in range(cols):
            cn = (c + 1) % cols
            v00 = grid[r][c]
            v01 = grid[r][cn]
            v10 = grid[r + 1][c]
            v11 = grid[r + 1][cn]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            if r < rings_top - 1:
                cx = (v00.co.x + v11.co.x) * 0.5
                cz = (v00.co.z + v11.co.z) * 0.5
                if abs(cx) < 5.0 and cz > -10.0 and cz < 26.0:
                    f.material_index = 2  # walkway
                else:
                    f.material_index = 0  # grass
            else:
                f.material_index = 1  # cliff

    for c in range(cols):
        cn = (c + 1) % cols
        f = bm.faces.new((grid[total_rings][c], bottom_v, grid[total_rings][cn]))
        f.smooth = True
        f.material_index = 1

    mesh = bpy.data.meshes.new("HeroFloatingIslandMesh")
    bm.to_mesh(mesh)
    bm.free()

    island_obj = bpy.data.objects.new("HeroFloatingIsland", mesh)
    bpy.context.collection.objects.link(island_obj)
    island_obj.data.materials.append(mats["grass"])
    island_obj.data.materials.append(mats["cliff"])
    island_obj.data.materials.append(mats["walkway"])
    apply_box_uvs(island_obj, scale=0.14)

    # Asymmetric Hanging Rock Spires / Crags around cliff underside
    crag_bm = bmesh.new()
    for i in range(14):
        ang = (i / 14.0) * math.pi * 2.0 + rng.uniform(-0.18, 0.18)
        r_dist = rng.uniform(22.0, 35.0)
        cx = math.cos(ang) * r_dist
        cz = math.sin(ang) * r_dist
        cy = rng.uniform(-14.0, -3.5)
        h = rng.uniform(8.0, 18.0)
        rad = rng.uniform(2.2, 4.8)
        ret = bmesh.ops.create_cone(
            crag_bm,
            cap_ends=True,
            segments=7,
            radius1=0.25,
            radius2=rad,
            depth=h,
            matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rng.uniform(-0.15, 0.15), 4, "X"),
        )
        for v in ret["verts"]:
            n = noise.noise(v.co * 0.25) * 0.9
            v.co.x += n
            v.co.z += n * 0.8
            for f in v.link_faces:
                f.material_index = 0
    crag_mesh = bpy.data.meshes.new("IslandCragsMesh")
    crag_bm.to_mesh(crag_mesh)
    crag_bm.free()
    crag_obj = bpy.data.objects.new("IslandCrags", crag_mesh)
    bpy.context.collection.objects.link(crag_obj)
    crag_obj.data.materials.append(mats["cliff"])
    apply_box_uvs(crag_obj, scale=0.16)

    # Sculpted Natural Rim Boulders flanking cliffs and causeway
    boulder_bm = bmesh.new()
    for i in range(28):
        ang = rng.uniform(0, math.pi * 2)
        dist = rng.uniform(12.0, 37.0)
        bx = math.cos(ang) * dist
        bz = math.sin(ang) * dist
        if abs(bx) < 6.5 and -12.0 < bz < 26.0:
            continue
        by = 2.0 + rng.uniform(-0.6, 1.2)
        bs = rng.uniform(1.0, 2.8)
        ret = bmesh.ops.create_icosphere(
            boulder_bm, subdivisions=2, radius=bs, matrix=Matrix.Translation((bx, by, bz))
        )
        for v in ret["verts"]:
            v.co.y *= 0.68
            v.co += noise.noise_vector(v.co * 0.45) * 0.45
            for f in v.link_faces:
                f.material_index = 0 if rng.random() > 0.28 else 1
    boulder_mesh = bpy.data.meshes.new("RimBouldersMesh")
    boulder_bm.to_mesh(boulder_mesh)
    boulder_bm.free()
    boulder_obj = bpy.data.objects.new("RimBoulders", boulder_mesh)
    bpy.context.collection.objects.link(boulder_obj)
    boulder_obj.data.materials.append(mats["cliff"])
    boulder_obj.data.materials.append(mats["moss"])
    apply_box_uvs(boulder_obj, scale=0.22)

    export_glb([island_obj, crag_obj, boulder_obj], "hero-floating-island.glb")


# ==============================================================================
# 2. MONUMENTAL GATEWAY OF AWAKENING + WEATHERED STAIRCASE + VINES + LANTERNS
# ==============================================================================
def build_gateway(mats):
    clear_scene()
    mats = create_shared_materials()

    bm = bmesh.new()
    # Material indices:
    # 0: sandstone, 1: limestone, 2: walkway, 3: verdigris, 4: gold, 5: bronze, 6: lantern, 7: moss
    mat_list = [
        mats["sandstone"],
        mats["limestone"],
        mats["walkway"],
        mats["verdigris"],
        mats["gold"],
        mats["bronze"],
        mats["lantern"],
        mats["moss"],
    ]

    rng = random.Random(3033)

    # A. Plaza & Grand Ascending Weathered Stone Staircase (facing +Z, from z=+24 to z=-6)
    add_box(bm, (0, -0.35, -1.0), (22.0, 0.7, 11.0), mat_index=2, bevel=0.06)
    num_steps = 16
    for s in range(num_steps):
        t = s / (num_steps - 1)
        sz = 4.6 + s * 1.15
        sy = -0.15 - s * 0.14
        sw = 9.2 + t * 2.4 + rng.uniform(-0.12, 0.12)
        add_box(bm, (0, sy, sz), (sw, 0.34, 1.28), mat_index=2 if s % 2 == 0 else 0, bevel=0.04)

    # Flanking stepped stone retaining walls along the staircase
    for side in (-1, 1):
        for seg in range(6):
            wz = 5.5 + seg * 3.0
            wy = 0.75 - seg * 0.36
            wx = side * (5.2 + seg * 0.22)
            add_box(bm, (wx, wy, wz), (1.35, 1.9, 3.15), mat_index=0, bevel=0.06)
            # Weathered cap stone
            add_box(bm, (wx, wy + 1.02, wz), (1.55, 0.28, 3.25), mat_index=1, bevel=0.04)

        # 3 Warm Wrought-Bronze Lanterns on Carved Plinths per side
        for l_idx in range(3):
            lz = 6.5 + l_idx * 6.2
            ly = 1.95 - l_idx * 0.74
            lx = side * (5.35 + l_idx * 0.42)
            add_box(bm, (lx, ly, lz), (0.95, 0.9, 0.95), mat_index=1, bevel=0.04)
            add_cylinder(bm, (lx, ly + 1.35, lz), 0.10, 0.08, 1.9, segments=10, mat_index=5)
            add_box(bm, (lx, ly + 2.42, lz), (0.44, 0.56, 0.44), mat_index=6, bevel=0.02)
            add_cylinder(bm, (lx, ly + 2.86, lz), 0.36, 0.04, 0.38, segments=6, mat_index=5)

    # B. Twin Monumental Buttress Towers (x = ±5.6m, z = 0)
    for side in (-1, 1):
        tx = side * 5.6
        # Stepped plinth
        add_box(bm, (tx, 1.1, 0), (4.6, 2.2, 5.2), mat_index=0, bevel=0.08)
        # Main tower shaft
        add_box(bm, (tx, 7.6, 0), (3.9, 11.2, 4.4), mat_index=0, bevel=0.08)
        # Fluted front pilasters
        for px_off in (-1.25, 1.25):
            add_box(bm, (tx + px_off, 7.4, 2.25), (0.72, 10.6, 0.45), mat_index=1, bevel=0.04)
            add_box(bm, (tx + px_off, 7.4, -2.25), (0.72, 10.6, 0.45), mat_index=1, bevel=0.04)
        # Carved cornice & upper belfry
        add_box(bm, (tx, 13.5, 0), (4.45, 0.72, 4.9), mat_index=1, bevel=0.06)
        add_box(bm, (tx, 15.2, 0), (3.1, 2.8, 3.3), mat_index=1, bevel=0.06)
        # Verdigris copper dome + gold finial
        add_cylinder(bm, (tx, 17.8, 0), 1.85, 0.15, 2.8, segments=12, mat_index=3)
        add_cylinder(bm, (tx, 19.6, 0), 0.14, 0.03, 1.2, segments=8, mat_index=4)

        # Flanking Colonnade Wings (x = ±10.5m)
        for c_i in range(3):
            cx = side * (8.8 + c_i * 2.5)
            add_box(bm, (cx, 0.45, 0.4), (1.3, 0.9, 2.2), mat_index=0, bevel=0.04)
            add_cylinder(bm, (cx, 3.9, 0.4), 0.44, 0.36, 6.2, segments=14, mat_index=1)
            add_box(bm, (cx, 7.15, 0.4), (1.15, 0.45, 1.15), mat_index=1, bevel=0.03)
        # Wing entablature & weathered stone cornice
        add_box(bm, (side * 11.3, 7.9, 0.4), (6.6, 0.95, 2.1), mat_index=0, bevel=0.06)
        add_box(bm, (side * 11.3, 8.55, 0.4), (6.9, 0.38, 2.4), mat_index=1, bevel=0.04)

    # C. Monumental Carved Semicircular Archway & Voussoirs (inner radius = 3.7m)
    arch_center_y = 6.8
    arch_r_in = 3.7
    arch_r_out = 5.2
    num_voussoirs = 15
    for i in range(num_voussoirs):
        a0 = (i / num_voussoirs) * math.pi
        a1 = ((i + 1) / num_voussoirs) * math.pi
        am = (a0 + a1) * 0.5
        is_keystone = i == num_voussoirs // 2
        r_mid = (arch_r_in + arch_r_out) * 0.5 + (0.18 if is_keystone else 0.0)
        vx = math.cos(am) * r_mid
        vy = arch_center_y + math.sin(am) * r_mid
        vw = (arch_r_out - arch_r_in) + (0.35 if is_keystone else 0.0)
        vh = (math.pi * r_mid) / num_voussoirs * 0.94
        vd = 3.8 + (0.25 if is_keystone else 0.0)
        mat = (
            Matrix.Translation((vx, vy, 0.0))
            @ Matrix.Rotation(am - math.pi * 0.5, 4, "Z")
            @ Matrix.Diagonal((vh, vw, vd, 1.0))
        )
        ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
        for v in ret["verts"]:
            for f in v.link_faces:
                f.material_index = 1 if (is_keystone or i % 2 == 0) else 0
        edges = list({e for v in ret["verts"] for f in v.link_faces for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=0.05, segments=2, affect="EDGES", clamp_overlap=True)

    # Upper Entablature, Pediment & Gold Celestial Medallion above Arch
    add_box(bm, (0, 12.8, 0), (8.2, 1.8, 3.9), mat_index=0, bevel=0.08)
    add_box(bm, (0, 14.0, 0), (8.8, 0.65, 4.4), mat_index=1, bevel=0.05)
    add_box(bm, (0, 15.6, 0), (6.4, 2.6, 3.2), mat_index=0, bevel=0.06)
    add_cylinder(bm, (0, 17.6, 0), 3.4, 0.4, 1.6, segments=8, mat_index=3)
    # Gold medallion relief on front & back
    for gz in (1.75, -1.75):
        ret = bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            segments=20,
            radius1=0.95,
            radius2=0.95,
            depth=0.22,
            matrix=Matrix.Translation((0, 15.6, gz)) @ Matrix.Rotation(math.pi * 0.5, 4, "X"),
        )
        for v in ret["verts"]:
            for f in v.link_faces:
                f.material_index = 4

    # D. Organic Hanging Vines & Moss Overgrowth on Arch and Wings
    for i in range(22):
        vx = rng.uniform(-13.5, 13.5)
        if abs(vx) < 2.8:
            vy_top = 11.4 - (vx ** 2) * 0.1
        elif abs(vx) < 7.5:
            vy_top = rng.uniform(9.0, 13.5)
        else:
            vy_top = 8.4
        vz = rng.choice([-2.15, 2.15])
        v_len = rng.uniform(1.8, 4.8)
        segs = 5
        for s in range(segs):
            st = s / segs
            sway_x = math.sin(st * 3.1 + i) * 0.18
            sway_z = math.cos(st * 2.4 + i) * 0.12
            rad = 0.14 * (1.0 - st * 0.65)
            add_box(
                bm,
                (vx + sway_x, vy_top - st * v_len, vz + sway_z),
                (rad * 1.4, v_len / segs * 1.15, rad),
                mat_index=7,
                bevel=0.01,
            )

    mesh = bpy.data.meshes.new("GatewayOfAwakeningMesh")
    bm.to_mesh(mesh)
    bm.free()

    gw_obj = bpy.data.objects.new("GatewayOfAwakening", mesh)
    bpy.context.collection.objects.link(gw_obj)
    for m in mat_list:
        gw_obj.data.materials.append(m)
    apply_box_uvs(gw_obj, scale=0.22)

    export_glb([gw_obj], "gateway-of-awakening.glb")


# ==============================================================================
# 3. ARCHED STONE VIADUCT BRIDGE (Connecting Chapter 01 -> Chapter 02)
# ==============================================================================
def build_viaduct_bridge(mats):
    clear_scene()
    mats = create_shared_materials()

    bm = bmesh.new()
    # 0: sandstone, 1: limestone, 2: walkway, 3: moss
    mat_list = [mats["sandstone"], mats["limestone"], mats["walkway"], mats["moss"]]

    length = 32.0
    width = 4.8
    # Bridge deck
    add_box(bm, (0, 0.0, 0), (width, 0.85, length), mat_index=2, bevel=0.06)
    # Parapets + stone posts
    for side in (-1, 1):
        add_box(bm, (side * (width * 0.5 - 0.28), 0.82, 0), (0.48, 0.85, length), mat_index=0, bevel=0.04)
        for p in range(-3, 4):
            add_box(bm, (side * (width * 0.5 - 0.28), 1.05, p * 4.8), (0.68, 1.35, 0.68), mat_index=1, bevel=0.04)

    # 4 tall stone piers + arched spandrels
    for p in range(-2, 3):
        pz = p * 7.2
        add_box(bm, (0, -4.6, pz), (width * 0.86, 8.6, 1.8), mat_index=0, bevel=0.08)
        add_box(bm, (0, -0.55, pz), (width * 0.96, 0.45, 2.2), mat_index=1, bevel=0.04)

    # Arch rings between piers
    for span in range(-2, 2):
        z_mid = (span + 0.5) * 7.2
        for seg in range(9):
            a = (seg / 8.0) * math.pi
            az = z_mid + math.cos(a) * 2.7
            ay = -3.2 + math.sin(a) * 2.6
            mat = (
                Matrix.Translation((0, ay, az))
                @ Matrix.Rotation(a - math.pi * 0.5, 4, "X")
                @ Matrix.Diagonal((width * 0.82, 0.75, 1.15, 1.0))
            )
            ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
            for v in ret["verts"]:
                for f in v.link_faces:
                    f.material_index = 1 if seg % 2 == 0 else 0

    mesh = bpy.data.meshes.new("ViaductBridgeMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("ViaductBridge", mesh)
    bpy.context.collection.objects.link(obj)
    for m in mat_list:
        obj.data.materials.append(m)
    apply_box_uvs(obj, scale=0.22)
    export_glb([obj], "viaduct-bridge.glb")


# ==============================================================================
# 4. DETAILED ORGANIC TREES (Cypress & Broadleaf)
# ==============================================================================
def build_cypress_tree(mats):
    clear_scene()
    mats = create_shared_materials()

    # Trunk
    bm_t = bmesh.new()
    add_cylinder(bm_t, (0, 2.0, 0), 0.34, 0.14, 4.0, segments=10, mat_index=0)
    t_mesh = bpy.data.meshes.new("CypressTrunkMesh")
    bm_t.to_mesh(t_mesh)
    bm_t.free()
    trunk_obj = bpy.data.objects.new("CypressTrunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(mats["trunk"])

    # Multi-tiered organic cypress foliage
    bm_c = bmesh.new()
    rng = random.Random(71)
    tiers = [(2.6, 1.35, 1.6), (4.2, 1.18, 1.8), (5.8, 0.95, 1.8), (7.3, 0.68, 1.6), (8.5, 0.38, 1.2)]
    for y, r, sy in tiers:
        ret = bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=r, matrix=Matrix.Translation((0, y, 0)))
        for v in ret["verts"]:
            v.co.y = y + (v.co.y - y) * sy
            v.co.x += rng.uniform(-0.12, 0.12)
            v.co.z += rng.uniform(-0.12, 0.12)
    c_mesh = bpy.data.meshes.new("CypressCanopyMesh")
    bm_c.to_mesh(c_mesh)
    bm_c.free()
    canopy_obj = bpy.data.objects.new("CypressCanopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(mats["canopy_cy"])

    export_glb([canopy_obj, trunk_obj], "cypress-tree.glb")


def build_broadleaf_tree(mats):
    clear_scene()
    mats = create_shared_materials()

    bm_t = bmesh.new()
    add_cylinder(bm_t, (0, 1.8, 0), 0.44, 0.24, 3.6, segments=10, mat_index=0)
    # 3 primary boughs
    for i in range(3):
        ang = i * (math.pi * 2.0 / 3.0) + 0.4
        mat = (
            Matrix.Translation((math.cos(ang) * 0.65, 3.5, math.sin(ang) * 0.65))
            @ Matrix.Rotation(0.55, 4, Vector((-math.sin(ang), 0, math.cos(ang))))
        )
        bmesh.ops.create_cone(bm_t, cap_ends=True, segments=8, radius1=0.22, radius2=0.10, depth=2.0, matrix=mat)
    t_mesh = bpy.data.meshes.new("BroadleafTrunkMesh")
    bm_t.to_mesh(t_mesh)
    bm_t.free()
    trunk_obj = bpy.data.objects.new("BroadleafTrunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(mats["trunk"])

    bm_c = bmesh.new()
    rng = random.Random(83)
    clusters = [
        (0.0, 4.9, 0.0, 2.15),
        (-1.5, 4.3, 0.9, 1.65),
        (1.4, 4.4, 0.8, 1.70),
        (0.2, 4.2, -1.5, 1.60),
        (0.6, 5.7, -0.3, 1.45),
    ]
    for cx, cy, cz, cr in clusters:
        ret = bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=cr, matrix=Matrix.Translation((cx, cy, cz)))
        for v in ret["verts"]:
            v.co.y = cy + (v.co.y - cy) * 0.72
            v.co += noise.noise_vector(v.co * 0.8) * 0.32
    c_mesh = bpy.data.meshes.new("BroadleafCanopyMesh")
    bm_c.to_mesh(c_mesh)
    bm_c.free()
    canopy_obj = bpy.data.objects.new("BroadleafCanopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(mats["canopy_bl"])

    export_glb([canopy_obj, trunk_obj], "broadleaf-tree.glb")


if __name__ == "__main__":
    build_hero_island(None)
    build_gateway(None)
    build_viaduct_bridge(None)
    build_cypress_tree(None)
    build_broadleaf_tree(None)
    print("All Chapter 01 Blender 5.3.1 assets built successfully.")

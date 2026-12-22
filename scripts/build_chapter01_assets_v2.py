"""
Blender 5.3.1 — Phase 3.1.1 Stylized Fantasy Asset Library for Chapter 01.
Produces cohesive, smooth-shaded, beveled stylized-fantasy architecture,
sculpted terrain, and organic foliage (zero noisy photoreal brick textures,
zero primitive spheres, zero flat strips):
  1. public/story/models/hero-floating-island.glb
  2. public/story/models/gateway-of-awakening.glb
  3. public/story/models/viaduct-bridge.glb
  4. public/story/models/cypress-tree.glb
  5. public/story/models/broadleaf-tree.glb
  6. public/story/models/stylized-shrub.glb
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


def make_mat(name, base_color, roughness=0.82, metallic=0.0, emission=None, emission_strength=0.0):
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


def create_palette():
    # Cohesive warm limestone, ochre sandstone, sage vegetation, verdigris copper, gold
    return {
        "limestone": make_mat("Sty_Limestone", (0.89, 0.84, 0.75), roughness=0.78),
        "limestone_warm": make_mat("Sty_LimestoneWarm", (0.83, 0.76, 0.64), roughness=0.82),
        "sandstone": make_mat("Sty_Sandstone", (0.76, 0.65, 0.50), roughness=0.84),
        "walkway": make_mat("Sty_Walkway", (0.80, 0.75, 0.66), roughness=0.80),
        "grass": make_mat("Sty_Grass", (0.43, 0.54, 0.34), roughness=0.88),
        "moss": make_mat("Sty_Moss", (0.34, 0.46, 0.28), roughness=0.90),
        "cliff": make_mat("Sty_Cliff", (0.56, 0.51, 0.46), roughness=0.90),
        "cliff_dark": make_mat("Sty_CliffDark", (0.44, 0.40, 0.37), roughness=0.92),
        "verdigris": make_mat("Sty_Verdigris", (0.32, 0.58, 0.51), roughness=0.44, metallic=0.35),
        "gold": make_mat("Sty_Gold", (0.88, 0.70, 0.30), roughness=0.25, metallic=0.88),
        "bronze": make_mat("Sty_Bronze", (0.24, 0.20, 0.17), roughness=0.42, metallic=0.72),
        "lantern": make_mat("Sty_Lantern", (1.0, 0.88, 0.60), roughness=0.2, emission=(1.0, 0.76, 0.36), emission_strength=2.6),
        "trunk": make_mat("Sty_Trunk", (0.38, 0.28, 0.21), roughness=0.90),
        "canopy_cy": make_mat("Sty_CypressLeaf", (0.28, 0.44, 0.30), roughness=0.84),
        "canopy_bl": make_mat("Sty_Broadleaf", (0.42, 0.56, 0.32), roughness=0.82),
        "water": make_mat("Sty_Water", (0.46, 0.76, 0.86), roughness=0.14, metallic=0.12),
    }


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


def add_box(bm, center, size, mat_index=0, bevel=0.04, rot=None):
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
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    return verts


def add_cyl(bm, center, r1, r2, h, segs=16, mat_index=0, rot=None, smooth=True):
    # bmesh.ops.create_cone builds along Z; rotate +90deg around X so height is Y-up
    m = Matrix.Translation(center)
    if rot is not None:
        m = m @ rot
    m = m @ Matrix.Rotation(-math.pi * 0.5, 4, "X")
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=m
    )
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = mat_index
            f.smooth = smooth
    return ret["verts"]


# ==============================================================================
# 1. HERO FLOATING ISLAND (Large 58m Sculpted Plateau, Courtyard & Waterfall Gorge)
# ==============================================================================
def build_hero_island():
    clear_scene()
    pal = create_palette()
    bm = bmesh.new()

    radius_base = 56.0
    depth = 38.0
    cols = 88
    rings_top = 18
    rings_side = 20
    total_rings = rings_top + rings_side
    rng = random.Random(2026)

    keel_x, keel_z = 5.5, -4.5

    def rim_radius(angle):
        cx, cz = math.cos(angle), math.sin(angle)
        lobes = 1.0 + 0.12 * math.sin(angle * 2.0 + 0.5) + 0.08 * math.cos(angle * 3.0 - 0.3)
        n = noise.noise(Vector((cx * 1.6, cz * 1.6, 1.1))) * 0.18
        return radius_base * lobes * (0.94 + n)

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

                # Smooth rolling flanking hills, flat central arrival courtyard & stone path
                path_mask = max(0.0, min(1.0, (abs(px) - 7.0) / 14.0))
                hills = (
                    noise.noise(Vector((px * 0.045, pz * 0.045, 2.2))) * 3.6
                    + math.sin(px * 0.07) * 1.4
                ) * path_mask
                rim_drop = (t ** 5.0) * 1.3
                py = 2.4 + hills * (0.2 + 0.8 * t) - rim_drop

                # Gentle arrival terrace slope from z = +34 up to z = +8
                if pz > 10.0 and abs(px) < 10.0:
                    slope = max(0.0, min(1.0, (pz - 10.0) / 26.0))
                    side_f = 1.0 - (abs(px) / 10.0) ** 2
                    py -= slope * side_f * 2.0

                # Carved waterfall channel & basin on right-front cliff (x=24..34, z=4..16)
                wf_dist = math.hypot(px - 27.0, pz - 10.0)
                if wf_dist < 8.5 and t > 0.35:
                    gorge = (1.0 - wf_dist / 8.5) * min(1.0, (t - 0.35) / 0.3)
                    py -= gorge * 2.4
            else:
                t = (r - rings_top) / rings_side
                cliff_profile = (
                    1.0 - t * 0.12
                    if t < 0.36
                    else ((max(0.0, 1.0 - (t - 0.36) / 0.64)) ** 0.62) * 0.956
                )
                ledge = math.sin(t * math.pi * 6.0 + noise.noise(Vector((angle * 1.8, t * 2.5, 0.0))) * 1.5) * 0.04
                crag = noise.noise(Vector((math.cos(angle) * 2.2, math.sin(angle) * 2.2, t * 3.8)))
                rad = max(0.4, rim_r * (cliff_profile + ledge * (1.0 - t * 0.5)) * (0.94 + crag * 0.14))
                shift = t ** 1.4
                px = math.cos(angle) * rad + keel_x * shift
                pz = math.sin(angle) * rad + keel_z * shift
                py = 1.15 - (t ** 1.12) * depth + crag * (1.0 + t * 1.8)

            row.append(bm.verts.new((px, py, pz)))
        grid.append(row)

    bottom_v = bm.verts.new((keel_x, -depth * 0.96, keel_z))

    # 0: grass, 1: walkway, 2: cliff, 3: cliff_dark, 4: moss
    for r in range(total_rings):
        for c in range(cols):
            cn = (c + 1) % cols
            v00, v01 = grid[r][c], grid[r][cn]
            v10, v11 = grid[r + 1][c], grid[r + 1][cn]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            if r < rings_top - 1:
                cx = (v00.co.x + v11.co.x) * 0.5
                cz = (v00.co.z + v11.co.z) * 0.5
                if abs(cx) < 6.2 and -14.0 < cz < 36.0:
                    f.material_index = 1  # stone path & courtyard
                elif r >= rings_top - 3:
                    f.material_index = 4  # mossy rim
                else:
                    f.material_index = 0  # grass
            else:
                f.material_index = 2 if r < rings_top + 10 else 3

    for c in range(cols):
        cn = (c + 1) % cols
        f = bm.faces.new((grid[total_rings][c], bottom_v, grid[total_rings][cn]))
        f.smooth = True
        f.material_index = 3

    mesh = bpy.data.meshes.new("StylizedIslandMesh")
    bm.to_mesh(mesh)
    bm.free()

    island_obj = bpy.data.objects.new("HeroFloatingIsland", mesh)
    bpy.context.collection.objects.link(island_obj)
    for m in (pal["grass"], pal["walkway"], pal["cliff"], pal["cliff_dark"], pal["moss"]):
        island_obj.data.materials.append(m)

    # Sculpted Stepped Cliff Buttresses & Natural Boulders (smooth shaded, cohesive stone)
    rock_bm = bmesh.new()
    for i in range(22):
        ang = rng.uniform(0, math.pi * 2)
        dist = rng.uniform(14.0, 48.0)
        bx = math.cos(ang) * dist
        bz = math.sin(ang) * dist
        if abs(bx) < 8.0 and -16.0 < bz < 36.0:
            continue
        by = 2.0 + rng.uniform(-0.4, 1.0)
        bs = rng.uniform(1.2, 3.0)
        ret = bmesh.ops.create_icosphere(rock_bm, subdivisions=2, radius=bs, matrix=Matrix.Translation((bx, by, bz)))
        for v in ret["verts"]:
            v.co.y *= 0.65
            v.co += noise.noise_vector(v.co * 0.35) * 0.42
            for f in v.link_faces:
                f.smooth = True
                f.material_index = 0
    rock_mesh = bpy.data.meshes.new("StylizedBouldersMesh")
    rock_bm.to_mesh(rock_mesh)
    rock_bm.free()
    rock_obj = bpy.data.objects.new("RimBoulders", rock_mesh)
    bpy.context.collection.objects.link(rock_obj)
    rock_obj.data.materials.append(pal["cliff"])

    export_glb([island_obj, rock_obj], "hero-floating-island.glb")


# ==============================================================================
# 2. MONUMENTAL STYLIZED GATEWAY + ARRIVAL COURTYARD + IVY + LANTERNS
# ==============================================================================
def build_gateway():
    clear_scene()
    pal = create_palette()
    bm = bmesh.new()
    # 0: limestone, 1: limestone_warm, 2: sandstone, 3: walkway,
    # 4: verdigris, 5: gold, 6: bronze, 7: lantern, 8: moss
    mats = [
        pal["limestone"],
        pal["limestone_warm"],
        pal["sandstone"],
        pal["walkway"],
        pal["verdigris"],
        pal["gold"],
        pal["bronze"],
        pal["lantern"],
        pal["moss"],
    ]
    rng = random.Random(4044)

    # A. Paved Arrival Courtyard & Sweeping Stone Stairs (z = +32 -> z = -6)
    add_box(bm, (0, -0.3, -1.0), (26.0, 0.6, 14.0), mat_index=3, bevel=0.06)
    # Courtyard stone border curbs
    for side in (-1, 1):
        add_box(bm, (side * 6.4, 0.25, 16.5), (1.1, 0.7, 26.0), mat_index=1, bevel=0.05)

    # Wide gentle stone stairs leading from courtyard (z=+28) up to gateway plaza (z=+5)
    num_steps = 14
    for s in range(num_steps):
        t = s / (num_steps - 1)
        sz = 5.4 + s * 1.55
        sy = -0.14 - s * 0.14
        sw = 11.4 + t * 2.6
        add_box(bm, (0, sy, sz), (sw, 0.30, 1.65), mat_index=3 if s % 2 == 0 else 0, bevel=0.04)

    # Forecourt Colonnade Pillars & Ornate Lanterns lining the approach
    for side in (-1, 1):
        for idx in range(4):
            pz = 8.0 + idx * 6.4
            py = -0.1 - idx * 0.55
            px = side * (6.6 + idx * 0.35)
            # Low stone plinth + balustrade wall segment
            add_box(bm, (px, py + 0.85, pz), (1.2, 1.7, 1.2), mat_index=1, bevel=0.05)
            # Alternating tall classical column (idx 1, 3) and ornate lantern (idx 0, 2)
            if idx in (1, 3):
                add_cyl(bm, (px, py + 4.1, pz), 0.42, 0.34, 4.8, segs=16, mat_index=0)
                add_box(bm, (px, py + 6.65, pz), (1.1, 0.35, 1.1), mat_index=1, bevel=0.04)
                add_box(bm, (px, py + 7.1, pz), (0.7, 0.55, 0.7), mat_index=4, bevel=0.03)
            else:
                add_cyl(bm, (px, py + 2.5, pz), 0.09, 0.07, 1.7, segs=10, mat_index=6)
                add_box(bm, (px, py + 3.5, pz), (0.42, 0.54, 0.42), mat_index=7, bevel=0.02)
                add_cyl(bm, (px, py + 3.92, pz), 0.36, 0.04, 0.36, segs=6, mat_index=6)

    # B. Monumental Carved Limestone Gatehouse Towers (x = ±5.8m)
    for side in (-1, 1):
        tx = side * 5.8
        # Tiered stone base
        add_box(bm, (tx, 1.2, 0), (4.8, 2.4, 5.4), mat_index=2, bevel=0.08)
        add_box(bm, (tx, 2.6, 0), (4.5, 0.45, 5.0), mat_index=0, bevel=0.05)
        # Main tower shaft
        add_box(bm, (tx, 8.2, 0), (4.0, 11.2, 4.5), mat_index=1, bevel=0.08)
        # Fluted vertical pilasters & gold trim bands
        for px_off in (-1.35, 1.35):
            add_box(bm, (tx + px_off, 8.0, 2.3), (0.68, 10.6, 0.42), mat_index=0, bevel=0.04)
            add_box(bm, (tx + px_off, 8.0, -2.3), (0.68, 10.6, 0.42), mat_index=0, bevel=0.04)
        add_box(bm, (tx, 10.8, 0), (4.22, 0.25, 4.72), mat_index=5, bevel=0.02)
        # Recessed arched niche on front face
        add_box(bm, (tx, 6.2, 2.15), (1.3, 3.2, 0.3), mat_index=2, bevel=0.04)

        # Upper cornice + octagonal belfry + verdigris copper dome + gold spire
        add_box(bm, (tx, 14.0, 0), (4.6, 0.72, 5.0), mat_index=0, bevel=0.06)
        add_box(bm, (tx, 15.8, 0), (3.1, 3.0, 3.3), mat_index=0, bevel=0.06)
        add_cyl(bm, (tx, 18.6, 0), 1.9, 0.15, 3.0, segs=16, mat_index=4)
        add_cyl(bm, (tx, 20.5, 0), 0.14, 0.03, 1.2, segs=10, mat_index=5)

        # Graceful Flanking Colonnade Wings (x = ±9.0m to ±14.2m)
        for c_i in range(3):
            cx = side * (9.2 + c_i * 2.4)
            add_box(bm, (cx, 0.5, 0.3), (1.3, 1.0, 2.1), mat_index=2, bevel=0.04)
            add_cyl(bm, (cx, 4.2, 0.3), 0.42, 0.34, 6.6, segs=16, mat_index=0)
            add_box(bm, (cx, 7.65, 0.3), (1.15, 0.45, 1.15), mat_index=1, bevel=0.03)
        add_box(bm, (side * 11.6, 8.4, 0.3), (6.6, 0.9, 2.0), mat_index=1, bevel=0.06)
        add_box(bm, (side * 11.6, 9.0, 0.3), (6.9, 0.36, 2.3), mat_index=0, bevel=0.04)

    # C. Deep Coffered Semicircular Archway (inner radius = 3.85m, plenty of clearance)
    arch_cy = 7.0
    r_in, r_out = 3.85, 5.35
    num_v = 17
    for i in range(num_v):
        a0 = (i / num_v) * math.pi
        a1 = ((i + 1) / num_v) * math.pi
        am = (a0 + a1) * 0.5
        is_key = i == num_v // 2
        r_mid = (r_in + r_out) * 0.5 + (0.16 if is_key else 0.0)
        vx = math.cos(am) * r_mid
        vy = arch_cy + math.sin(am) * r_mid
        vw = (r_out - r_in) + (0.34 if is_key else 0.0)
        vh = (math.pi * r_mid) / num_v * 0.93
        vd = 3.8 + (0.25 if is_key else 0.0)
        rot = Matrix.Rotation(am - math.pi * 0.5, 4, "Z")
        add_box(bm, (vx, vy, 0.0), (vh, vw, vd), mat_index=0 if (is_key or i % 2 == 0) else 1, bevel=0.05, rot=rot)

    # Upper Entablature, Carved Pediment & Verdigris Crown
    add_box(bm, (0, 13.0, 0), (8.2, 1.8, 3.8), mat_index=1, bevel=0.08)
    add_box(bm, (0, 14.2, 0), (8.8, 0.65, 4.3), mat_index=0, bevel=0.05)
    add_box(bm, (0, 15.8, 0), (6.2, 2.6, 3.1), mat_index=0, bevel=0.06)
    add_cyl(bm, (0, 17.8, 0), 3.3, 0.35, 1.6, segs=12, mat_index=4)
    for gz in (1.68, -1.68):
        add_cyl(bm, (0, 15.8, gz), 0.92, 0.92, 0.2, segs=24, mat_index=5, rot=Matrix.Rotation(math.pi * 0.5, 4, "X"))

    # D. Organic Sculpted Ivy Clusters draping along tower cornices & colonnade wings (clear of center arch)
    for i in range(14):
        side = -1 if i % 2 == 0 else 1
        vx = side * rng.uniform(4.2, 13.6)
        vy_top = rng.uniform(10.2, 13.4) if abs(vx) < 7.8 else 8.9
        vz = rng.choice([-2.1, 2.1])
        v_len = rng.uniform(1.2, 2.6)
        steps = 8
        for s in range(steps):
            st = s / (steps - 1)
            px = vx + math.sin(st * 2.5 + i) * 0.14
            py = vy_top - st * v_len
            pz = vz + math.cos(st * 2.0 + i) * 0.08
            rad = 0.22 * (1.0 - st * 0.4)
            ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rad, matrix=Matrix.Translation((px, py, pz)))
            for v in ret["verts"]:
                for f in v.link_faces:
                    f.smooth = True
                    f.material_index = 8

    mesh = bpy.data.meshes.new("GatewayV2Mesh")
    bm.to_mesh(mesh)
    bm.free()

    gw_obj = bpy.data.objects.new("GatewayOfAwakening", mesh)
    bpy.context.collection.objects.link(gw_obj)
    for m in mats:
        gw_obj.data.materials.append(m)

    export_glb([gw_obj], "gateway-of-awakening.glb")


# ==============================================================================
# 3. ARCHED STONE VIADUCT BRIDGE
# ==============================================================================
def build_viaduct_bridge():
    clear_scene()
    pal = create_palette()
    bm = bmesh.new()
    mats = [pal["limestone"], pal["limestone_warm"], pal["walkway"], pal["gold"]]

    length = 34.0
    width = 5.2
    add_box(bm, (0, 0.0, 0), (width, 0.85, length), mat_index=2, bevel=0.06)
    for side in (-1, 1):
        add_box(bm, (side * (width * 0.5 - 0.28), 0.82, 0), (0.48, 0.85, length), mat_index=1, bevel=0.04)
        for p in range(-3, 4):
            add_box(bm, (side * (width * 0.5 - 0.28), 1.08, p * 5.0), (0.68, 1.38, 0.68), mat_index=0, bevel=0.04)

    for p in range(-2, 3):
        pz = p * 7.5
        add_box(bm, (0, -4.8, pz), (width * 0.86, 9.0, 1.8), mat_index=1, bevel=0.08)
        add_box(bm, (0, -0.55, pz), (width * 0.96, 0.45, 2.2), mat_index=0, bevel=0.04)

    for span in range(-2, 2):
        z_mid = (span + 0.5) * 7.5
        for seg in range(11):
            a = (seg / 10.0) * math.pi
            az = z_mid + math.cos(a) * 2.85
            ay = -3.3 + math.sin(a) * 2.7
            rot = Matrix.Rotation(a - math.pi * 0.5, 4, "X")
            add_box(bm, (0, ay, az), (width * 0.82, 0.72, 1.05), mat_index=0 if seg % 2 == 0 else 1, bevel=0.04, rot=rot)

    mesh = bpy.data.meshes.new("ViaductBridgeV2Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("ViaductBridge", mesh)
    bpy.context.collection.objects.link(obj)
    for m in mats:
        obj.data.materials.append(m)
    export_glb([obj], "viaduct-bridge.glb")


# ==============================================================================
# 4. STYLIZED LEAF-CLUSTER TREES & ORGANIC SHRUBS
# ==============================================================================
def build_cypress_tree():
    clear_scene()
    pal = create_palette()

    bm_t = bmesh.new()
    add_cyl(bm_t, (0, 2.2, 0), 0.32, 0.12, 4.4, segs=10, mat_index=0)
    t_mesh = bpy.data.meshes.new("CypressTrunkMesh")
    bm_t.to_mesh(t_mesh)
    bm_t.free()
    trunk_obj = bpy.data.objects.new("CypressTrunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(pal["trunk"])

    bm_c = bmesh.new()
    rng = random.Random(71)
    # Overlapping organic leaf-clusters forming a graceful tapered cypress
    for tier in range(7):
        t = tier / 6.0
        y = 2.2 + t * 6.4
        r = 1.45 * (1.0 - t * 0.72)
        count = 4 if tier < 5 else 2
        for k in range(count):
            ang = (k / count) * math.pi * 2.0 + tier * 0.8
            ox = math.cos(ang) * r * 0.32
            oz = math.sin(ang) * r * 0.32
            ret = bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=r * 0.75, matrix=Matrix.Translation((ox, y, oz)))
            for v in ret["verts"]:
                v.co.y = y + (v.co.y - y) * 1.45
                v.co += noise.noise_vector(v.co * 0.9) * 0.14
                for f in v.link_faces:
                    f.smooth = True
    c_mesh = bpy.data.meshes.new("CypressCanopyMesh")
    bm_c.to_mesh(c_mesh)
    bm_c.free()
    canopy_obj = bpy.data.objects.new("CypressCanopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(pal["canopy_cy"])

    export_glb([canopy_obj, trunk_obj], "cypress-tree.glb")


def build_broadleaf_tree():
    clear_scene()
    pal = create_palette()

    bm_t = bmesh.new()
    add_cyl(bm_t, (0, 1.9, 0), 0.42, 0.22, 3.8, segs=12, mat_index=0)
    for i in range(4):
        ang = i * (math.pi * 0.5) + 0.3
        mat = (
            Matrix.Translation((math.cos(ang) * 0.72, 3.6, math.sin(ang) * 0.72))
            @ Matrix.Rotation(0.58, 4, Vector((-math.sin(ang), 0, math.cos(ang))))
            @ Matrix.Rotation(-math.pi * 0.5, 4, "X")
        )
        bmesh.ops.create_cone(bm_t, cap_ends=True, segments=8, radius1=0.20, radius2=0.09, depth=2.1, matrix=mat)
    for f in bm_t.faces:
        f.smooth = True
    t_mesh = bpy.data.meshes.new("BroadleafTrunkMesh")
    bm_t.to_mesh(t_mesh)
    bm_t.free()
    trunk_obj = bpy.data.objects.new("BroadleafTrunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(pal["trunk"])

    bm_c = bmesh.new()
    clusters = [
        (0.0, 5.1, 0.0, 2.05),
        (-1.6, 4.4, 0.9, 1.55),
        (1.5, 4.5, 0.8, 1.60),
        (0.2, 4.3, -1.5, 1.50),
        (-0.9, 5.5, -0.8, 1.35),
        (0.9, 5.6, 0.4, 1.40),
    ]
    for cx, cy, cz, cr in clusters:
        ret = bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=cr, matrix=Matrix.Translation((cx, cy, cz)))
        for v in ret["verts"]:
            v.co.y = cy + (v.co.y - cy) * 0.72
            v.co += noise.noise_vector(v.co * 0.75) * 0.28
            for f in v.link_faces:
                f.smooth = True
    c_mesh = bpy.data.meshes.new("BroadleafCanopyMesh")
    bm_c.to_mesh(c_mesh)
    bm_c.free()
    canopy_obj = bpy.data.objects.new("BroadleafCanopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(pal["canopy_bl"])

    export_glb([canopy_obj, trunk_obj], "broadleaf-tree.glb")


def build_stylized_shrub():
    clear_scene()
    pal = create_palette()
    bm = bmesh.new()
    blobs = [(0, 0.45, 0, 0.68), (-0.42, 0.32, 0.25, 0.48), (0.45, 0.35, -0.2, 0.50), (0.1, 0.30, 0.45, 0.44)]
    for x, y, z, r in blobs:
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation((x, y, z)))
        for v in ret["verts"]:
            v.co.y *= 0.8
            v.co += noise.noise_vector(v.co * 1.4) * 0.12
            for f in v.link_faces:
                f.smooth = True
    mesh = bpy.data.meshes.new("StylizedShrubMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("StylizedShrub", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(pal["moss"])
    export_glb([obj], "stylized-shrub.glb")


if __name__ == "__main__":
    build_hero_island()
    build_gateway()
    build_viaduct_bridge()
    build_cypress_tree()
    build_broadleaf_tree()
    build_stylized_shrub()
    print("Phase 3.1.1 Stylized Fantasy Asset Library built successfully.")

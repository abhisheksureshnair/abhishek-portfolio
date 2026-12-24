"""
Blender 5.3.1 — Phase 3.7: Chapter 01 Floating Island Terrain Reconstruction
Creates:
  1. public/story/models/hero-floating-island-v2.glb (~18k-24k tris, metric UVs, COLOR_0 strata/moss, CC0 PBR)
  2. scratch/hero-island-v2-renders/{01_aerial,02_front,03_side_cliff,04_underside,05_courtyard_viaduct}.png
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, noise

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_GLB = os.path.join(ROOT_DIR, "public", "story", "models", "hero-floating-island-v2.glb")
TEX_ROOT = os.path.join(ROOT_DIR, "public", "story", "textures")
RENDER_DIR = os.path.join(ROOT_DIR, "scratch", "hero-island-v2-renders")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_image(path, colorspace="sRGB"):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_terrain_pbr_mat(name, tex_folder, tint_rgb, tex_strength=0.48, roughness_base=0.88, normal_strength=0.65):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"

    folder = os.path.join(TEX_ROOT, tex_folder)
    diff_path = os.path.join(folder, "diffuse.jpg")
    nor_path = os.path.join(folder, "nor_gl.jpg")
    rough_path = os.path.join(folder, "rough.jpg")

    if os.path.exists(diff_path):
        tex_diff = nt.nodes.new("ShaderNodeTexImage")
        tex_diff.image = load_image(diff_path, "sRGB")
        mix_tex = nt.nodes.new("ShaderNodeMix")
        mix_tex.data_type = "RGBA"
        mix_tex.blend_type = "MULTIPLY"
        mix_tex.inputs["Factor"].default_value = tex_strength
        mix_tex.inputs[6].default_value = (*tint_rgb, 1.0)
        nt.links.new(tex_diff.outputs["Color"], mix_tex.inputs[7])

        mix_ao = nt.nodes.new("ShaderNodeMix")
        mix_ao.data_type = "RGBA"
        mix_ao.blend_type = "MULTIPLY"
        mix_ao.inputs["Factor"].default_value = 1.0
        nt.links.new(mix_tex.outputs[2], mix_ao.inputs[6])
        nt.links.new(vcol.outputs["Color"], mix_ao.inputs[7])
        nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*tint_rgb, 1.0)

    if os.path.exists(rough_path):
        tex_rough = nt.nodes.new("ShaderNodeTexImage")
        tex_rough.image = load_image(rough_path, "Non-Color")
        map_r = nt.nodes.new("ShaderNodeMapRange")
        map_r.inputs["To Min"].default_value = max(0.55, roughness_base - 0.14)
        map_r.inputs["To Max"].default_value = min(0.98, roughness_base + 0.08)
        nt.links.new(tex_rough.outputs["Color"], map_r.inputs["Value"])
        nt.links.new(map_r.outputs["Result"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = roughness_base

    if os.path.exists(nor_path):
        tex_nor = nt.nodes.new("ShaderNodeTexImage")
        tex_nor.image = load_image(nor_path, "Non-Color")
        nor_map = nt.nodes.new("ShaderNodeNormalMap")
        nor_map.inputs["Strength"].default_value = normal_strength
        nt.links.new(tex_nor.outputs["Color"], nor_map.inputs["Color"])
        nt.links.new(nor_map.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def apply_metric_triplanar_uv(bm, metres_per_tile=4.0):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            p = loop.vert.co
            if ay >= ax and ay >= az:
                u, v = p.x, (-p.z if n.y >= 0 else p.z)
            elif ax >= az:
                u, v = (-p.z if n.x >= 0 else p.z), p.y
            else:
                u, v = (p.x if n.z >= 0 else -p.x), p.y
            loop[uv_layer].uv = (u / metres_per_tile, v / metres_per_tile)


def add_rock_spire(bm, center, radius, height, segs=10, rings=6, mat_index=2, seed=1):
    """Build a craggy tapered rock spire / underside stalactite or cliff outcrop."""
    cx, cy, cz = center
    rng = random.Random(seed)
    grid = []
    for r in range(rings + 1):
        t = r / rings
        # Taper from full radius at top (t=0) to sharp craggy tip at bottom (t=1)
        rad_base = radius * ((1.0 - t) ** 0.72)
        ring = []
        for c in range(segs):
            a = (c / segs) * math.pi * 2.0 + rng.uniform(-0.08, 0.08)
            n = noise.noise(Vector((math.cos(a) * 1.8 + seed, math.sin(a) * 1.8, t * 3.2)))
            rad = max(0.25, rad_base * (0.82 + n * 0.36))
            px = cx + math.cos(a) * rad
            pz = cz + math.sin(a) * rad
            py = cy - t * height + n * 0.45
            ring.append(bm.verts.new((px, py, pz)))
        grid.append(ring)

    tip_v = bm.verts.new((cx + rng.uniform(-0.4, 0.4), cy - height - 0.6, cz + rng.uniform(-0.4, 0.4)))
    for r in range(rings):
        for c in range(segs):
            cn = (c + 1) % segs
            f = bm.faces.new((grid[r][c], grid[r + 1][c], grid[r + 1][cn], grid[r][cn]))
            f.material_index = mat_index
            f.smooth = False
    for c in range(segs):
        cn = (c + 1) % segs
        f = bm.faces.new((grid[rings][c], tip_v, grid[rings][cn]))
        f.material_index = mat_index
        f.smooth = False


def point_to_segment_dist(px, pz, ax, az, bx, bz):
    vx, vz = bx - ax, bz - az
    wx, wz = px - ax, pz - az
    len_sq = vx * vx + vz * vz
    t = max(0.0, min(1.0, (wx * vx + wz * vz) / len_sq)) if len_sq > 0 else 0.0
    dx = px - (ax + t * vx)
    dz = pz - (az + t * vz)
    return math.hypot(dx, dz)


def build_hero_island_v2():
    clear_scene()

    # Materials: 0: Grass, 1: Moss, 2: Cliff (unified warm slate-sandstone cliff, zero dark bands)
    mat_grass = make_terrain_pbr_mat("Sty_Grass", "grass", (0.58, 0.70, 0.44), tex_strength=0.32, roughness_base=0.88, normal_strength=0.45)
    mat_moss = make_terrain_pbr_mat("Sty_Moss", "grass", (0.48, 0.61, 0.37), tex_strength=0.35, roughness_base=0.90, normal_strength=0.48)
    mat_cliff = make_terrain_pbr_mat("Sty_Cliff", "cliff", (0.72, 0.66, 0.58), tex_strength=0.38, roughness_base=0.88, normal_strength=0.65)

    mats = [mat_grass, mat_moss, mat_cliff]

    bm = bmesh.new()
    radius_base = 56.0
    depth = 42.0
    cols = 104
    rings_top = 18
    rings_side = 26
    total_rings = rings_top + rings_side
    keel_x, keel_z = 5.5, -4.5

    def rim_radius(angle):
        cx, cz = math.cos(angle), math.sin(angle)
        lobes = (
            1.0
            + 0.13 * math.sin(angle * 2.0 + 0.5)
            + 0.09 * math.cos(angle * 3.0 - 0.3)
            + 0.05 * math.sin(angle * 5.0 + 1.1)
        )
        n = noise.noise(Vector((cx * 1.8, cz * 1.8, 1.3))) * 0.22
        return radius_base * lobes * (0.92 + n)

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

                # Protect courtyard, gateway, north causeway, and viaduct corridor from intersection!
                in_courtyard = (abs(px) < 11.8 and -24.5 < pz < 34.0)
                viaduct_d = point_to_segment_dist(px, pz, -4.5, -21.0, -15.5, -42.0)
                in_viaduct = viaduct_d < 6.8
                dist_courtyard = max(0.0, max(abs(px) - 11.8, max(-24.5 - pz, pz - 34.0)))
                dist_protected = min(dist_courtyard, max(0.0, viaduct_d - 6.8))
                corridor_mask = min(1.0, dist_protected / 9.0)

                # Stepped natural terraces & rolling hills outside the protected corridor
                n1 = noise.noise(Vector((px * 0.042, pz * 0.042, 2.4)))
                n2 = noise.noise(Vector((px * 0.095, pz * 0.095, 5.1))) * 0.45
                terrace_raw = (n1 * 3.8 + n2 * 1.6)
                terrace = terrace_raw * 0.72 + round(terrace_raw * 0.7) / 0.7 * 0.28
                rim_drop = (t ** 5.5) * 1.35

                # Courtyard & viaduct sub-floor stays strictly <= 1.95 (below y=2.35 paving & y=2.2 viaduct)
                if in_courtyard or in_viaduct:
                    py = 1.92 - rim_drop * 0.35
                else:
                    py = 2.25 + terrace * corridor_mask * (0.25 + 0.75 * t) - rim_drop

                # Keep waterfall channels carved cleanly at (27.5, 11.0) and (29.5, 1.8)
                for wfx, wfz in ((27.5, 11.0), (29.5, 1.8)):
                    wf_dist = math.hypot(px - wfx, pz - wfz)
                    if wf_dist < 8.0 and t > 0.35:
                        gorge = (1.0 - wf_dist / 8.0) * min(1.0, (t - 0.35) / 0.28)
                        py -= gorge * 2.6
            else:
                t = (r - rings_top) / rings_side
                # Dramatic stratified overhang & tapered craggy underside
                if t < 0.28:
                    cliff_profile = 1.0 - t * 0.10
                elif t < 0.48:
                    # Slight undercut / shelf ledge
                    cliff_profile = 0.972 - (t - 0.28) * 0.42
                else:
                    cliff_profile = 0.888 * (max(0.0, 1.0 - (t - 0.48) / 0.52) ** 0.68)

                # Horizontal geological strata ledges
                strata = math.sin(t * math.pi * 10.0 + noise.noise(Vector((angle * 1.5, t * 2.0, 0.0))) * 1.6) * 0.045
                crag = noise.noise(Vector((math.cos(angle) * 2.8, math.sin(angle) * 2.8, t * 4.5)))
                fissure = abs(noise.noise(Vector((math.cos(angle) * 5.2, math.sin(angle) * 5.2, t * 2.0))))
                rad = max(0.35, rim_r * (cliff_profile + strata * (1.0 - t * 0.4)) * (0.90 + crag * 0.18 - fissure * 0.08))

                shift = t ** 1.35
                px = math.cos(angle) * rad + keel_x * shift
                pz = math.sin(angle) * rad + keel_z * shift
                py = 1.05 - (t ** 1.15) * depth + crag * (1.1 + t * 2.0)

            row.append(bm.verts.new((px, py, pz)))
        grid.append(row)

    bottom_v = bm.verts.new((keel_x, -depth * 0.98, keel_z))

    for r in range(total_rings):
        for c in range(cols):
            cn = (c + 1) % cols
            v00, v01 = grid[r][c], grid[r][cn]
            v10, v11 = grid[r + 1][c], grid[r + 1][cn]
            f = bm.faces.new((v00, v10, v11, v01))
            if r < rings_top - 1:
                f.smooth = True
                # Organic noise-jittered grass-to-moss rim transition (no rigid ring)
                ang = (c / cols) * math.pi * 2.0
                moss_jitter = noise.noise(Vector((math.cos(ang) * 2.5, math.sin(ang) * 2.5, 0.5))) * 1.5
                f.material_index = 1 if (r + moss_jitter) >= rings_top - 3.2 else 0
            elif r == rings_top - 1:
                f.smooth = True
                f.material_index = 1
            else:
                f.smooth = False
                f.material_index = 2

    for c in range(cols):
        cn = (c + 1) % cols
        f = bm.faces.new((grid[total_rings][c], bottom_v, grid[total_rings][cn]))
        f.smooth = False
        f.material_index = 2

    # Secondary hanging rock spires beneath the island for dramatic jagged underside
    spires = [
        ((-18.0, -8.5, 10.0), 7.5, 21.0, 2),
        ((22.0, -9.0, -14.0), 8.2, 23.0, 2),
        ((-12.0, -11.0, -24.0), 6.8, 19.0, 2),
        ((14.0, -10.5, 22.0), 6.5, 18.0, 2),
    ]
    for idx, (pos, rad, h, m_idx) in enumerate(spires):
        add_rock_spire(bm, pos, rad, h, segs=9, rings=5, mat_index=m_idx, seed=700 + idx)

    # Craggy rim rock formations outside the courtyard/causeway/viaduct (zero intersection!)
    rng = random.Random(3701)
    for i in range(18):
        ang = (i / 18.0) * math.pi * 2.0 + rng.uniform(-0.1, 0.1)
        dist = rng.uniform(22.0, 48.0)
        bx = math.cos(ang) * dist
        bz = math.sin(ang) * dist
        if abs(bx) < 14.0 and -26.0 < bz < 36.0:
            continue
        if point_to_segment_dist(bx, bz, -4.5, -21.0, -15.5, -42.0) < 9.5:
            continue
        if math.hypot(bx - 27.5, bz - 11.0) < 9.5 or math.hypot(bx - 29.5, bz - 1.8) < 8.5:
            continue
        by = 1.65 + rng.uniform(0.0, 0.45)
        bs = rng.uniform(1.6, 3.4)
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=bs, matrix=Matrix.Translation((bx, by, bz)))
        for v in ret["verts"]:
            v.co.y *= 0.68
            v.co += noise.noise_vector(v.co * 0.42) * 0.55
            for f in v.link_faces:
                f.smooth = False
                f.material_index = 2

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_metric_triplanar_uv(bm, metres_per_tile=4.0)

    # Smooth geological COLOR_0 gradient (warm sandstone upper cliffs -> weathered slate underside, zero black bands)
    col_layer = bm.loops.layers.color.verify()
    for f in bm.faces:
        for loop in f.loops:
            p = loop.vert.co
            if f.material_index in (0, 1):
                rim_f = min(1.0, math.hypot(p.x, p.z) / 52.0)
                v = 1.0 - 0.07 * (rim_f ** 2)
                loop[col_layer] = (v, v, v * 0.96, 1.0)
            else:
                depth_f = min(1.0, max(0.0, (1.5 - p.y) / 42.0))
                # Warm sandstone ochre near upper cliff (-4 < y < 2), transitioning smoothly to cool slate below
                warm = max(0.0, min(1.0, (p.y + 8.0) / 10.0))
                strata = 0.96 + 0.04 * math.sin(p.y * 0.65 + p.x * 0.08)
                base_v = (0.98 - depth_f * 0.16) * strata
                r = min(1.0, base_v * (0.96 + 0.10 * warm))
                g = min(1.0, base_v * (0.95 + 0.04 * warm))
                b = min(1.0, base_v * (0.96 - 0.04 * warm))
                loop[col_layer] = (r, g, b, 1.0)

    mesh = bpy.data.meshes.new("HeroFloatingIslandV2Mesh")
    bm.to_mesh(mesh)
    bm.free()

    tri_count = sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
    print(f"HeroIslandV2 raw polygon count: {len(mesh.polygons)}, est tris: {tri_count}")

    obj = bpy.data.objects.new("HeroFloatingIslandV2", mesh)
    bpy.context.collection.objects.link(obj)
    for m in mats:
        obj.data.materials.append(m)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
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
    print(f"Exported raw GLB: {OUT_GLB}")

    # ==========================================================================
    # 5 BLENDER PREVIEW RENDERS
    # ==========================================================================
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.exposure = 0.12

    world = bpy.data.worlds.new("GoldenHour")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.45, 0.60, 0.78, 1.0)
        bg.inputs["Strength"].default_value = 0.65

    sun_data = bpy.data.lights.new("GoldenSun", type="SUN")
    sun_data.energy = 4.2
    sun_data.color = (1.0, 0.84, 0.62)
    sun_obj = bpy.data.objects.new("GoldenSun", sun_data)
    sun_obj.rotation_euler = (math.radians(52), math.radians(12), math.radians(-42))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new("SkyFill", type="SUN")
    fill_data.energy = 0.75
    fill_data.color = (0.58, 0.76, 0.98)
    fill_obj = bpy.data.objects.new("SkyFill", fill_data)
    fill_obj.rotation_euler = (math.radians(125), 0.0, math.radians(138))
    bpy.context.collection.objects.link(fill_obj)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 28.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def render_view(filename, loc, target):
        cam_obj.location = Vector(loc)
        direction = Vector(target) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(RENDER_DIR, filename)
        bpy.ops.render.render(write_still=True)

    obj.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.view_layer.update()

    render_view("01_aerial.png", (-68.0, -78.0, 52.0), (0.0, 0.0, -6.0))
    render_view("02_front.png", (0.0, -108.0, 12.0), (0.0, 0.0, -10.0))
    render_view("03_side_cliff.png", (105.0, -12.0, 8.0), (0.0, 0.0, -12.0))
    render_view("04_underside.png", (-58.0, -72.0, -34.0), (4.0, 0.0, -16.0))
    render_view("05_courtyard_viaduct.png", (0.0, -45.0, 16.0), (-2.0, 12.0, 2.0))


if __name__ == "__main__":
    build_hero_island_v2()

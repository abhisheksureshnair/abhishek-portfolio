"""Build Chapter 04's modular library archipelago and Meshopt-compressed GLB."""

import math
import os
import subprocess
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector


ROOT = Path(__file__).resolve().parents[2]
ACTIVE_COLLECTION = None


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.context.scene.collection
    global ACTIVE_COLLECTION
    ACTIVE_COLLECTION = bpy.data.collections.new("KnowledgeIsles")
    root.children.link(ACTIVE_COLLECTION)


def make_material(name, color, roughness=0.8, metallic=0.0, emission=None, emission_strength=0.0):
    material = bpy.data.materials.new(name=name)
    material.diffuse_color = (*color, 1.0)
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1.0)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    if emission:
        shader.inputs["Emission Color"].default_value = (*emission, 1.0)
        shader.inputs["Emission Strength"].default_value = emission_strength
    return material


class Module:
    def __init__(self, name, materials):
        self.name = name
        self.collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.collection)
        self.bmeshes = {material: bmesh.new() for material in materials}

    def box(self, material, center, size, angle=0.0, bevel=0.0):
        sx, sy, sz = size
        transform = (
            Matrix.Translation(center)
            @ Matrix.Rotation(angle, 4, "Z")
            @ Matrix.Diagonal((sx, sy, sz, 1.0))
        )
        result = bmesh.ops.create_cube(self.bmeshes[material], size=1.0, matrix=transform)
        if bevel > 0:
            edges = [edge for edge in self.bmeshes[material].edges if edge.verts[0] in result["verts"] and edge.verts[1] in result["verts"]]
            bmesh.ops.bevel(
                self.bmeshes[material],
                geom=edges,
                offset=bevel,
                segments=1,
                affect="EDGES",
                clamp_overlap=True,
            )

    def beam(self, material, start, end, width, depth):
        start_v = Vector(start)
        end_v = Vector(end)
        direction = end_v - start_v
        rotation = direction.to_track_quat("Z", "Y").to_matrix().to_4x4()
        transform = (
            Matrix.Translation((start_v + end_v) * 0.5)
            @ rotation
            @ Matrix.Diagonal((width, depth, direction.length, 1.0))
        )
        bmesh.ops.create_cube(self.bmeshes[material], size=1.0, matrix=transform)

    def cylinder(self, material, center, radius, depth, segments=12, radius_top=None):
        radius_top = radius if radius_top is None else radius_top
        bmesh.ops.create_cone(
            self.bmeshes[material],
            cap_ends=True,
            segments=segments,
            radius1=radius,
            radius2=radius_top,
            depth=depth,
            matrix=Matrix.Translation(center),
        )

    def ico(self, material, center, scale, subdivisions=1):
        bm = self.bmeshes[material]
        result = bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)
        origin = Vector(center)
        sx, sy, sz = scale
        for vertex in result["verts"]:
            vertex.co = Vector((vertex.co.x * sx, vertex.co.y * sy, vertex.co.z * sz)) + origin

    def torus(self, material, center, radius, thickness, rotation=None, segments=32):
        transform = Matrix.Translation(center)
        if rotation is not None:
            transform = transform @ rotation
        bm = self.bmeshes[material]
        ring_segments = 8
        rings = []
        for major in range(segments):
            major_angle = math.tau * major / segments
            ring = []
            for minor in range(ring_segments):
                minor_angle = math.tau * minor / ring_segments
                point = Vector(
                    (
                        (radius + thickness * math.cos(minor_angle)) * math.cos(major_angle),
                        (radius + thickness * math.cos(minor_angle)) * math.sin(major_angle),
                        thickness * math.sin(minor_angle),
                        1.0,
                    )
                )
                ring.append(bm.verts.new((transform @ point).to_3d()))
            rings.append(ring)
        for major in range(segments):
            next_major = (major + 1) % segments
            for minor in range(ring_segments):
                next_minor = (minor + 1) % ring_segments
                bm.faces.new(
                    (
                        rings[major][minor],
                        rings[next_major][minor],
                        rings[next_major][next_minor],
                        rings[major][next_minor],
                    )
                )

    def floating_island(self, material, meadow, center, rx, ry, depth, seed, subdivisions=3):
        bm = self.bmeshes[material]
        meadow_bm = self.bmeshes[meadow]
        sphere = bmesh.new()
        bmesh.ops.create_icosphere(sphere, subdivisions=subdivisions, radius=1.0)
        for vertex in sphere.verts:
            point = vertex.co.copy()
            if point.z > 0.08:
                point.z = 0.08 + (point.z - 0.08) * 0.16
                point.z += math.sin(point.x * 9.0 + seed) * 0.025
            else:
                noise = math.sin(point.x * 5.2 + seed) * math.cos(point.y * 6.4 - seed)
                strata = math.sin(point.z * 17.0 + noise * 2.0) * 0.055
                swell = 1.0 + noise * 0.13 + strata
                point.x *= swell
                point.y *= swell
                point.z *= 1.0 + noise * 0.12
            vertex.co = Vector((center[0] + point.x * rx, center[1] + point.y * ry, center[2] + point.z * depth))

        top_faces = []
        cliff_faces = []
        for face in sphere.faces:
            if face.normal.z > 0.54 and face.calc_center_median().z > center[2] - 0.25:
                top_faces.append(face)
            else:
                cliff_faces.append(face)

        def copy_faces(source_faces, destination):
            mapping = {}
            for face in source_faces:
                for vertex in face.verts:
                    if vertex not in mapping:
                        mapping[vertex] = destination.verts.new(vertex.co)
            for face in source_faces:
                try:
                    destination.faces.new([mapping[vertex] for vertex in face.verts])
                except ValueError:
                    pass

        copy_faces(cliff_faces, bm)
        copy_faces(top_faces, meadow_bm)
        sphere.free()

    def arch_window(self, glass, trim, x, y, base_z, radius=0.95, spring=1.55, depth=0.18):
        outline = [(-radius, 0.0), (radius, 0.0), (radius, spring)]
        outline.extend(
            (radius * math.cos(math.pi * index / 12), spring + radius * math.sin(math.pi * index / 12))
            for index in range(1, 13)
        )
        bm = self.bmeshes[glass]
        front = [bm.verts.new((x + px, y, base_z + pz)) for px, pz in outline]
        try:
            bm.faces.new(front)
        except ValueError:
            pass

        self.box(trim, (x - radius - 0.12, y, base_z + spring * 0.5), (0.24, depth, spring), bevel=0.035)
        self.box(trim, (x + radius + 0.12, y, base_z + spring * 0.5), (0.24, depth, spring), bevel=0.035)
        points = [
            (x + radius * math.cos(math.pi * index / 8), y, base_z + spring + radius * math.sin(math.pi * index / 8))
            for index in range(9)
        ]
        for start, end in zip(points, points[1:]):
            self.beam(trim, start, end, 0.26, depth)

    def finish(self):
        for material, bm in self.bmeshes.items():
            if not bm.faces:
                bm.free()
                continue
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            mesh = bpy.data.meshes.new(f"{self.name}_{material.name}")
            bm.to_mesh(mesh)
            bm.free()
            mesh.materials.append(material)
            mesh.update()
            obj = bpy.data.objects.new(f"{self.name}_{material.name}", mesh)
            self.collection.objects.link(obj)
            obj.matrix_world = Matrix.Identity(4)
            for polygon in mesh.polygons:
                polygon.use_smooth = material.name.endswith(("Glass", "Foliage"))


def build_archipelago(materials):
    stone = materials["stone"]
    trim = materials["trim"]
    cliff = materials["cliff"]
    meadow = materials["meadow"]
    copper = materials["copper"]
    glass = materials["glass"]
    gold = materials["gold"]
    glow = materials["glow"]
    bark = materials["bark"]
    foliage = materials["foliage"]

    main = Module("Module_GrandLibrary_Terrace", [stone, trim, cliff, meadow, copper, glass, gold, glow, bark, foliage])
    main.floating_island(cliff, meadow, (0.0, 0.0, 0.0), 22.0, 20.0, 9.0, 4073, 4)
    main.floating_island(cliff, meadow, (0.0, -7.0, -4.5), 13.5, 11.0, 6.2, 4079, 3)
    main.box(stone, (0.0, 0.0, 3.45), (29.0, 23.0, 1.15), bevel=0.26)
    main.box(trim, (0.0, 0.0, 4.12), (26.4, 20.4, 0.48), bevel=0.16)
    main.box(stone, (0.0, 0.0, 4.52), (23.0, 17.0, 0.38), bevel=0.12)

    # Broad reading halls, side galleries, and a quiet central observatory drum.
    main.box(stone, (0.0, -0.3, 7.1), (18.2, 10.8, 5.2), bevel=0.1)
    main.box(stone, (-9.0, 0.0, 6.65), (5.0, 11.2, 4.3), bevel=0.08)
    main.box(stone, (9.0, 0.0, 6.65), (5.0, 11.2, 4.3), bevel=0.08)
    main.box(trim, (0.0, -0.3, 9.82), (19.8, 12.0, 0.7), bevel=0.12)
    main.box(trim, (0.0, 0.0, 4.98), (21.5, 13.8, 0.28), bevel=0.06)

    # Open, non-uniform colonnades around the library's garden-facing hall.
    for x in (-9.8, -7.1, -4.4, -1.7, 1.7, 4.4, 7.1, 9.8):
        main.cylinder(stone, (x, 6.45, 7.0), 0.31, 4.5, 12, 0.26)
        main.cylinder(trim, (x, 6.45, 9.32), 0.42, 0.23, 12)
    main.box(trim, (0.0, 6.45, 9.62), (21.0, 1.05, 0.62), bevel=0.08)
    for x in (-6.5, 0.0, 6.5):
        main.arch_window(glow, trim, x, 5.19, 5.55, radius=1.05, spring=1.65, depth=0.28)

    # Central glass-and-copper observatory dome with a restrained armillary crown.
    dome = bmesh.new()
    bmesh.ops.create_uvsphere(dome, u_segments=32, v_segments=16, radius=7.05)
    underside = [vertex for vertex in dome.verts if vertex.co.z < -0.035]
    bmesh.ops.delete(dome, geom=underside, context="VERTS")
    for vertex in dome.verts:
        vertex.co = Vector((vertex.co.x, vertex.co.y, 11.5 + vertex.co.z * 1.08))
    dome_vertices = {}
    for face in dome.faces:
        face_vertices = []
        for vertex in face.verts:
            if vertex not in dome_vertices:
                dome_vertices[vertex] = main.bmeshes[glass].verts.new(vertex.co)
            face_vertices.append(dome_vertices[vertex])
        try:
            main.bmeshes[glass].faces.new(face_vertices)
        except ValueError:
            pass
    dome.free()
    main.torus(gold, (0.0, 0.0, 11.72), 7.18, 0.22, segments=48)
    for index in range(12):
        angle = math.tau * index / 12
        points = [
            (7.12 * math.cos(angle), 7.12 * math.sin(angle), 11.55),
            (5.3 * math.cos(angle), 5.3 * math.sin(angle), 15.0),
            (3.4 * math.cos(angle), 3.4 * math.sin(angle), 18.0),
            (0.0, 0.0, 19.12),
        ]
        for start, end in zip(points, points[1:]):
            main.beam(gold, start, end, 0.11, 0.11)
    main.torus(gold, (0.0, 0.0, 15.0), 5.0, 0.085, segments=48)
    main.torus(gold, (0.0, 0.0, 17.7), 2.8, 0.075, segments=40)
    main.cylinder(glow, (0.0, 0.0, 19.65), 1.18, 1.0, 16, 0.95)
    main.torus(gold, (0.0, 0.0, 20.2), 1.0, 0.12, segments=32)

    # Two accessible garden terraces and small planted groves.
    for center, width, length in (((-13.2, 7.0, 4.7), 7.2, 5.6), ((13.0, -5.0, 4.65), 7.0, 6.0)):
        main.box(trim, center, (width + 0.7, length + 0.7, 0.55), bevel=0.12)
        main.box(meadow, (center[0], center[1], center[2] + 0.32), (width, length, 0.2), bevel=0.08)
    for x, y, scale in (
        (-14.6, 6.5, 1.0), (-12.3, 7.2, 0.82), (-13.4, 8.7, 0.72),
        (12.0, -5.0, 0.92), (14.0, -4.5, 0.82), (13.1, -6.8, 0.68),
        (-7.8, -8.0, 0.7), (8.2, 8.0, 0.76), (3.1, -8.7, 0.62),
    ):
        main.cylinder(bark, (x, y, 5.55 + scale * 0.7), 0.14 * scale, 1.4 * scale, 7, 0.09 * scale)
        main.ico(foliage, (x, y, 6.55 + scale), (0.85 * scale, 0.8 * scale, 1.05 * scale), 1)

    # A reusable bridge module: tiled limestone deck, balustrades, and hanging arches.
    bridge_module = Module("Module_SuspendedStoneBridge", [stone, trim, gold])
    bridge_ends = (
        ((-16.5, 1.0, 5.1), (-22.0, 2.0, 4.4)),
        ((16.5, 1.0, 5.1), (22.0, 2.0, 4.4)),
        ((-8.5, -12.8, 5.1), (-12.0, -18.4, 4.35)),
        ((8.5, -12.8, 5.1), (12.0, -18.4, 4.35)),
    )
    for start, end in bridge_ends:
        start_v = Vector(start)
        end_v = Vector(end)
        horizontal = Vector((end_v.x - start_v.x, end_v.y - start_v.y, 0.0))
        yaw = math.atan2(horizontal.y, horizontal.x)
        for index in range(9):
            t = (index + 0.5) / 9
            point = start_v.lerp(end_v, t)
            point.z += 0.7 * math.sin(math.pi * t)
            segment = horizontal.length / 9 + 0.12
            bridge_module.box(stone, tuple(point), (segment, 3.15, 0.7), angle=yaw, bevel=0.06)
            for side in (-1.0, 1.0):
                rail = point.copy()
                rail.x += -math.sin(yaw) * side * 1.6
                rail.y += math.cos(yaw) * side * 1.6
                bridge_module.box(trim, (rail.x, rail.y, rail.z + 0.48), (segment, 0.22, 0.18), angle=yaw, bevel=0.035)
                for post_t in (0.18, 0.5, 0.82):
                    post = point.copy()
                    post.x += -math.sin(yaw) * side * 1.6
                    post.y += math.cos(yaw) * side * 1.6
                    post.x += math.cos(yaw) * (post_t - 0.5) * segment
                    post.y += math.sin(yaw) * (post_t - 0.5) * segment
                    bridge_module.cylinder(trim, (post.x, post.y, post.z + 0.3), 0.095, 0.58, 8)
        arch_points = []
        for index in range(13):
            t = index / 12
            point = start_v.lerp(end_v, t)
            point.z -= 2.3 * math.sin(math.pi * t)
            arch_points.append(point)
        for a, b in zip(arch_points, arch_points[1:]):
            bridge_module.beam(trim, tuple(a), tuple(b), 0.48, 0.65)

    # Four short, distinct islands; each has a different architectural silhouette.
    island_positions = ((-29.0, 2.0), (29.0, 2.0), (-14.0, -28.0), (14.0, -28.0))
    for index, (x, y) in enumerate(island_positions):
        module = Module(
            ("Module_WebSystems", "Module_CrossPlatform", "Module_JavaScriptNode", "Module_PythonStudy")[index],
            [stone, trim, cliff, meadow, copper, glass, gold, glow, bark, foliage],
        )
        module.floating_island(cliff, meadow, (x, y, 0.0), 9.2, 8.0, 6.1, 4201 + index * 13, 3)
        module.box(stone, (x, y, 2.85), (13.2, 11.8, 0.72), bevel=0.18)
        module.box(trim, (x, y, 3.3), (11.4, 10.0, 0.26), bevel=0.08)
        if index == 0:
            # A broad web-reading arcade, not a tower or an oversized brand mark.
            module.box(stone, (x, y - 1.0, 5.2), (7.7, 1.1, 3.5), bevel=0.06)
            for dx in (-3.4, -1.1, 1.1, 3.4):
                module.cylinder(stone, (x + dx, y + 2.4, 5.0), 0.22, 3.7, 10)
            module.box(trim, (x, y + 2.4, 6.92), (8.4, 1.0, 0.45), bevel=0.06)
            for dx in (-2.35, 0.0, 2.35):
                module.arch_window(glow, trim, x + dx, y - 0.42, 3.9, radius=0.72, spring=1.25, depth=0.22)
        elif index == 1:
            # Twin open pavilions imply native and cross-platform craft.
            for dx in (-2.35, 2.35):
                module.box(stone, (x + dx, y, 4.35), (3.4, 4.8, 0.48), bevel=0.08)
                for dy in (-1.8, 1.8):
                    module.cylinder(stone, (x + dx, y + dy, 5.55), 0.2, 2.1, 10)
                module.box(trim, (x + dx, y, 6.72), (3.7, 5.1, 0.35), bevel=0.06)
                module.arch_window(glow, trim, x + dx, y - 2.35, 4.55, radius=0.82, spring=1.05, depth=0.18)
        elif index == 2:
            # An open, branched colonnade around a compact backend workshop.
            module.box(stone, (x, y, 4.5), (5.5, 5.0, 1.0), bevel=0.12)
            for angle in (-0.8, -0.35, 0.35, 0.8):
                module.cylinder(stone, (x + math.sin(angle) * 3.2, y + math.cos(angle) * 3.2, 5.45), 0.23, 2.6, 10)
            module.torus(gold, (x, y, 6.0), 2.0, 0.09, segments=32)
        else:
            # Quiet study pavilion with a glass oculus: an invitation to learn.
            module.box(stone, (x, y, 4.25), (6.2, 5.6, 0.45), bevel=0.08)
            for dx, dy in ((-2.5, -2.0), (2.5, -2.0), (-2.5, 2.0), (2.5, 2.0)):
                module.cylinder(stone, (x + dx, y + dy, 5.35), 0.2, 2.0, 10)
            module.box(trim, (x, y, 6.45), (6.8, 6.2, 0.34), bevel=0.08)
            module.torus(copper, (x, y, 6.85), 1.7, 0.12, segments=32)
            module.ico(glass, (x, y, 7.25), (0.95, 0.95, 0.7), 2)

        for shrub in (-1.0, 1.0):
            module.ico(foliage, (x + shrub * 5.0, y + 3.3, 4.25), (0.72, 0.76, 0.9), 1)
        module.finish()
    main.finish()
    bridge_module.finish()


def export_meshopt(out_path):
    out_path = out_path.resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    raw_path = out_path.with_name(f"{out_path.stem}.raw.glb")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(
        filepath=str(raw_path),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )

    cli = ROOT / "node_modules" / ".bin" / "gltf-transform.cmd"
    if not cli.exists():
        raise FileNotFoundError(f"glTF Transform CLI is required for Meshopt export: {cli}")
    subprocess.run(
        [
            os.environ.get("COMSPEC", "cmd.exe"),
            "/c",
            str(cli),
            "meshopt",
            str(raw_path),
            str(out_path),
            "--level",
            "high",
        ],
        cwd=str(ROOT),
        check=True,
    )
    raw_path.unlink()
    triangles = sum(max(0, len(poly.vertices) - 2) for mesh in bpy.data.meshes for poly in mesh.polygons)
    print(f"TRIANGLES: {triangles:,}")
    print(f"GLB SIZE: {out_path.stat().st_size:,} bytes")
    print(f"EXPORTED: {out_path}")


def main():
    clear_scene()
    materials = {
        "stone": make_material("KnowledgeWarmLimestone", (0.78, 0.72, 0.62), 0.82),
        "trim": make_material("KnowledgeCarvedSandstone", (0.62, 0.48, 0.34), 0.86),
        "cliff": make_material("KnowledgeFloatingCliff", (0.34, 0.32, 0.29), 0.94),
        "meadow": make_material("KnowledgeSageTerrace", (0.31, 0.43, 0.25), 0.9),
        "copper": make_material("KnowledgeVerdigrisCopper", (0.2, 0.38, 0.39), 0.42, 0.52),
        "glass": make_material("KnowledgeObservatoryGlass", (0.48, 0.68, 0.66), 0.24, 0.26),
        "gold": make_material("KnowledgeAgedBrass", (0.72, 0.52, 0.22), 0.28, 0.82),
        "glow": make_material(
            "KnowledgeWarmReadingWindows",
            (1.0, 0.68, 0.31),
            0.3,
            0.0,
            emission=(1.0, 0.37, 0.12),
            emission_strength=2.1,
        ),
        "bark": make_material("KnowledgeGardenBark", (0.28, 0.2, 0.13), 0.93),
        "foliage": make_material("KnowledgeGardenLeaves", (0.3, 0.48, 0.27), 0.87),
    }
    build_archipelago(materials)
    out_path = Path(sys.argv[-1]) if len(sys.argv) > 1 and sys.argv[-1].lower().endswith(".glb") else ROOT / "public" / "story" / "models" / "knowledge-isles.glb"
    if not out_path.is_absolute():
        out_path = ROOT / out_path
    export_meshopt(out_path)


if __name__ == "__main__":
    main()

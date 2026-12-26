# Floating Kingdom — Asset License Manifest

All external assets used in `/story` are **CC0 1.0 Universal (Public Domain)** from Poly Haven, processed and optimized locally with Blender 5.3.1 and `@gltf-transform/cli`.

| Asset | Author(s) | License | Source URL | Local Path | Modifications |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `kloppenheim_06_puresky` (1k HDR) | Greg Zaal, Jarod Guest | CC0 | https://polyhaven.com/a/kloppenheim_06_puresky | `public/story/hdri/kloppenheim_06_puresky_1k.hdr` | Used for golden-hour IBL environment lighting in Three.js (`PMREMGenerator` / `Environment`). |
| `large_sandstone_blocks_01` (1k) | Rob Tuytel | CC0 | https://polyhaven.com/a/large_sandstone_blocks_01 | `public/story/textures/sandstone/{diffuse,nor_gl,rough}.jpg` | Tiled onto carved limestone/sandstone gateway, stairs, columns, and viaduct masonry. |
| `cliff_side` (1k) | James Ray Cock, Jenelle van Heerden, Dario Barresi | CC0 | https://polyhaven.com/a/cliff_side | `public/story/textures/cliff/{diffuse,nor_gl,rough}.jpg` | Tiled onto sculpted floating island cliff faces and craggy rock formations. |
| `grassy_cobblestone` (1k) | Dario Barresi, Charlotte Baglioni | CC0 | https://polyhaven.com/a/grassy_cobblestone | `public/story/textures/walkway/{diffuse,nor_gl,rough}.jpg` | Tiled onto the grand ascending stone causeway, courtyard, and bridge deck. |
| `aerial_grass_rock` (1k) | Rob Tuytel | CC0 | https://polyhaven.com/a/aerial_grass_rock | `public/story/textures/grass/{diffuse,nor_gl,rough}.jpg` | Tiled onto upper island grass/moss terraces and cliff rims. |

### Phase 3.2 — Downloaded 3D Models & Rigged Character

| Asset | Author(s) | License | Source URL | Local Path | Modifications |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `coastal_cliff_01` (1k glTF) | Rob Tuytel, Rico Cilliers | CC0 | https://polyhaven.com/a/coastal_cliff_01 | `tools/blender/assets/coastal_cliff_01/` | Assembled around Chapter 01 floating island cliff rim. |
| `namaqualand_cliff_01` (1k glTF) | Jenelle van Heerden, Rico Cilliers | CC0 | https://polyhaven.com/a/namaqualand_cliff_01 | `tools/blender/assets/namaqualand_cliff_01/` | Layered cliff strata & underside crags. |
| `namaqualand_boulders_01` (1k glTF) | Greg Zaal, Jenelle van Heerden | CC0 | https://polyhaven.com/a/namaqualand_boulders_01 | `tools/blender/assets/namaqualand_boulders_01/` | Courtyard & cliff-edge boulder clusters. |
| `boulder_01` (1k glTF) | Rico Cilliers | CC0 | https://polyhaven.com/a/boulder_01 | `tools/blender/assets/boulder_01/` | Natural courtyard & path-bordering boulders. |
| `large_castle_door` (1k glTF) | Tina | CC0 | https://polyhaven.com/a/large_castle_door | `tools/blender/assets/large_castle_door/` | Door leaf hidden/opened; carved stone arch integrated into Gateway of Awakening. |
| `Lantern_01` (1k glTF) | Rajil Jose Macatangay | CC0 | https://polyhaven.com/a/Lantern_01 | `tools/blender/assets/Lantern_01/` | Warm emissive glass; placed along arrival courtyard & stairs. |
| `island_tree_01` (1k glTF) | Rob Tuytel, Rico Cilliers | CC0 | https://polyhaven.com/a/island_tree_01 | `tools/blender/assets/island_tree_01/` | Hero & midground trees scattered via Geometry Nodes / instancing. |
| `shrub_01` (1k glTF) | Rico Cilliers | CC0 | https://polyhaven.com/a/shrub_01 | `tools/blender/assets/shrub_01/` | Courtyard & garden bushes. |
| `fern_02` (1k glTF) | Rob Tuytel | CC0 | https://polyhaven.com/a/fern_02 | `tools/blender/assets/fern_02/` | Foreground & path-bordering ferns. |
| `grass_medium_01` (1k glTF) | Rob Tuytel, Rico Cilliers | CC0 | https://polyhaven.com/a/grass_medium_01 | `tools/blender/assets/grass_medium_01/` | Geometry Nodes terrain grass scattering. |
| `periwinkle_plant` (1k glTF) | Amal Kumar | CC0 | https://polyhaven.com/a/periwinkle_plant | `tools/blender/assets/periwinkle_plant/` | Flowering garden accents along stone borders. |
| `moss_01` (1k glTF) | Rob Tuytel | CC0 | https://polyhaven.com/a/moss_01 | `tools/blender/assets/moss_01/` | Mossy stone & cliff-edge accents. |
| `Xbot.glb` | Three.js / Mixamo | MIT | https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Xbot.glb | `tools/blender/assets/traveller/Xbot.glb` | Rigged character with `idle` & `walk` animations restyled as the Floating Kingdom Traveller. |

### Phase 3.9 — Reusable Vegetation Library

| Asset | Author(s) | License | Source URL | Local Path | Modifications |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `foliage_atlas.png` (1024×1024 RGBA) | Original (Blender/NumPy) | CC0 | Generated via `scripts/build_vegetation_library.py` | `public/story/textures/vegetation/foliage_atlas.png` | 6-cell alpha-tested foliage atlas (palm fronds, ferns, broadleaf clusters, cypress tufts, ivy, wildflowers). |
| `vegetation-library-v2.glb` | Original (Blender 5.3.1) | CC0 | Generated via `scripts/build_vegetation_library.py` | `public/story/models/vegetation-library-v2.glb` | 15 reusable vegetation variants (3 palms, 3 broadleaf, 2 cypress, 2 shrubs, grass, fern, tropical, wildflower, hanging ivy), Meshopt-compressed. |

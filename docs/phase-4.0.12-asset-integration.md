# Phase 4.0.12 character asset intake

## Civilian source

- [Quaternius Universal Base Characters](https://quaternius.itch.io/universal-base-characters) — the creator’s pack page lists CC0, commercial use, six humanoid base models, male/female proportions, 20 hairstyles, glTF/FBX, and an average 13k triangles. The free `Universal Base Characters[Standard].zip` is 122 MB and includes glTF; retain its included license/readme. Select the Regular male and female glTF files and their dependent textures.
- [Quaternius Universal Animation Library](https://quaternius.itch.io/universal-animation-library) — the creator’s pack page lists CC0, commercial use, GLB, and 120+ clips including locomotion in eight directions, jog and sprint. The free `Universal Animation Library[Standard].zip` is 15 MB; retain its included license/readme and use the locomotion exports without root motion where supplied.
- [Kenney assets](https://kenney.nl/assets) — Kenney says assets on the asset pages are CC0; inspect the individual pack page and included license before choosing a character. Current Kenney characters are stylized and are not the first choice for the requested semi-realistic city look.
- [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) — each model has its own license and credits file. The collection is useful for format testing, but no specific sample is selected as a production civilian.
- [Poly Pizza](https://poly.pizza/) — licenses vary per model. Do not ship an item until its individual credits/license page is checked and saved with the asset.

## Intake and optimization

1. Extract the selected adult Regular male and female base model GLTFs, required textures, and the no-root-motion locomotion clips into `public/models/characters/civilians/source/`.
2. Keep the original archive, per-pack license/readme, model credits, and source URL in `public/models/characters/civilians/ATTRIBUTION.md`.
3. Export separate optimized runtime files into `public/models/characters/civilians/`. Preserve the source files until the rig and clips have been checked in the browser.
4. Run the installed glTF Transform CLI against each GLB, for example:

   ```sh
   npx gltf-transform optimize input.glb output.glb --compress meshopt
   ```

   Review the CLI help for the installed version before applying texture resizing or quantization; keep textures at 512–1024 px and confirm skeleton bindings and animation names after each conversion.
5. Integrate with Three.js `GLTFLoader` and `SkeletonUtils.clone`, sharing geometry/materials where safe. Retarget the matching no-root-motion clips to the chosen base rig, then add distance LODs after measuring the runtime triangle and draw-call counts. Do not merge skinned meshes across skeleton bindings.
6. Update `WORLD_ASSET_MANIFEST` with the exact filenames, file sizes, hashes, and license evidence. Use a content-hashed/versioned runtime filename when replacing an asset so immutable CDN caching cannot pin an old model.

The pack pages currently advertise these assets as free CC0 downloads, but no archive or model has been downloaded into this checkout. The current civilians remain a temporary procedural fallback and are not a realistic humanoid replacement. The existing main character continues to use `Soldier.glb`; its redistribution rights remain unresolved until a verified replacement or license is available.

import { AssetManifestEntry } from './AssetTypes';

/**
 * Authoritative 3D Asset & License Manifest for Abhishek Developer Universe.
 * Records active world assets, sizes, compression, and verified provenance.
 */
export const WORLD_ASSET_MANIFEST: readonly AssetManifestEntry[] = [
  {
    id: 'character-soldier-glb',
    path: '/models/characters/Soldier.glb',
    category: 'character',
    activeInWorld: true,
    sizeBytes: 537568,
    compressedWith: 'meshopt',
    license: 'MIT (Three.js repo); derived from Adobe Mixamo Vanguard — verify/replace before commercial redistribution',
    source: 'https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Soldier.glb',
    notes: 'Optimized from 2,160,468 bytes -> 933,352 bytes (WebP) -> 537,568 bytes (Meshopt + WebP).',
  },
  {
    id: 'character-developer-diffuse',
    path: '/models/characters/developer_diffuse.jpg',
    category: 'texture',
    activeInWorld: true,
    sizeBytes: 211982,
    compressedWith: 'none',
    license: 'Project-owned custom texture',
    source: 'Podfolio repository',
  },
  {
    id: 'procedural-pbr-materials',
    path: 'procedural://MaterialRegistry',
    category: 'material',
    activeInWorld: true,
    sizeBytes: 0,
    compressedWith: 'none',
    license: 'MIT (Project-authored procedural PBR & CanvasTexture generators)',
    source: 'src/world/engine/assets/MaterialRegistry.ts',
  },
];

export function getActiveManifestTransferBytes(): number {
  return WORLD_ASSET_MANIFEST.reduce(
    (sum, entry) => (entry.activeInWorld ? sum + entry.sizeBytes : sum),
    0
  );
}

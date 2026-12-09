import * as THREE from 'three';
import { sharedAssetCache } from '../assets/AssetCache';

/**
 * Returns the shared vertex-colored PBR terrain material for coastal hills,
 * beaches, rocky bluffs, and grass transitions.
 */
export function getSharedProceduralTerrainMaterial(): THREE.MeshStandardMaterial {
  return sharedAssetCache.getOrCreateMaterial('terrain:coastal-pbr', () => {
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.35,
    });
  });
}

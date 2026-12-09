import * as THREE from 'three';
import { sharedAssetCache } from './AssetCache';
import { PBRMaterialId } from './AssetTypes';

interface PBRMaterialSpec {
  color: string;
  roughness: number;
  metalness: number;
  envMapIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  physical?: boolean;
}

const PBR_SPECS: Record<PBRMaterialId, PBRMaterialSpec> = {
  asphalt: { color: '#272b33', roughness: 0.88, metalness: 0.04, envMapIntensity: 0.35 },
  concrete: { color: '#9ca3af', roughness: 0.84, metalness: 0.05, envMapIntensity: 0.45 },
  brick: { color: '#8b4a39', roughness: 0.86, metalness: 0.03, envMapIntensity: 0.3 },
  stone: { color: '#78716c', roughness: 0.80, metalness: 0.06, envMapIntensity: 0.45 },
  marble: { color: '#e2e8f0', roughness: 0.24, metalness: 0.05, envMapIntensity: 0.9 },
  glass: {
    color: '#7dd3fc',
    roughness: 0.08,
    metalness: 0.15,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    physical: true,
  },
  aluminum: { color: '#cbd5e1', roughness: 0.28, metalness: 0.88, envMapIntensity: 1.1 },
  brushedSteel: { color: '#94a3b8', roughness: 0.34, metalness: 0.92, envMapIntensity: 1.05 },
  paintedMetal: { color: '#334155', roughness: 0.42, metalness: 0.65, envMapIntensity: 0.8 },
  wood: { color: '#784c2e', roughness: 0.72, metalness: 0.02, envMapIntensity: 0.35 },
  plastic: { color: '#1e293b', roughness: 0.48, metalness: 0.05, envMapIntensity: 0.6 },
  grass: { color: '#3f6212', roughness: 0.92, metalness: 0.0, envMapIntensity: 0.25 },
  soil: { color: '#574332', roughness: 0.95, metalness: 0.0, envMapIntensity: 0.2 },
  roadMarking: { color: '#f8fafc', roughness: 0.72, metalness: 0.02, envMapIntensity: 0.4 },
};

/**
 * Returns a shared, cached PBR material instance from the centralized registry.
 * Avoids redundant shader programs and duplicate material allocations across the world.
 */
export function getSharedPBRMaterial(id: PBRMaterialId): THREE.Material {
  return sharedAssetCache.getOrCreateMaterial(`pbr:${id}`, () => {
    const spec = PBR_SPECS[id];
    if (spec.physical) {
      return new THREE.MeshPhysicalMaterial({
        color: spec.color,
        roughness: spec.roughness,
        metalness: spec.metalness,
        envMapIntensity: spec.envMapIntensity ?? 1.0,
        transparent: Boolean(spec.transparent),
        opacity: spec.opacity ?? 1.0,
        clearcoat: spec.clearcoat ?? 0,
        clearcoatRoughness: spec.clearcoatRoughness ?? 0,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: spec.roughness,
      metalness: spec.metalness,
      envMapIntensity: spec.envMapIntensity ?? 0.7,
      transparent: Boolean(spec.transparent),
      opacity: spec.opacity ?? 1.0,
    });
  });
}

export function preloadCorePBRMaterials(): void {
  (Object.keys(PBR_SPECS) as PBRMaterialId[]).forEach((id) => {
    getSharedPBRMaterial(id);
  });
}

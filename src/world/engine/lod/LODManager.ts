import { LODTier } from '../core/EngineTypes';

export interface GlobalLODPolicy {
  streamingActiveRadius: number;
  streamingPreloadRadius: number;
  buildingDetailDistance: number;
  interiorDistance: number;
  vegetationDistance: number;
}

const LOD_POLICIES: Record<'low' | 'medium' | 'high', GlobalLODPolicy> = {
  low: {
    streamingActiveRadius: 110,
    streamingPreloadRadius: 170,
    buildingDetailDistance: 95,
    interiorDistance: 14,
    vegetationDistance: 180,
  },
  medium: {
    streamingActiveRadius: 140,
    streamingPreloadRadius: 210,
    buildingDetailDistance: 130,
    interiorDistance: 20,
    vegetationDistance: 260,
  },
  high: {
    streamingActiveRadius: 165,
    streamingPreloadRadius: 250,
    buildingDetailDistance: 180,
    interiorDistance: 26,
    vegetationDistance: 360,
  },
};

export function getGlobalLODPolicy(quality: 'low' | 'medium' | 'high'): GlobalLODPolicy {
  return LOD_POLICIES[quality];
}

export function evaluateChunkLOD(
  distanceMeters: number,
  policy: GlobalLODPolicy
): LODTier {
  if (distanceMeters <= policy.streamingActiveRadius) return 'high';
  if (distanceMeters <= policy.streamingPreloadRadius) return 'medium';
  if (distanceMeters <= policy.streamingPreloadRadius + 160) return 'low';
  return 'culled';
}

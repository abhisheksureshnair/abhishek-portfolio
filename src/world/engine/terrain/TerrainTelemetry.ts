import { TerrainTelemetry } from './TerrainTypes';
import { DEFAULT_TERRAIN_CONFIG } from './TerrainNoise';

export function createDefaultTerrainTelemetry(): TerrainTelemetry {
  return {
    seed: DEFAULT_TERRAIN_CONFIG.seed,
    generationMs: 0,
    chunkCount: 0,
    visibleChunks: 0,
    triangleCount: 0,
    lodTier: 'high',
    vegetationInstances: 0,
    oceanQuality: 'high',
  };
}

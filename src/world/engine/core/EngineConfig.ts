import { StreamingConfig, StreamingTelemetry } from './EngineTypes';

/**
 * Authoritative World Engine & Streaming Configuration.
 * 80m x 80m chunks align cleanly with the 40m city block pitch (2x2 blocks per chunk).
 * 10 x 10 = 100 chunks cover [-400m, +400m] across the 19x19 city grid.
 */
export const DEFAULT_STREAMING_CONFIG: StreamingConfig = {
  chunkSizeMeters: 80,
  gridMinCoord: -5, // -5 * 80 = -400m
  gridMaxCoord: 4,  // (4 + 1) * 80 = +400m
  activeRadiusMeters: 150,
  preloadRadiusMeters: 220,
  unloadHysteresisMeters: 24,
  maxLoadsPerTick: 2,
  maxUnloadsPerTick: 2,
};

/**
 * Validated playable city bounds for Phase 4.0.8:
 * Expanded from central 3x3 ([-67.05, +67.05], 9 blocks) to
 * Central + Zone A ([-145.0, +145.0], 49 city blocks = +40 newly explorable blocks).
 */
export const EXPANDED_PLAYABLE_BOUNDS = {
  minX: -145.0,
  maxX: 145.0,
  minZ: -145.0,
  maxZ: 145.0,
} as const;

export function createDefaultStreamingTelemetry(): StreamingTelemetry {
  return {
    engineState: 'uninitialized',
    loadedChunks: 0,
    totalChunks: 100,
    visibleChunks: 0,
    pendingLoads: 0,
    pendingUnloads: 0,
    streamingUpdateMs: 0,
    maxChunkSpikeMs: 0,
    currentChunkId: 'chunk_0_0',
    currentRegion: 'central',
    activePlayableBlocks: 49,
    streamedPhysicsBodies: 0,
  };
}

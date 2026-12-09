export type EngineLifecycleState =
  | 'uninitialized'
  | 'initializing'
  | 'ready'
  | 'degraded'
  | 'failed'
  | 'disposing'
  | 'disposed';

export type ChunkLifecycleState =
  | 'unloaded'
  | 'preloading'
  | 'loading'
  | 'ready'
  | 'unloading';

export type WorldRegionId = 'central' | 'zone_a' | 'outer_city' | 'coastal';

export type LODTier = 'high' | 'medium' | 'low' | 'culled';

export interface StreamingConfig {
  chunkSizeMeters: number;
  gridMinCoord: number;
  gridMaxCoord: number;
  activeRadiusMeters: number;
  preloadRadiusMeters: number;
  unloadHysteresisMeters: number;
  maxLoadsPerTick: number;
  maxUnloadsPerTick: number;
}

export interface StreamingTelemetry {
  engineState: EngineLifecycleState;
  loadedChunks: number;
  totalChunks: number;
  visibleChunks: number;
  pendingLoads: number;
  pendingUnloads: number;
  streamingUpdateMs: number;
  maxChunkSpikeMs: number;
  currentChunkId: string;
  currentRegion: WorldRegionId;
  activePlayableBlocks: number;
  streamedPhysicsBodies: number;
}

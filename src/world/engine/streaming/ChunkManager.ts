import { DEFAULT_STREAMING_CONFIG } from '../core/EngineConfig';
import { StreamingTelemetry, WorldRegionId } from '../core/EngineTypes';
import { engineEventBus } from '../core/EngineEventBus';
import { evaluateChunkLOD, getGlobalLODPolicy } from '../lod/LODManager';
import { chunkIdFromCoord, worldToChunkCoord } from '../spatial/WorldGrid';
import { ChunkRegistry } from './ChunkRegistry';
import { StreamingScheduler } from './StreamingScheduler';
import { PhysicsBodyDescriptor } from '../physics/PhysicsTypes';

export interface StreamingPhysicsHooks {
  addChunkBodies: (chunkId: string, descriptors: PhysicsBodyDescriptor[]) => void;
  removeChunkBodies: (chunkId: string) => void;
  getStreamedBodyCount: () => number;
}

/**
 * Player-centered 80m x 80m world chunk streaming controller with predictive
 * velocity lookahead, hysteresis unloading, and incremental Jolt collider streaming.
 */
export class ChunkManager {
  public readonly registry: ChunkRegistry;
  private readonly scheduler = new StreamingScheduler();
  private readonly loadedChunkIds = new Set<string>();
  private physicsHooks: StreamingPhysicsHooks | null = null;

  private currentChunkId = 'chunk_0_0';
  private currentRegion: WorldRegionId = 'central';
  private lastUpdateMs = 0;
  private maxSpikeMs = 0;

  constructor() {
    this.registry = new ChunkRegistry(DEFAULT_STREAMING_CONFIG);
  }

  public attachPhysicsHooks(hooks: StreamingPhysicsHooks | null): void {
    this.physicsHooks = hooks;
  }

  public update(
    playerX: number,
    playerZ: number,
    velX: number,
    velZ: number,
    quality: 'low' | 'medium' | 'high',
    nowMs: number
  ): void {
    const t0 = performance.now();
    const policy = getGlobalLODPolicy(quality);
    const config = DEFAULT_STREAMING_CONFIG;

    // Predictive lookahead (1.5s ahead of player velocity)
    const lookX = playerX + velX * 1.5;
    const lookZ = playerZ + velZ * 1.5;

    const [pcx, pcz] = worldToChunkCoord(playerX, playerZ, config.chunkSizeMeters);
    const nextChunkId = chunkIdFromCoord(pcx, pcz);
    this.currentChunkId = nextChunkId;

    const curChunk = this.registry.get(nextChunkId);
    if (curChunk && curChunk.region !== this.currentRegion) {
      const prev = this.currentRegion;
      this.currentRegion = curChunk.region;
      engineEventBus.emit({ type: 'regionChanged', from: prev, to: curChunk.region });
    }

    const unloadDist = policy.streamingPreloadRadius + config.unloadHysteresisMeters;

    for (const chunk of this.registry.getAll()) {
      const dxP = chunk.center[0] - playerX;
      const dzP = chunk.center[1] - playerZ;
      const distPlayer = Math.hypot(dxP, dzP);

      const dxL = chunk.center[0] - lookX;
      const dzL = chunk.center[1] - lookZ;
      const distLook = Math.hypot(dxL, dzL);
      const effectiveDist = Math.min(distPlayer, distLook);

      chunk.activeLOD = evaluateChunkLOD(distPlayer, policy);

      if (effectiveDist <= policy.streamingPreloadRadius) {
        chunk.lastUsedMs = nowMs;
        if (chunk.state === 'unloaded') {
          this.scheduler.enqueueLoad(chunk.id, effectiveDist);
        }
      } else if (
        distPlayer > unloadDist &&
        chunk.id !== nextChunkId &&
        chunk.state === 'ready'
      ) {
        this.scheduler.enqueueUnload(chunk.id);
      }
    }

    // Execute bounded loads
    const toLoad = this.scheduler.popLoads(config.maxLoadsPerTick);
    for (const id of toLoad) {
      const chunk = this.registry.get(id);
      if (!chunk || chunk.state === 'ready') continue;
      if (this.physicsHooks && chunk.staticColliders.length > 0) {
        this.physicsHooks.addChunkBodies(chunk.id, chunk.staticColliders);
      }
      chunk.state = 'ready';
      chunk.lastUsedMs = nowMs;
      this.loadedChunkIds.add(chunk.id);
      engineEventBus.emit({
        type: 'chunkLoaded',
        chunkId: chunk.id,
        bodyCount: chunk.staticColliders.length,
      });
    }

    // Execute bounded unloads
    const toUnload = this.scheduler.popUnloads(config.maxUnloadsPerTick);
    for (const id of toUnload) {
      const chunk = this.registry.get(id);
      if (!chunk || chunk.id === this.currentChunkId || chunk.state !== 'ready') continue;
      if (this.physicsHooks && chunk.staticColliders.length > 0) {
        this.physicsHooks.removeChunkBodies(chunk.id);
      }
      chunk.state = 'unloaded';
      this.loadedChunkIds.delete(chunk.id);
      engineEventBus.emit({ type: 'chunkUnloaded', chunkId: chunk.id });
    }

    const elapsed = parseFloat((performance.now() - t0).toFixed(3));
    this.lastUpdateMs = elapsed;
    if (elapsed > this.maxSpikeMs) {
      this.maxSpikeMs = elapsed;
    }
  }

  public getLoadedChunkIds(): string[] {
    return Array.from(this.loadedChunkIds);
  }

  public getTelemetry(): Omit<StreamingTelemetry, 'engineState'> {
    const pending = this.scheduler.getPendingCounts();
    let visible = 0;
    for (const chunk of this.registry.getAll()) {
      if (chunk.activeLOD !== 'culled') visible++;
    }
    return {
      loadedChunks: this.loadedChunkIds.size,
      totalChunks: this.registry.getTotalCount(),
      visibleChunks: visible,
      pendingLoads: pending.loads,
      pendingUnloads: pending.unloads,
      streamingUpdateMs: this.lastUpdateMs,
      maxChunkSpikeMs: this.maxSpikeMs,
      currentChunkId: this.currentChunkId,
      currentRegion: this.currentRegion,
      activePlayableBlocks: 49,
      streamedPhysicsBodies: this.physicsHooks?.getStreamedBodyCount() ?? 0,
    };
  }

  public dispose(): void {
    for (const id of this.loadedChunkIds) {
      const chunk = this.registry.get(id);
      if (chunk) {
        if (this.physicsHooks && chunk.staticColliders.length > 0) {
          this.physicsHooks.removeChunkBodies(chunk.id);
        }
        chunk.state = 'unloaded';
      }
    }
    this.loadedChunkIds.clear();
    this.scheduler.clear();
    this.physicsHooks = null;
  }
}

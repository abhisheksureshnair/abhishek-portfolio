import { EngineLifecycle } from './EngineLifecycle';
import { EngineLifecycleState, StreamingTelemetry } from './EngineTypes';
import { ChunkManager } from '../streaming/ChunkManager';

/**
 * Top-level WorldEngine runtime coordinating lifecycle state,
 * 80m chunk streaming, spatial partitioning, and telemetry.
 */
export class WorldEngine {
  public readonly lifecycle = new EngineLifecycle();
  public readonly chunkManager = new ChunkManager();

  public initialize(): void {
    if (this.lifecycle.getState() === 'uninitialized' || this.lifecycle.getState() === 'disposed') {
      this.lifecycle.transition('initializing');
    }
  }

  public markReady(): void {
    this.lifecycle.transition('ready');
  }

  public markDegraded(): void {
    this.lifecycle.transition('degraded');
  }

  public getState(): EngineLifecycleState {
    return this.lifecycle.getState();
  }

  public getTelemetry(): StreamingTelemetry {
    return {
      engineState: this.lifecycle.getState(),
      ...this.chunkManager.getTelemetry(),
    };
  }

  public dispose(): void {
    this.lifecycle.transition('disposing');
    this.chunkManager.dispose();
    this.lifecycle.transition('disposed');
  }
}

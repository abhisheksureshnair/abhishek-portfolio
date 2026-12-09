import { EngineLifecycleState, WorldRegionId } from './EngineTypes';

export type EngineEvent =
  | { type: 'engineStateChanged'; state: EngineLifecycleState }
  | { type: 'chunkLoaded'; chunkId: string; bodyCount: number }
  | { type: 'chunkUnloaded'; chunkId: string }
  | { type: 'regionChanged'; from: WorldRegionId; to: WorldRegionId };

type EngineEventListener = (event: EngineEvent) => void;

class EngineEventBusImpl {
  private readonly listeners = new Set<EngineEventListener>();

  public subscribe(listener: EngineEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public emit(event: EngineEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}

export const engineEventBus = new EngineEventBusImpl();

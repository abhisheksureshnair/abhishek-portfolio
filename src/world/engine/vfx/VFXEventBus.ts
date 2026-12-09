import { VFXEventPayload } from './VFXTypes';

type VFXListener = (payload: VFXEventPayload) => void;

/**
 * Lightweight, typed event bus for gameplay-driven VFX triggers
 * (footsteps, landings, building interactions, destination arrival).
 */
class VFXEventBusImpl {
  private readonly listeners = new Set<VFXListener>();

  public subscribe(listener: VFXListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public emit(payload: VFXEventPayload): void {
    for (const listener of this.listeners) {
      listener(payload);
    }
  }

  public getListenerCount(): number {
    return this.listeners.size;
  }
}

export const vfxEventBus = new VFXEventBusImpl();

import { EngineLifecycleState } from './EngineTypes';
import { engineEventBus } from './EngineEventBus';

const VALID_TRANSITIONS: Record<EngineLifecycleState, EngineLifecycleState[]> = {
  uninitialized: ['initializing', 'disposing'],
  initializing: ['ready', 'degraded', 'failed', 'disposing'],
  ready: ['degraded', 'failed', 'disposing'],
  degraded: ['ready', 'failed', 'disposing'],
  failed: ['initializing', 'disposing'],
  disposing: ['disposed'],
  disposed: ['initializing'],
};

/**
 * Enforces deterministic WorldEngine lifecycle state transitions.
 */
export class EngineLifecycle {
  private state: EngineLifecycleState = 'uninitialized';

  public getState(): EngineLifecycleState {
    return this.state;
  }

  public transition(next: EngineLifecycleState): boolean {
    if (this.state === next) return true;
    const allowed = VALID_TRANSITIONS[this.state];
    if (!allowed.includes(next)) {
      return false;
    }
    this.state = next;
    engineEventBus.emit({ type: 'engineStateChanged', state: next });
    return true;
  }
}

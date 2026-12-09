export interface SprintStallSnapshot {
  timestampMs: number;
  frameDeltaMs: number;
  requestedSpeed: number;
  actualSpeed: number;
  inputDirection: [number, number];
  requestedVelocity: [number, number];
  actualVelocity: [number, number];
  pos: [number, number, number];
  grounded: boolean;
  isBlocked: boolean;
  contactCount: number;
  colliderId: string | null;
  collisionLayer: string;
  npcCollisionContact: boolean;
  contact: [number, number, number] | null;
  normal: [number, number];
  chunkId: string;
  stallDurationMs: number;
  fixedStepAccumulatorMs: number;
  physicsSubsteps: number;
  animationState: string;
  pendingChunkLoads: number;
  pendingChunkUnloads: number;
  cameraObstructed: boolean;
}

const MAX_STALL_SNAPSHOTS = 64;
const MAX_LONG_TASKS = 64;

export interface LongTaskSnapshot {
  startTimeMs: number;
  durationMs: number;
}

/**
 * Bounded 64-entry ring buffer for diagnosing unexpected sprint movement stalls
 * without triggering React re-renders or unbounded memory growth.
 */
class SprintFreezeDiagnosticRing {
  private readonly buffer: Array<SprintStallSnapshot | undefined> = new Array(MAX_STALL_SNAPSHOTS);
  private readonly longTasks: Array<LongTaskSnapshot | undefined> = new Array(MAX_LONG_TASKS);
  private nextIndex = 0;
  private count = 0;
  private nextLongTaskIndex = 0;
  private longTaskCount = 0;
  private totalStallEvents = 0;

  public record(snapshot: SprintStallSnapshot): void {
    this.totalStallEvents++;
    this.buffer[this.nextIndex] = snapshot;
    this.nextIndex = (this.nextIndex + 1) % MAX_STALL_SNAPSHOTS;
    this.count = Math.min(MAX_STALL_SNAPSHOTS, this.count + 1);
  }

  public getSnapshots(): readonly SprintStallSnapshot[] {
    const ordered: SprintStallSnapshot[] = [];
    const start = (this.nextIndex - this.count + MAX_STALL_SNAPSHOTS) % MAX_STALL_SNAPSHOTS;
    for (let i = 0; i < this.count; i++) {
      const snapshot = this.buffer[(start + i) % MAX_STALL_SNAPSHOTS];
      if (snapshot) ordered.push(snapshot);
    }
    return ordered;
  }

  public recordLongTask(snapshot: LongTaskSnapshot): void {
    this.longTasks[this.nextLongTaskIndex] = snapshot;
    this.nextLongTaskIndex = (this.nextLongTaskIndex + 1) % MAX_LONG_TASKS;
    this.longTaskCount = Math.min(MAX_LONG_TASKS, this.longTaskCount + 1);
  }

  public getLongTasks(): readonly LongTaskSnapshot[] {
    const ordered: LongTaskSnapshot[] = [];
    const start = (this.nextLongTaskIndex - this.longTaskCount + MAX_LONG_TASKS) % MAX_LONG_TASKS;
    for (let i = 0; i < this.longTaskCount; i++) {
      const task = this.longTasks[(start + i) % MAX_LONG_TASKS];
      if (task) ordered.push(task);
    }
    return ordered;
  }

  public getTotalStallCount(): number {
    return this.totalStallEvents;
  }

  public clear(): void {
    this.buffer.fill(undefined);
    this.longTasks.fill(undefined);
    this.nextIndex = 0;
    this.count = 0;
    this.nextLongTaskIndex = 0;
    this.longTaskCount = 0;
    this.totalStallEvents = 0;
  }
}

export const sprintFreezeDiagnostics = new SprintFreezeDiagnosticRing();

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  const perfWithObserver = PerformanceObserver as typeof PerformanceObserver & {
    supportedEntryTypes?: string[];
  };
  if (typeof PerformanceObserver !== 'undefined' && perfWithObserver.supportedEntryTypes?.includes('longtask')) {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        sprintFreezeDiagnostics.recordLongTask({
          startTimeMs: entry.startTime,
          durationMs: entry.duration,
        });
      }
    });
    observer.observe({ type: 'longtask', buffered: true });
  }
  (window as Window & { __sprintFreezeDiagnostics?: typeof sprintFreezeDiagnostics })
    .__sprintFreezeDiagnostics = sprintFreezeDiagnostics;
}

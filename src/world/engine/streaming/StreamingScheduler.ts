/**
 * Bounded frame-budgeted streaming queue with load/unload prioritization
 * and cancellation of obsolete requests.
 */
export class StreamingScheduler {
  private readonly loadQueue: { chunkId: string; priority: number }[] = [];
  private readonly unloadQueue: string[] = [];
  private readonly queuedLoads = new Set<string>();
  private readonly queuedUnloads = new Set<string>();

  public enqueueLoad(chunkId: string, priority: number): void {
    if (this.queuedUnloads.has(chunkId)) {
      this.queuedUnloads.delete(chunkId);
      const idx = this.unloadQueue.indexOf(chunkId);
      if (idx !== -1) this.unloadQueue.splice(idx, 1);
    }
    if (this.queuedLoads.has(chunkId)) {
      const existing = this.loadQueue.find((q) => q.chunkId === chunkId);
      if (existing) existing.priority = Math.min(existing.priority, priority);
      return;
    }
    this.queuedLoads.add(chunkId);
    this.loadQueue.push({ chunkId, priority });
  }

  public enqueueUnload(chunkId: string): void {
    if (this.queuedLoads.has(chunkId)) {
      this.queuedLoads.delete(chunkId);
      const idx = this.loadQueue.findIndex((q) => q.chunkId === chunkId);
      if (idx !== -1) this.loadQueue.splice(idx, 1);
    }
    if (this.queuedUnloads.has(chunkId)) return;
    this.queuedUnloads.add(chunkId);
    this.unloadQueue.push(chunkId);
  }

  public popLoads(maxCount: number): string[] {
    if (this.loadQueue.length === 0) return [];
    this.loadQueue.sort((a, b) => a.priority - b.priority);
    const out: string[] = [];
    for (let i = 0; i < maxCount && this.loadQueue.length > 0; i++) {
      const next = this.loadQueue.shift()!;
      this.queuedLoads.delete(next.chunkId);
      out.push(next.chunkId);
    }
    return out;
  }

  public popUnloads(maxCount: number): string[] {
    const out: string[] = [];
    for (let i = 0; i < maxCount && this.unloadQueue.length > 0; i++) {
      const id = this.unloadQueue.shift()!;
      this.queuedUnloads.delete(id);
      out.push(id);
    }
    return out;
  }

  public getPendingCounts(): { loads: number; unloads: number } {
    return {
      loads: this.loadQueue.length,
      unloads: this.unloadQueue.length,
    };
  }

  public clear(): void {
    this.loadQueue.length = 0;
    this.unloadQueue.length = 0;
    this.queuedLoads.clear();
    this.queuedUnloads.clear();
  }
}

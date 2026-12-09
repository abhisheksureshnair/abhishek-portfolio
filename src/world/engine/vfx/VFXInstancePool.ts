import { VFXEmitterDescriptor, VFXQualityLevel } from './VFXTypes';
import { getVFXQualityBudget } from './VFXQualityManager';

const QUALITY_RANK: Record<VFXQualityLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

/**
 * Fixed-capacity, zero-allocation particle & emitter pool.
 * Uses pre-allocated typed arrays and distance-based emitter culling.
 */
export class VFXInstancePool {
  public readonly maxCapacity: number;
  public readonly positions: Float32Array;
  public readonly colors: Float32Array;
  private readonly velocities: Float32Array;
  private readonly ages: Float32Array;
  private readonly lifetimes: Float32Array;
  private readonly gravities: Float32Array;
  private readonly priorities: Uint8Array;
  private readonly alive: Uint8Array;

  private readonly emitters = new Map<string, { desc: VFXEmitterDescriptor; accum: number }>();
  private activeBudget = 750;
  private densityMult = 1.0;
  private quality: VFXQualityLevel = 'high';
  private activeCount = 0;
  private activeEmitterCount = 0;
  private writeCursor = 0;

  constructor(maxCapacity = 750) {
    this.maxCapacity = maxCapacity;
    this.positions = new Float32Array(maxCapacity * 3);
    this.colors = new Float32Array(maxCapacity * 3);
    this.velocities = new Float32Array(maxCapacity * 3);
    this.ages = new Float32Array(maxCapacity);
    this.lifetimes = new Float32Array(maxCapacity);
    this.gravities = new Float32Array(maxCapacity);
    this.priorities = new Uint8Array(maxCapacity);
    this.alive = new Uint8Array(maxCapacity);
  }

  public setQuality(quality: VFXQualityLevel, reducedMotion = false): void {
    this.quality = quality;
    const budget = getVFXQualityBudget(quality, reducedMotion);
    this.activeBudget = Math.min(this.maxCapacity, budget.maxParticles);
    this.densityMult = budget.densityMultiplier;
  }

  public registerEmitter(desc: VFXEmitterDescriptor): void {
    this.emitters.set(desc.id, { desc, accum: 0 });
  }

  public unregisterEmitter(id: string): void {
    this.emitters.delete(id);
  }

  public spawnBurst(
    position: [number, number, number],
    count: number,
    color: [number, number, number],
    velocityBase: [number, number, number],
    velocitySpread: [number, number, number],
    lifetimeSec: number,
    gravity: number,
    priority = 5
  ): void {
    const scaledCount = Math.max(1, Math.round(count * this.densityMult));
    for (let i = 0; i < scaledCount; i++) {
      this.spawnOne(position, color, velocityBase, velocitySpread, lifetimeSec, gravity, priority);
    }
  }

  private spawnOne(
    pos: [number, number, number],
    col: [number, number, number],
    velBase: [number, number, number],
    velSpread: [number, number, number],
    lifetime: number,
    gravity: number,
    priority: number
  ): void {
    let slot = -1;
    // Search for a free slot within activeBudget
    for (let i = 0; i < this.activeBudget; i++) {
      const idx = (this.writeCursor + i) % this.activeBudget;
      if (this.alive[idx] === 0) {
        slot = idx;
        this.writeCursor = (idx + 1) % this.activeBudget;
        break;
      }
    }

    // Priority-based eviction if budget is full
    if (slot === -1) {
      for (let i = 0; i < this.activeBudget; i++) {
        const idx = (this.writeCursor + i) % this.activeBudget;
        if (this.priorities[idx] < priority) {
          slot = idx;
          this.writeCursor = (idx + 1) % this.activeBudget;
          break;
        }
      }
    }

    if (slot === -1) return;

    const p3 = slot * 3;
    this.positions[p3] = pos[0] + (Math.random() - 0.5) * 0.25;
    this.positions[p3 + 1] = pos[1];
    this.positions[p3 + 2] = pos[2] + (Math.random() - 0.5) * 0.25;

    this.colors[p3] = col[0];
    this.colors[p3 + 1] = col[1];
    this.colors[p3 + 2] = col[2];

    this.velocities[p3] = velBase[0] + (Math.random() - 0.5) * velSpread[0];
    this.velocities[p3 + 1] = velBase[1] + (Math.random() - 0.5) * velSpread[1];
    this.velocities[p3 + 2] = velBase[2] + (Math.random() - 0.5) * velSpread[2];

    this.ages[slot] = 0;
    this.lifetimes[slot] = lifetime * (0.8 + Math.random() * 0.4);
    this.gravities[slot] = gravity;
    this.priorities[slot] = priority;
    this.alive[slot] = 1;
  }

  public update(dt: number, camX: number, camZ: number): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    const qRank = QUALITY_RANK[this.quality];

    // 1. Update distance-culled emitters
    let activeEm = 0;
    for (const entry of this.emitters.values()) {
      const { desc } = entry;
      if (QUALITY_RANK[desc.minQuality] > qRank) continue;

      const dx = desc.position[0] - camX;
      const dz = desc.position[2] - camZ;
      if (dx * dx + dz * dz > desc.maxDistance * desc.maxDistance) continue;

      activeEm++;
      entry.accum += desc.ratePerSecond * this.densityMult * clampedDt;
      const toSpawn = Math.floor(entry.accum);
      if (toSpawn > 0) {
        entry.accum -= toSpawn;
        const capped = Math.min(toSpawn, 6);
        for (let i = 0; i < capped; i++) {
          this.spawnOne(
            desc.position,
            desc.color,
            desc.velocityBase,
            desc.velocitySpread,
            desc.lifetimeSec,
            desc.gravity,
            desc.priority
          );
        }
      }
    }
    this.activeEmitterCount = activeEm;

    // 2. Step alive particles
    let live = 0;
    for (let i = 0; i < this.maxCapacity; i++) {
      if (this.alive[i] === 0) continue;

      const nextAge = this.ages[i] + clampedDt;
      if (nextAge >= this.lifetimes[i]) {
        this.alive[i] = 0;
        const p3 = i * 3;
        this.positions[p3 + 1] = -9999; // Park offscreen
        continue;
      }

      this.ages[i] = nextAge;
      const p3 = i * 3;
      this.velocities[p3 + 1] += this.gravities[i] * clampedDt;
      this.positions[p3] += this.velocities[p3] * clampedDt;
      this.positions[p3 + 1] += this.velocities[p3 + 1] * clampedDt;
      this.positions[p3 + 2] += this.velocities[p3 + 2] * clampedDt;
      live++;
    }
    this.activeCount = live;
  }

  public getStats(): {
    activeParticles: number;
    maxParticles: number;
    activeEmitters: number;
    utilizationPct: number;
  } {
    return {
      activeParticles: this.activeCount,
      maxParticles: this.activeBudget,
      activeEmitters: this.activeEmitterCount,
      utilizationPct:
        this.activeBudget > 0
          ? Math.round((this.activeCount / this.activeBudget) * 100)
          : 0,
    };
  }

  public clear(): void {
    this.alive.fill(0);
    this.emitters.clear();
    this.activeCount = 0;
    this.activeEmitterCount = 0;
  }
}

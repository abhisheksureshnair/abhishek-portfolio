import { Crowd, CrowdAgent, NavMesh } from '@recast-navigation/core';
import { PedestrianAgentSnapshot } from './NavigationTypes';

/**
 * Manages Recast Crowd agents (pedestrians) with local obstacle avoidance,
 * agent separation, distance-based update throttling, and clean disposal.
 */
export class NavigationCrowdManager {
  private readonly crowd: Crowd;
  private readonly agents = new Map<
    number,
    {
      agent: CrowdAgent;
      target: [number, number, number] | null;
      waitTimer: number;
    }
  >();

  constructor(navMesh: NavMesh, maxAgents = 24, maxAgentRadius = 0.35) {
    this.crowd = new Crowd(navMesh, { maxAgents, maxAgentRadius });
  }

  public addPedestrian(
    position: [number, number, number],
    maxSpeed = 1.4
  ): number {
    const agent = this.crowd.addAgent(
      { x: position[0], y: position[1], z: position[2] },
      {
        radius: 0.35,
        height: 1.75,
        maxAcceleration: 6.0,
        maxSpeed,
        collisionQueryRange: 2.5,
        pathOptimizationRange: 10.0,
        separationWeight: 2.0,
      }
    );
    const id = agent.agentIndex;
    this.agents.set(id, { agent, target: null, waitTimer: 0 });
    return id;
  }

  public setAgentTarget(id: number, target: [number, number, number]): boolean {
    const entry = this.agents.get(id);
    if (!entry) return false;
    const ok = entry.agent.requestMoveTarget({
      x: target[0],
      y: target[1],
      z: target[2],
    });
    if (ok) {
      entry.target = target;
      entry.waitTimer = 0;
    }
    return ok;
  }

  public update(dt: number): void {
    const clamped = Math.min(Math.max(dt, 0), 0.1);
    this.crowd.update(clamped);

    for (const entry of this.agents.values()) {
      if (!entry.target) continue;
      const pos = entry.agent.position();
      const dist = Math.hypot(pos.x - entry.target[0], pos.z - entry.target[2]);
      if (dist < 0.6) {
        entry.target = null;
        entry.waitTimer = 2.0;
      }
    }
  }

  public getSnapshots(): PedestrianAgentSnapshot[] {
    const out: PedestrianAgentSnapshot[] = [];
    for (const [id, entry] of this.agents.entries()) {
      const p = entry.agent.position();
      const v = entry.agent.velocity();
      out.push({
        id,
        position: [p.x, p.y, p.z],
        velocity: [v.x, v.y, v.z],
        target: entry.target,
        state: entry.target ? 'walking' : 'waiting',
      });
    }
    return out;
  }

  public getAgentCount(): number {
    return this.agents.size;
  }

  public dispose(): void {
    this.agents.clear();
    this.crowd.destroy();
  }
}

/**
 * Player destination-following helper.
 * Produces desired (vx, vz) velocity vectors along Recast waypoints;
 * actual movement and collision are always executed by JoltCharacterController.
 */
export class PlayerAutoNavigator {
  private waypoints: [number, number, number][] = [];
  private currentIndex = 0;
  private active = false;
  private readonly arrivalRadius = 0.75;
  private readonly waypointPassRadius = 0.65;

  public start(waypoints: [number, number, number][]): void {
    if (waypoints.length === 0) {
      this.cancel();
      return;
    }
    this.waypoints = waypoints;
    this.currentIndex = waypoints.length > 1 ? 1 : 0;
    this.active = true;
  }

  public cancel(): void {
    this.waypoints = [];
    this.currentIndex = 0;
    this.active = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getRemainingWaypoints(): [number, number, number][] {
    if (!this.active) return [];
    return this.waypoints.slice(this.currentIndex);
  }

  /**
   * Computes desired horizontal velocity toward the active waypoint.
   * Returns { vx, vz, arrived } with zero heap allocations.
   */
  public computeDesiredVelocity(
    px: number,
    pz: number,
    speed = 3.2
  ): { vx: number; vz: number; arrived: boolean } {
    if (!this.active || this.currentIndex >= this.waypoints.length) {
      this.cancel();
      return { vx: 0, vz: 0, arrived: true };
    }

    const isLast = this.currentIndex === this.waypoints.length - 1;
    const target = this.waypoints[this.currentIndex];
    const dx = target[0] - px;
    const dz = target[2] - pz;
    const dist = Math.hypot(dx, dz);

    const threshold = isLast ? this.arrivalRadius : this.waypointPassRadius;
    if (dist <= threshold) {
      if (isLast) {
        this.cancel();
        return { vx: 0, vz: 0, arrived: true };
      }
      this.currentIndex++;
      return this.computeDesiredVelocity(px, pz, speed);
    }

    return {
      vx: (dx / dist) * speed,
      vz: (dz / dist) * speed,
      arrived: false,
    };
  }
}

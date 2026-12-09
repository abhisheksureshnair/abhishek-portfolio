import { getCityRoadNetwork } from '../../WorldConfig';
import {
  buildPedestrianGraph,
  PedestrianEdge,
  PedestrianGraph,
  PedestrianNode,
} from '../../navigation/pedestrianGraph';
import { getCivilianPreset } from '../character/CivilianAppearance';
import { WorldSpatialGrid } from '../spatial/WorldGrid';

export type PedestrianNavArea =
  | 'SIDEWALK'
  | 'CROSSWALK'
  | 'PEDESTRIAN_PLAZA'
  | 'BUILDING_ENTRANCE'
  | 'INTERIOR_WALKABLE'
  | 'VEHICLE_ROAD'
  | 'BUILDING_BLOCKED'
  | 'RESTRICTED_AREA';

export type CrossingState =
  | 'WALK_TO_CROSSING'
  | 'WAIT_AT_CURB'
  | 'CHECK_CROSSING'
  | 'CROSS_ROAD'
  | 'EXIT_CROSSING'
  | 'CONTINUE_WALKING';

export type NPCMovementState =
  | 'IDLE'
  | 'WALK'
  | 'FAST_WALK'
  | 'WAIT'
  | 'TURN'
  | 'AVOID_OBSTACLE'
  | 'CROSSING'
  | 'ARRIVED';

export interface PedestrianAgentState {
  id: number;
  presetIndex: number;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  speed: number;
  targetSpeed: number;
  phaseOffset: number;
  movementState: NPCMovementState;
  crossingState: CrossingState;
  currentNodeId: string;
  prevNodeId: string;
  targetNodeId: string;
  currentEdge: PedestrianEdge | null;
  waitTimer: number;
  curbWaitTimer: number;
  blockedByPlayer: boolean;
}

export interface VehicleObstacle {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export function getPedestrianBudget(quality: 'low' | 'medium' | 'high'): number {
  if (quality === 'low') return 6;
  if (quality === 'medium') return 12;
  return 18;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Authoritative Sidewalk & Crosswalk Pedestrian Navigation System.
 * Routes civilian NPCs strictly along sidewalk/plaza nodes and designated crosswalks,
 * avoiding vehicle lanes, building interiors, the player, and other NPCs.
 */
export class PedestrianNavSystem {
  public readonly graph: PedestrianGraph;
  public readonly validNodes: PedestrianNode[];
  public readonly edgeLookup = new Map<string, PedestrianEdge>();
  public readonly agents: PedestrianAgentState[] = [];
  private readonly spatialGrid = new WorldSpatialGrid<PedestrianAgentState>(16);
  private rngState = 40112026;

  constructor(maxPoolSize = 18) {
    const network = getCityRoadNetwork();
    this.graph = buildPedestrianGraph(network);

    for (const edge of this.graph.edges) {
      if (edge.isEntrance) continue;
      this.edgeLookup.set(`${edge.from}__${edge.to}`, edge);
      this.edgeLookup.set(`${edge.to}__${edge.from}`, edge);
    }

    // Filter out interior/door 'entrance' nodes and isolated nodes with no sidewalk/crosswalk edges
    const connectedIds = new Set<string>();
    for (const edge of this.graph.edges) {
      if (edge.isEntrance) continue;
      connectedIds.add(edge.from);
      connectedIds.add(edge.to);
    }
    this.validNodes = this.graph.nodeArray.filter(
      (n) => n.type !== 'entrance' && connectedIds.has(n.id)
    );

    this.initPool(maxPoolSize);
  }

  private nextRand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 0x100000000;
  }

  private initPool(maxPoolSize: number): void {
    const spawnPool = this.validNodes.filter(
      (n) => Math.abs(n.x) <= 64 && Math.abs(n.z) <= 64
    );
    const candidates = spawnPool.length > 0 ? spawnPool : this.validNodes;

    for (let i = 0; i < maxPoolSize; i++) {
      const preset = getCivilianPreset(i);
      const startNode = candidates[(i * 3 + 1) % candidates.length];
      const nextNodeId = this.pickNextNeighbor(startNode.id, startNode.id);
      const nextNode = this.graph.nodes.get(nextNodeId) ?? startNode;
      const heading = Math.atan2(nextNode.x - startNode.x, nextNode.z - startNode.z);

      this.agents.push({
        id: i,
        presetIndex: i,
        active: i < 12,
        x: startNode.x,
        y: startNode.y,
        z: startNode.z,
        vx: 0,
        vz: 0,
        heading,
        speed: 0,
        targetSpeed: preset.baseWalkSpeed,
        phaseOffset: preset.phaseOffset,
        movementState: 'WALK',
        crossingState: 'CONTINUE_WALKING',
        currentNodeId: startNode.id,
        prevNodeId: startNode.id,
        targetNodeId: nextNode.id,
        currentEdge: this.edgeLookup.get(`${startNode.id}__${nextNode.id}`) ?? null,
        waitTimer: 0,
        curbWaitTimer: 0,
        blockedByPlayer: false,
      });
    }
  }

  public setActiveBudget(count: number): void {
    const clamped = Math.max(0, Math.min(this.agents.length, count));
    for (let i = 0; i < this.agents.length; i++) {
      this.agents[i].active = i < clamped;
    }
  }

  private pickNextNeighbor(currentId: string, prevId: string, allowCrosswalk = true): string {
    const node = this.graph.nodes.get(currentId);
    if (!node || node.neighbors.length === 0) return currentId;

    const valid = node.neighbors.filter((nid) => {
      const n = this.graph.nodes.get(nid);
      const edge = this.edgeLookup.get(`${currentId}__${nid}`);
      return n && n.type !== 'entrance' && edge && (allowCrosswalk || !edge.isCrosswalk);
    });
    if (valid.length === 0) return currentId;

    const forward = valid.filter((nid) => nid !== prevId);
    const pool = forward.length > 0 ? forward : valid;
    const idx = Math.floor(this.nextRand() * pool.length);
    return pool[idx];
  }

  private isCrossingClear(
    fromNode: PedestrianNode,
    toNode: PedestrianNode,
    vehicles: readonly VehicleObstacle[]
  ): boolean {
    if (vehicles.length === 0) return true;
    const midX = (fromNode.x + toNode.x) * 0.5;
    const midZ = (fromNode.z + toNode.z) * 0.5;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const dx = v.x - midX;
      const dz = v.z - midZ;
      if (dx * dx + dz * dz < 14 * 14) {
        return false;
      }
    }
    return true;
  }

  /**
   * Advances all active civilian NPCs by `dt` seconds with:
   * - Crosswalk curb wait & safety check
   * - Spatial-grid O(1) NPC-to-NPC separation
   * - Player obstacle avoidance & slowdown within sidewalk corridor
   * - Smooth acceleration & yaw-rate-limited turning
   */
  public step(
    dt: number,
    playerX: number,
    playerZ: number,
    vehicles: readonly VehicleObstacle[] = []
  ): void {
    const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
    this.spatialGrid.clear();

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.active) {
        this.spatialGrid.insert(a.x, a.z, a);
      }
    }

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (!a.active) continue;

      const preset = getCivilianPreset(a.presetIndex);
      const fromNode = this.graph.nodes.get(a.currentNodeId);
      const toNode = this.graph.nodes.get(a.targetNodeId);
      if (!fromNode || !toNode) continue;

      // 1. Handle brief idle / arrival pauses
      if (a.waitTimer > 0) {
        a.waitTimer = Math.max(0, a.waitTimer - clampedDt);
        a.speed = Math.max(0, a.speed - 4.0 * clampedDt);
        a.vx = Math.sin(a.heading) * a.speed;
        a.vz = Math.cos(a.heading) * a.speed;
        a.movementState = a.blockedByPlayer ? 'WAIT' : 'IDLE';
        continue;
      }

      const isCrosswalk = Boolean(a.currentEdge?.isCrosswalk);

      // 2. Crosswalk curb-wait & vehicle safety state machine
      if (isCrosswalk && (a.crossingState === 'WAIT_AT_CURB' || a.crossingState === 'CHECK_CROSSING')) {
        a.curbWaitTimer += clampedDt;
        a.speed = Math.max(0, a.speed - 5.0 * clampedDt);
        a.vx = 0;
        a.vz = 0;
        a.movementState = 'WAIT';

        // Desired facing toward crosswalk destination while waiting
        const crossYaw = Math.atan2(toNode.x - a.x, toNode.z - a.z);
        const diff = wrapAngle(crossYaw - a.heading);
        a.heading = wrapAngle(a.heading + Math.sign(diff) * Math.min(Math.abs(diff), 4.5 * clampedDt));

        if (a.curbWaitTimer >= 0.45) {
          a.crossingState = 'CHECK_CROSSING';
          const clear = this.isCrossingClear(fromNode, toNode, vehicles);
          if (clear) {
            a.crossingState = 'CROSS_ROAD';
            a.curbWaitTimer = 0;
          } else if (a.curbWaitTimer >= 2.5) {
            // A timeout never grants permission to enter the road. Reroute only when
            // a connected sidewalk edge exists; otherwise keep waiting at the curb.
            const altId = this.pickNextNeighbor(a.currentNodeId, a.targetNodeId, false);
            const altEdge = altId !== a.currentNodeId
              ? this.edgeLookup.get(`${a.currentNodeId}__${altId}`)
              : undefined;
            if (altEdge && !altEdge.isCrosswalk) {
              a.targetNodeId = altId;
              a.currentEdge = altEdge;
              a.crossingState = 'CONTINUE_WALKING';
            } else {
              a.crossingState = 'WAIT_AT_CURB';
            }
            a.curbWaitTimer = 0;
          }
        }
        continue;
      }

      const dx = toNode.x - a.x;
      const dz = toNode.z - a.z;
      const distToTarget = Math.hypot(dx, dz);

      // 3. Waypoint arrival & next edge selection
      if (distToTarget < 0.45) {
        if (isCrosswalk && a.crossingState === 'CROSS_ROAD') {
          a.crossingState = 'EXIT_CROSSING';
        } else {
          a.crossingState = 'CONTINUE_WALKING';
        }

        const nextId = this.pickNextNeighbor(a.targetNodeId, a.currentNodeId);
        a.prevNodeId = a.currentNodeId;
        a.currentNodeId = a.targetNodeId;
        a.targetNodeId = nextId;
        a.currentEdge = this.edgeLookup.get(`${a.currentNodeId}__${nextId}`) ?? null;

        if (a.currentEdge?.isCrosswalk) {
          a.crossingState = 'WAIT_AT_CURB';
          a.curbWaitTimer = 0;
        } else if (this.nextRand() < 0.12) {
          a.waitTimer = 0.8 + this.nextRand() * 1.2;
          a.movementState = 'ARRIVED';
        }
        continue;
      }

      // 4. Desired direction & corridor-clamped obstacle avoidance (Player + nearby NPCs)
      let dirX = dx / distToTarget;
      let dirZ = dz / distToTarget;
      let desiredSpeed = isCrosswalk ? preset.baseWalkSpeed * 1.15 : preset.baseWalkSpeed;
      let avoiding = false;
      a.blockedByPlayer = false;

      // Player avoidance (within 2.6m)
      const pdx = a.x - playerX;
      const pdz = a.z - playerZ;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 2.4) {
        const toPlayerDot = pDist > 0.001
          ? (-pdx / pDist) * dirX + (-pdz / pDist) * dirZ
          : 1;
        if (toPlayerDot > 0.2) {
          avoiding = true;
          if (pDist < 1.05 || pDist <= 0.001) {
            // Player directly blocking sidewalk path: slow down / stop politely
            desiredSpeed = 0;
            a.blockedByPlayer = true;
          } else {
            desiredSpeed *= 0.65;
            // Steer laterally around player
            const sideSign = pdx * dirZ - pdz * dirX >= 0 ? 1 : -1;
            const lateralX = -dirZ * sideSign;
            const lateralZ = dirX * sideSign;
            dirX += lateralX * 0.65;
            dirZ += lateralZ * 0.65;
          }
        }
      }

      // Spatial-grid NPC-to-NPC separation (within 1.1m)
      const neighbors = this.spatialGrid.queryRadius(a.x, a.z, 2.0);
      for (let j = 0; j < neighbors.length; j++) {
        const other = neighbors[j];
        if (other.id === a.id) continue;
        const odx = a.x - other.x;
        const odz = a.z - other.z;
        const oDist = Math.hypot(odx, odz);
        if (oDist < 1.05 && oDist > 0.001) {
          const push = (1.05 - oDist) / 1.05;
          dirX += (odx / oDist) * push * 0.9;
          dirZ += (odz / oDist) * push * 0.9;
          avoiding = true;
        }
      }

      const dirLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= dirLen;
      dirZ /= dirLen;

      // 5. Smooth yaw-rate-limited turning & acceleration
      const targetYaw = Math.atan2(dirX, dirZ);
      const yawDiff = wrapAngle(targetYaw - a.heading);
      const maxTurn = 4.5 * clampedDt;
      a.heading = wrapAngle(a.heading + Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), maxTurn));

      // Reduce speed when turning sharply
      if (Math.abs(yawDiff) > 0.6) {
        desiredSpeed *= 0.55;
      }

      const accel = desiredSpeed > a.speed ? 3.2 : 4.8;
      if (a.speed < desiredSpeed) {
        a.speed = Math.min(desiredSpeed, a.speed + accel * clampedDt);
      } else {
        a.speed = Math.max(desiredSpeed, a.speed - accel * clampedDt);
      }

      a.vx = Math.sin(a.heading) * a.speed;
      a.vz = Math.cos(a.heading) * a.speed;

      let nextX = a.x + a.vx * clampedDt;
      let nextZ = a.z + a.vz * clampedDt;

      // 6. Clamp lateral drift strictly inside sidewalk/crosswalk corridor
      const edgeW = a.currentEdge?.corridorHalfWidth ?? 1.0;
      const segDx = toNode.x - fromNode.x;
      const segDz = toNode.z - fromNode.z;
      const segLenSq = segDx * segDx + segDz * segDz;
      if (segLenSq > 0.01) {
        const t = Math.max(0, Math.min(1, ((nextX - fromNode.x) * segDx + (nextZ - fromNode.z) * segDz) / segLenSq));
        const projX = fromNode.x + t * segDx;
        const projZ = fromNode.z + t * segDz;
        const latX = nextX - projX;
        const latZ = nextZ - projZ;
        const latDist = Math.hypot(latX, latZ);
        if (latDist > edgeW) {
          nextX = projX + (latX / latDist) * edgeW;
          nextZ = projZ + (latZ / latDist) * edgeW;
        }
      }

      a.x = nextX;
      a.z = nextZ;

      if (a.blockedByPlayer || a.speed < 0.08) {
        a.movementState = a.blockedByPlayer ? 'WAIT' : 'IDLE';
      } else if (isCrosswalk) {
        a.crossingState = 'CROSS_ROAD';
        a.movementState = 'CROSSING';
      } else if (avoiding) {
        a.movementState = 'AVOID_OBSTACLE';
      } else if (Math.abs(yawDiff) > 0.5) {
        a.movementState = 'TURN';
      } else if (a.speed > 1.42) {
        a.movementState = 'FAST_WALK';
      } else {
        a.movementState = 'WALK';
      }
    }
  }

  public getAreaAt(x: number, z: number): PedestrianNavArea {
    for (let i = 0; i < this.graph.edges.length; i++) {
      const e = this.graph.edges[i];
      if (e.isEntrance) continue;
      const a = this.graph.nodes.get(e.from);
      const b = this.graph.nodes.get(e.to);
      if (!a || !b) continue;
      const sdx = b.x - a.x;
      const sdz = b.z - a.z;
      const lenSq = sdx * sdx + sdz * sdz;
      if (lenSq < 0.001) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * sdx + (z - a.z) * sdz) / lenSq));
      const d = Math.hypot(x - (a.x + t * sdx), z - (a.z + t * sdz));
      if (d <= e.corridorHalfWidth) {
        return e.isCrosswalk ? 'CROSSWALK' : 'SIDEWALK';
      }
    }
    return 'VEHICLE_ROAD';
  }
}

import { getCityRoadNetwork } from '../WorldConfig';
import {
  BUILDING_ENTRANCE_REGISTRY,
  getBuildingEntrance,
} from '../buildings/entranceRegistry';
import { getDistrictFreeRoamNavigator } from '../avatar/districtFreeRoamNavigator';
import { buildPedestrianGraph, PedestrianGraph } from './pedestrianGraph';

export interface MinimapBuildingMarker {
  id: string;
  label: string;
  fullName: string;
  shortCode: string;
  center: [number, number];
  portal: [number, number];
  entrance: [number, number];
  approach: [number, number];
  interactionRadius: number;
  color: string;
  isEnterable: boolean;
}

export interface MinimapRouteResult {
  valid: boolean;
  error?: string;
  points: [number, number][];
  distanceMeters: number;
  usedGraph: boolean;
  destinationId?: string;
}

export function getMinimapBuildingMarkers(): MinimapBuildingMarker[] {
  return BUILDING_ENTRANCE_REGISTRY.map((entry) => ({
    id: entry.id,
    label: entry.shortName,
    fullName: entry.name,
    shortCode: entry.shortCode,
    center: [entry.center[0], entry.center[2]],
    portal: [entry.entranceApproachPosition[0], entry.entranceApproachPosition[2]],
    entrance: [entry.entranceWorldPosition[0], entry.entranceWorldPosition[2]],
    approach: [entry.entranceApproachPosition[0], entry.entranceApproachPosition[2]],
    interactionRadius: entry.interactionRadius,
    color: entry.color,
    isEnterable: entry.isEnterable,
  }));
}

let cachedGraph: PedestrianGraph | null = null;
export function getNavPedestrianGraph(): PedestrianGraph {
  if (!cachedGraph) {
    cachedGraph = buildPedestrianGraph(getCityRoadNetwork());
  }
  return cachedGraph;
}

/**
 * Find the nearest valid walkable graph node, preferring nodes with unobstructed
 * line-of-sight from (x, z) so the first leg never cuts through a building wall.
 */
function findNearestWalkableNodeId(
  graph: PedestrianGraph,
  x: number,
  z: number,
  allowEntranceForId?: string
): string | null {
  const nav = getDistrictFreeRoamNavigator(getCityRoadNetwork());
  let bestClearId: string | null = null;
  let bestClearDistSq = Infinity;
  let bestFallbackId: string | null = null;
  let bestFallbackDistSq = Infinity;

  for (let i = 0; i < graph.nodeArray.length; i++) {
    const n = graph.nodeArray[i];
    if (n.type === 'entrance' && n.landmarkId !== allowEntranceForId) continue;

    const dx = n.x - x;
    const dz = n.z - z;
    const dSq = dx * dx + dz * dz;

    if (dSq < bestFallbackDistSq) {
      bestFallbackDistSq = dSq;
      bestFallbackId = n.id;
    }
    if (dSq < bestClearDistSq && nav.isSegmentClear(x, z, n.x, n.z, 0.25)) {
      bestClearDistSq = dSq;
      bestClearId = n.id;
    }
  }
  return bestClearId ?? bestFallbackId;
}

function runPedestrianAStar(
  graph: PedestrianGraph,
  startId: string,
  goalId: string,
  targetLandmarkId?: string
): string[] | null {
  const startNode = graph.nodes.get(startId);
  const goalNode = graph.nodes.get(goalId);
  if (!startNode || !goalNode) return null;

  const openSet = new Set<string>([startId]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startId, 0]]);
  const fScore = new Map<string, number>([
    [startId, Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z)],
  ]);

  while (openSet.size > 0) {
    let currentId = '';
    let bestF = Infinity;
    openSet.forEach((id) => {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentId = id;
      }
    });

    if (currentId === goalId) {
      const nodeChain: string[] = [currentId];
      let cur = currentId;
      while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur)!;
        nodeChain.push(cur);
      }
      nodeChain.reverse();
      return nodeChain;
    }

    openSet.delete(currentId);
    const current = graph.nodes.get(currentId);
    if (!current) continue;

    for (let i = 0; i < current.neighbors.length; i++) {
      const nbId = current.neighbors[i];
      const nb = graph.nodes.get(nbId);
      if (!nb) continue;

      // Never route through another building's interior/door node
      if (nb.type === 'entrance' && nb.landmarkId !== targetLandmarkId) continue;

      const stepDist = Math.hypot(nb.x - current.x, nb.z - current.z);
      const tentativeG = (gScore.get(currentId) ?? Infinity) + stepDist;
      if (tentativeG < (gScore.get(nbId) ?? Infinity)) {
        cameFrom.set(nbId, currentId);
        gScore.set(nbId, tentativeG);
        fScore.set(nbId, tentativeG + Math.hypot(goalNode.x - nb.x, goalNode.z - nb.z));
        openSet.add(nbId);
      }
    }
  }

  return null;
}

function measurePolyline(pts: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return total;
}

/**
 * Entrance-aware pedestrian route generator using the shared Building Entrance Registry.
 * Always terminates at a validated walkable approach point inside the building door's interaction radius.
 */
export function computeBuildingEntranceRoute(
  startX: number,
  startZ: number,
  buildingId: string
): MinimapRouteResult {
  const entrance = getBuildingEntrance(buildingId);
  if (!entrance) {
    return {
      valid: false,
      error: `Unknown building destination: ${buildingId}`,
      points: [],
      distanceMeters: 0,
      usedGraph: false,
      destinationId: buildingId,
    };
  }

  const nav = getDistrictFreeRoamNavigator(getCityRoadNetwork());
  const ax = entrance.entranceApproachPosition[0];
  const az = entrance.entranceApproachPosition[2];
  const ex = entrance.entranceWorldPosition[0];
  const ez = entrance.entranceWorldPosition[2];

  // Validate that the entrance approach point is collision-free and within door interaction range
  if (nav.checkBuildingCollision(ax, az, 0.3)) {
    return {
      valid: false,
      error: `Entrance approach for ${entrance.shortName} is blocked`,
      points: [],
      distanceMeters: 0,
      usedGraph: false,
      destinationId: buildingId,
    };
  }
  const approachToDoor = Math.hypot(ex - ax, ez - az);
  if (approachToDoor > entrance.interactionRadius) {
    return {
      valid: false,
      error: `Entrance approach for ${entrance.shortName} exceeds interaction range`,
      points: [],
      distanceMeters: 0,
      usedGraph: false,
      destinationId: buildingId,
    };
  }

  // If player is already right beside the entrance approach with a clear path, route directly
  const directDist = Math.hypot(ax - startX, az - startZ);
  if (directDist <= 3.5 && nav.isSegmentClear(startX, startZ, ax, az, 0.25)) {
    const pts: [number, number][] = [
      [startX, startZ],
      [ax, az],
    ];
    return {
      valid: true,
      points: pts,
      distanceMeters: measurePolyline(pts),
      usedGraph: true,
      destinationId: buildingId,
    };
  }

  const graph = getNavPedestrianGraph();
  const startId = findNearestWalkableNodeId(graph, startX, startZ, buildingId);
  const goalId = `ped-${entrance.id}-approach`;

  if (!startId || !graph.nodes.has(goalId)) {
    return {
      valid: false,
      error: `Pedestrian graph missing entrance node for ${entrance.shortName}`,
      points: [],
      distanceMeters: 0,
      usedGraph: false,
      destinationId: buildingId,
    };
  }

  const chain = runPedestrianAStar(graph, startId, goalId, entrance.id);
  if (!chain || chain.length === 0) {
    return {
      valid: false,
      error: `No walkable route found to ${entrance.shortName}`,
      points: [],
      distanceMeters: 0,
      usedGraph: false,
      destinationId: buildingId,
    };
  }

  const pathPts: [number, number][] = [[startX, startZ]];
  for (let i = 0; i < chain.length; i++) {
    const node = graph.nodes.get(chain[i])!;
    // Avoid short zig-zag backtrack to node 0 when node 1 is already clearly reachable from player
    if (i === 0 && chain.length > 1) {
      const nextNode = graph.nodes.get(chain[1])!;
      const d0 = Math.hypot(node.x - startX, node.z - startZ);
      const d1 = Math.hypot(nextNode.x - startX, nextNode.z - startZ);
      const seg01 = Math.hypot(nextNode.x - node.x, nextNode.z - node.z);
      if (d0 < 1.2 || (d1 < seg01 + d0 && nav.isSegmentClear(startX, startZ, nextNode.x, nextNode.z, 0.25))) {
        continue;
      }
    }
    pathPts.push([node.x, node.z]);
  }

  return {
    valid: true,
    points: pathPts,
    distanceMeters: measurePolyline(pathPts),
    usedGraph: true,
    destinationId: buildingId,
  };
}

/**
 * Legacy coordinate-based wrapper (preserved for compatibility).
 */
export function computePedestrianWaypointRoute(
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number
): MinimapRouteResult {
  const matched = BUILDING_ENTRANCE_REGISTRY.find(
    (e) =>
      Math.hypot(e.entranceApproachPosition[0] - targetX, e.entranceApproachPosition[2] - targetZ) < 1.5 ||
      Math.hypot(e.entranceWorldPosition[0] - targetX, e.entranceWorldPosition[2] - targetZ) < 1.5
  );
  if (matched) {
    return computeBuildingEntranceRoute(startX, startZ, matched.id);
  }

  const graph = getNavPedestrianGraph();
  const startId = findNearestWalkableNodeId(graph, startX, startZ);
  const goalId = findNearestWalkableNodeId(graph, targetX, targetZ);
  if (!startId || !goalId) {
    return {
      valid: false,
      error: 'Destination is outside the pedestrian network',
      points: [],
      distanceMeters: 0,
      usedGraph: false,
    };
  }

  const chain = runPedestrianAStar(graph, startId, goalId);
  if (!chain) {
    return {
      valid: false,
      error: 'No walkable pedestrian path found',
      points: [],
      distanceMeters: 0,
      usedGraph: false,
    };
  }

  const pts: [number, number][] = [[startX, startZ]];
  for (const nid of chain) {
    const n = graph.nodes.get(nid)!;
    pts.push([n.x, n.z]);
  }
  pts.push([targetX, targetZ]);

  return {
    valid: true,
    points: pts,
    distanceMeters: measurePolyline(pts),
    usedGraph: true,
  };
}

/**
 * Minimum perpendicular distance from a 2D point to a polyline route.
 */
export function distancePointToRoute(px: number, pz: number, points: [number, number][]): number {
  if (points.length === 0) return Infinity;
  if (points.length === 1) return Math.hypot(px - points[0][0], pz - points[0][1]);

  let minDist = Infinity;
  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1][0];
    const az = points[i - 1][1];
    const bx = points[i][0];
    const bz = points[i][1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    let t = 0;
    if (lenSq > 1e-6) {
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    }
    const cx = ax + t * dx;
    const cz = az + t * dz;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

/**
 * Remaining walkable distance along the active route from the player's closest projection point.
 */
export function computeRemainingRouteDistance(
  px: number,
  pz: number,
  points: [number, number][]
): number {
  if (points.length < 2) return 0;

  let bestIdx = 1;
  let bestDist = Infinity;
  let bestProjX = points[0][0];
  let bestProjZ = points[0][1];

  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1][0];
    const az = points[i - 1][1];
    const bx = points[i][0];
    const bz = points[i][1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    let t = 0;
    if (lenSq > 1e-6) {
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    }
    const cx = ax + t * dx;
    const cz = az + t * dz;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
      bestProjX = cx;
      bestProjZ = cz;
    }
  }

  let remaining = Math.hypot(points[bestIdx][0] - bestProjX, points[bestIdx][1] - bestProjZ);
  for (let i = bestIdx + 1; i < points.length; i++) {
    remaining += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return remaining;
}

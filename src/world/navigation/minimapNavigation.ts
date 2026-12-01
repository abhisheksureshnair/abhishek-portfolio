import { getCityRoadNetwork } from '../WorldConfig';
import { CITY_LANDMARK_REGISTRY } from '../buildings/landmarkRegistry';
import { LANDMARK_PORTALS } from '../avatar/pedestrianNavigator';
import { buildPedestrianGraph, PedestrianGraph } from './pedestrianGraph';

export interface MinimapBuildingMarker {
  id: string;
  label: string;
  shortCode: string;
  center: [number, number];
  portal: [number, number];
  color: string;
}

export interface MinimapRouteResult {
  points: [number, number][];
  distanceMeters: number;
  usedGraph: boolean;
}

const MARKER_META: Record<string, { label: string; shortCode: string; color: string; center: [number, number] }> = {
  hq: {
    label: CITY_LANDMARK_REGISTRY.hq.displayName,
    shortCode: 'HQ',
    color: '#38bdf8',
    center: CITY_LANDMARK_REGISTRY.hq.center,
  },
  skills: {
    label: CITY_LANDMARK_REGISTRY.skills.displayName,
    shortCode: 'SK',
    color: '#10b981',
    center: CITY_LANDMARK_REGISTRY.skills.center,
  },
  innovation: {
    label: CITY_LANDMARK_REGISTRY.projects.displayName,
    shortCode: 'IN',
    color: '#00f0ff',
    center: CITY_LANDMARK_REGISTRY.projects.center,
  },
  career: {
    label: CITY_LANDMARK_REGISTRY.career.displayName,
    shortCode: 'CR',
    color: '#f59e0b',
    center: CITY_LANDMARK_REGISTRY.career.center,
  },
  about: {
    label: CITY_LANDMARK_REGISTRY.about.displayName,
    shortCode: 'AB',
    color: '#f97316',
    center: CITY_LANDMARK_REGISTRY.about.center,
  },
  contact: {
    label: CITY_LANDMARK_REGISTRY.contact.displayName,
    shortCode: 'CT',
    color: '#38bdf8',
    center: CITY_LANDMARK_REGISTRY.contact.center,
  },
  ai: {
    label: CITY_LANDMARK_REGISTRY.ai.displayName,
    shortCode: 'AI',
    color: '#a855f7',
    center: CITY_LANDMARK_REGISTRY.ai.center,
  },
  cloud: {
    label: 'Cloud Ecosystem Hub',
    shortCode: 'CL',
    color: '#22d3ee',
    center: [40, 40],
  },
};

export function getMinimapBuildingMarkers(): MinimapBuildingMarker[] {
  const markers: MinimapBuildingMarker[] = LANDMARK_PORTALS.map((portal) => {
    const meta = MARKER_META[portal.id] || {
      label: portal.name,
      shortCode: portal.id.slice(0, 2).toUpperCase(),
      color: '#38bdf8',
      center: [portal.portalX, portal.portalZ] as [number, number],
    };
    return {
      id: portal.id,
      label: meta.label,
      shortCode: meta.shortCode,
      center: meta.center,
      portal: [portal.portalX, portal.portalZ],
      color: meta.color,
    };
  });

  // Include Northwest Civic Plaza from the 3x3 district
  markers.push({
    id: 'civic-plaza',
    label: 'Northwest Civic Plaza',
    shortCode: 'CP',
    center: [-40, -40],
    portal: [-40, -28],
    color: '#eab308',
  });

  return markers;
}

let cachedGraph: PedestrianGraph | null = null;
function getPedGraph(): PedestrianGraph {
  if (!cachedGraph) {
    cachedGraph = buildPedestrianGraph(getCityRoadNetwork());
  }
  return cachedGraph;
}

function findNearestNodeId(graph: PedestrianGraph, x: number, z: number): string | null {
  let bestId: string | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < graph.nodeArray.length; i++) {
    const n = graph.nodeArray[i];
    const dx = n.x - x;
    const dz = n.z - z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestId = n.id;
    }
  }
  return bestId;
}

/**
 * Computes a pedestrian A* route along sidewalks, crosswalks, and building entrances.
 * Falls back to a direct directional waypoint if either endpoint is outside the graph.
 */
export function computePedestrianWaypointRoute(
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number
): MinimapRouteResult {
  const graph = getPedGraph();
  const startId = findNearestNodeId(graph, startX, startZ);
  const goalId = findNearestNodeId(graph, targetX, targetZ);

  if (!startId || !goalId) {
    const d = Math.hypot(targetX - startX, targetZ - startZ);
    return {
      points: [
        [startX, startZ],
        [targetX, targetZ],
      ],
      distanceMeters: d,
      usedGraph: false,
    };
  }

  const startNode = graph.nodes.get(startId)!;
  const goalNode = graph.nodes.get(goalId)!;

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
      const pathPts: [number, number][] = [[startX, startZ]];
      const nodeChain: string[] = [currentId];
      let cur = currentId;
      while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur)!;
        nodeChain.push(cur);
      }
      nodeChain.reverse();
      nodeChain.forEach((nid) => {
        const n = graph.nodes.get(nid)!;
        pathPts.push([n.x, n.z]);
      });
      pathPts.push([targetX, targetZ]);

      let totalDist = 0;
      for (let i = 1; i < pathPts.length; i++) {
        totalDist += Math.hypot(
          pathPts[i][0] - pathPts[i - 1][0],
          pathPts[i][1] - pathPts[i - 1][1]
        );
      }
      return {
        points: pathPts,
        distanceMeters: totalDist,
        usedGraph: true,
      };
    }

    openSet.delete(currentId);
    const current = graph.nodes.get(currentId);
    if (!current) continue;

    for (let i = 0; i < current.neighbors.length; i++) {
      const nbId = current.neighbors[i];
      const nb = graph.nodes.get(nbId);
      if (!nb) continue;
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

  const directDist = Math.hypot(targetX - startX, targetZ - startZ);
  return {
    points: [
      [startX, startZ],
      [targetX, targetZ],
    ],
    distanceMeters: directDist,
    usedGraph: false,
  };
}

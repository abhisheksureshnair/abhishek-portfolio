import { FullCityRoadNetwork } from './cityGridBuilder';
import { BUILDING_ENTRANCE_REGISTRY } from '../buildings/entranceRegistry';

export interface PedestrianNode {
  id: string;
  x: number;
  y: number;
  z: number;
  type: 'corner' | 'midblock' | 'crosswalk-end' | 'entrance' | 'approach' | 'walkway';
  blockId?: string;
  intersectionId?: string;
  landmarkId?: string;
  neighbors: string[];
}

export interface PedestrianEdge {
  id: string;
  from: string;
  to: string;
  distance: number;
  isCrosswalk: boolean;
  isEntrance?: boolean;
  landmarkId?: string;
  corridorHalfWidth: number;
}

export interface PedestrianGraph {
  nodes: Map<string, PedestrianNode>;
  nodeArray: PedestrianNode[];
  edges: PedestrianEdge[];
}

export function buildPedestrianGraph(network: FullCityRoadNetwork): PedestrianGraph {
  const nodes = new Map<string, PedestrianNode>();
  const edges: PedestrianEdge[] = [];

  const registerNode = (node: PedestrianNode) => {
    nodes.set(node.id, node);
  };

  const addEdge = (
    fromId: string,
    toId: string,
    isCrosswalk: boolean = false,
    isEntrance: boolean = false,
    landmarkId?: string,
    corridorHalfWidth: number = 1.0
  ) => {
    const fromNode = nodes.get(fromId);
    const toNode = nodes.get(toId);
    if (!fromNode || !toNode) return;

    if (!fromNode.neighbors.includes(toId)) fromNode.neighbors.push(toId);
    if (!toNode.neighbors.includes(fromId)) toNode.neighbors.push(fromId);

    const dx = toNode.x - fromNode.x;
    const dz = toNode.z - fromNode.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    const id = `pedge-${fromId}__${toId}`;

    edges.push({
      id,
      from: fromId,
      to: toId,
      distance,
      isCrosswalk,
      isEntrance,
      landmarkId,
      corridorHalfWidth,
    });
  };

  const y = 0.22; // Sidewalk elevation (above 0.20m concrete curb)
  const inset = 1.2; // Sidewalk center line inset from outer curb boundary

  // Map entrances by blockId so block perimeter edges automatically split at each entrance walkway
  const entrancesByBlock = new Map<string, typeof BUILDING_ENTRANCE_REGISTRY[number][]>();
  for (const entrance of BUILDING_ENTRANCE_REGISTRY) {
    const list = entrancesByBlock.get(entrance.blockId) || [];
    list.push(entrance);
    entrancesByBlock.set(entrance.blockId, list);
  }

  // 1. Generate 4 Corner Nodes for each City Block (along the sidewalk centerline)
  network.blocks.forEach((block) => {
    const b = block.sidewalkBoundary;
    const nwId = `ped-${block.id}-nw`;
    const neId = `ped-${block.id}-ne`;
    const seId = `ped-${block.id}-se`;
    const swId = `ped-${block.id}-sw`;

    registerNode({
      id: nwId,
      x: b.minX + inset,
      y,
      z: b.minZ + inset,
      type: 'corner',
      blockId: block.id,
      neighbors: [],
    });

    registerNode({
      id: neId,
      x: b.maxX - inset,
      y,
      z: b.minZ + inset,
      type: 'corner',
      blockId: block.id,
      neighbors: [],
    });

    registerNode({
      id: seId,
      x: b.maxX - inset,
      y,
      z: b.maxZ - inset,
      type: 'corner',
      blockId: block.id,
      neighbors: [],
    });

    registerNode({
      id: swId,
      x: b.minX + inset,
      y,
      z: b.maxZ - inset,
      type: 'corner',
      blockId: block.id,
      neighbors: [],
    });

    const blockEntrances = entrancesByBlock.get(block.id) || [];
    const northEnt = blockEntrances.find((e) => e.facingDirection === 'north');
    const eastEnt = blockEntrances.find((e) => e.facingDirection === 'east');
    const southEnt = blockEntrances.find((e) => e.facingDirection === 'south');
    const westEnt = blockEntrances.find((e) => e.facingDirection === 'west');

    if (!northEnt) addEdge(nwId, neId, false, false, undefined, 1.0);
    if (!eastEnt) addEdge(neId, seId, false, false, undefined, 1.0);
    if (!southEnt) addEdge(seId, swId, false, false, undefined, 1.0);
    if (!westEnt) addEdge(swId, nwId, false, false, undefined, 1.0);
  });

  // 2. Generate Authoritative Entrance Walkways, Approach Nodes & Door Nodes for ALL Registry Buildings
  for (const entrance of BUILDING_ENTRANCE_REGISTRY) {
    const walkwayId = `ped-${entrance.id}-walkway`;
    const approachId = `ped-${entrance.id}-approach`;
    const entranceId = `ped-${entrance.id}-entrance`;

    const [wx, wy, wz] = entrance.sidewalkNodePosition;
    const [ax, ay, az] = entrance.entranceApproachPosition;
    const [ex, ey, ez] = entrance.entranceWorldPosition;

    registerNode({
      id: walkwayId,
      x: wx,
      y: wy,
      z: wz,
      type: 'walkway',
      blockId: entrance.blockId,
      landmarkId: entrance.id,
      neighbors: [],
    });

    registerNode({
      id: approachId,
      x: ax,
      y: ay,
      z: az,
      type: 'approach',
      blockId: entrance.blockId,
      landmarkId: entrance.id,
      neighbors: [],
    });

    registerNode({
      id: entranceId,
      x: ex,
      y: ey,
      z: ez,
      type: 'entrance',
      blockId: entrance.blockId,
      landmarkId: entrance.id,
      neighbors: [],
    });

    // Connect sidewalk corners to the building's walkway node based on facing side
    if (entrance.facingDirection === 'south') {
      addEdge(`ped-${entrance.blockId}-sw`, walkwayId, false, false, undefined, 1.0);
      addEdge(walkwayId, `ped-${entrance.blockId}-se`, false, false, undefined, 1.0);
    } else if (entrance.facingDirection === 'north') {
      addEdge(`ped-${entrance.blockId}-nw`, walkwayId, false, false, undefined, 1.0);
      addEdge(walkwayId, `ped-${entrance.blockId}-ne`, false, false, undefined, 1.0);
    } else if (entrance.facingDirection === 'east') {
      addEdge(`ped-${entrance.blockId}-ne`, walkwayId, false, false, undefined, 1.0);
      addEdge(walkwayId, `ped-${entrance.blockId}-se`, false, false, undefined, 1.0);
    } else if (entrance.facingDirection === 'west') {
      addEdge(`ped-${entrance.blockId}-nw`, walkwayId, false, false, undefined, 1.0);
      addEdge(walkwayId, `ped-${entrance.blockId}-sw`, false, false, undefined, 1.0);
    }

    // Connect sidewalk walkway -> collision-free approach -> door threshold
    addEdge(walkwayId, approachId, false, true, entrance.id, 1.6);
    addEdge(approachId, entranceId, false, true, entrance.id, 1.4);
  }

  // 3. Generate Crosswalk Edges connecting adjacent blocks across streets
  // Horizontal crossings across North-South Avenues
  for (let r = 0; r < network.config.streetZs.length - 1; r++) {
    for (let c = 0; c < network.config.avenueXs.length - 2; c++) {
      const leftBlockId = `block-${r}-${c}`;
      const rightBlockId = `block-${r}-${c + 1}`;

      addEdge(`ped-${leftBlockId}-ne`, `ped-${rightBlockId}-nw`, true, false, undefined, 1.0);
      addEdge(`ped-${leftBlockId}-se`, `ped-${rightBlockId}-sw`, true, false, undefined, 1.0);
    }
  }

  // Vertical crossings across East-West Streets
  for (let r = 0; r < network.config.streetZs.length - 2; r++) {
    for (let c = 0; c < network.config.avenueXs.length - 1; c++) {
      const topBlockId = `block-${r}-${c}`;
      const bottomBlockId = `block-${r + 1}-${c}`;

      addEdge(`ped-${topBlockId}-sw`, `ped-${bottomBlockId}-nw`, true, false, undefined, 1.0);
      addEdge(`ped-${topBlockId}-se`, `ped-${bottomBlockId}-ne`, true, false, undefined, 1.0);
    }
  }

  return {
    nodes,
    nodeArray: Array.from(nodes.values()),
    edges,
  };
}

let cachedPedestrianGraph: PedestrianGraph | null = null;

export function getPedestrianGraph(network: FullCityRoadNetwork): PedestrianGraph {
  if (!cachedPedestrianGraph) {
    cachedPedestrianGraph = buildPedestrianGraph(network);
  }
  return cachedPedestrianGraph;
}

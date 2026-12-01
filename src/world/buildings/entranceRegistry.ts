export type CardinalDirection = 'north' | 'south' | 'east' | 'west';

export interface BuildingEntranceDefinition {
  id: string;
  registryKey: string;
  name: string;
  shortName: string;
  shortCode: string;
  subtitle: string;
  blockId: string;
  center: [number, number, number];
  rotationY: number;
  dimensions: [number, number];
  facingDirection: CardinalDirection;
  outwardNormal: [number, number];
  /** Exact 3D world position of the physical building entrance door threshold */
  entranceWorldPosition: [number, number, number];
  /** Collision-free walkable point directly in front of the door inside interaction radius */
  entranceApproachPosition: [number, number, number];
  /** Adjacent sidewalk node connecting the building entrance to the pedestrian graph */
  sidewalkNodePosition: [number, number, number];
  interactionRadius: number;
  color: string;
  isEnterable: boolean;
}

/**
 * Single Authoritative Shared Entrance & Building Registry
 *
 * Used by:
 * - Building entrance/exit interactions
 * - Minimap markers & waypoint selection
 * - Pedestrian graph & A* entrance routing
 * - Ground entrance indicators & debug overlays
 */
export const BUILDING_ENTRANCE_REGISTRY: readonly BuildingEntranceDefinition[] = [
  {
    id: 'hq',
    registryKey: 'hq',
    name: 'DEVELOPER HQ',
    shortName: 'Developer HQ',
    shortCode: 'HQ',
    subtitle: 'Signature Technology Campus & Full-Stack Citadel',
    blockId: 'block-1-1',
    center: [0.0, 0.0, 0.0],
    rotationY: 0,
    dimensions: [23.6, 23.6],
    facingDirection: 'south',
    outwardNormal: [0, 1],
    entranceWorldPosition: [0.0, 0.24, 9.9],
    entranceApproachPosition: [0.0, 0.24, 10.7],
    sidewalkNodePosition: [0.0, 0.22, 13.8],
    interactionRadius: 2.6,
    color: '#38bdf8',
    isEnterable: true,
  },
  {
    id: 'innovation',
    registryKey: 'projects',
    name: 'INNOVATION & PROJECTS CENTER',
    shortName: 'Innovation Center',
    shortCode: 'IN',
    subtitle: 'Interactive Software Engineering Hub',
    blockId: 'block-0-2',
    center: [40.0, 0.0, -40.0],
    rotationY: 0,
    dimensions: [23.6, 23.6],
    facingDirection: 'south',
    outwardNormal: [0, 1],
    entranceWorldPosition: [40.0, 0.24, -31.3],
    entranceApproachPosition: [40.0, 0.24, -29.8],
    sidewalkNodePosition: [40.0, 0.22, -26.2],
    interactionRadius: 2.6,
    color: '#a855f7',
    isEnterable: true,
  },
  {
    id: 'skills',
    registryKey: 'skills',
    name: 'SKILLS & TECHNOLOGY TOWER',
    shortName: 'Skills Tower',
    shortCode: 'SK',
    subtitle: 'Full-Stack Technical Monolith',
    blockId: 'block-1-0',
    center: [-40.0, 0.0, 0.0],
    rotationY: Math.PI / 2,
    dimensions: [23.6, 23.6],
    facingDirection: 'east',
    outwardNormal: [1, 0],
    entranceWorldPosition: [-31.1, 0.24, 0.0],
    entranceApproachPosition: [-29.6, 0.24, 0.0],
    sidewalkNodePosition: [-26.2, 0.22, 0.0],
    interactionRadius: 2.6,
    color: '#10b981',
    isEnterable: true,
  },
  {
    id: 'career',
    registryKey: 'career',
    name: 'CAREER & EXPERIENCE CENTER',
    shortName: 'Career Center',
    shortCode: 'CR',
    subtitle: 'Production Enterprise Milestones',
    blockId: 'block-1-2',
    center: [40.0, 0.0, 0.0],
    rotationY: -Math.PI / 2,
    dimensions: [23.6, 23.6],
    facingDirection: 'west',
    outwardNormal: [-1, 0],
    entranceWorldPosition: [32.2, 0.24, 0.0],
    entranceApproachPosition: [29.8, 0.24, 0.0],
    sidewalkNodePosition: [26.2, 0.22, 0.0],
    interactionRadius: 2.8,
    color: '#f59e0b',
    isEnterable: true,
  },
  {
    id: 'about',
    registryKey: 'about',
    name: 'ABOUT ME STUDIO',
    shortName: 'About Studio',
    shortCode: 'AB',
    subtitle: 'Developer Philosophy & Craftsmanship',
    blockId: 'block-0-1',
    center: [0.0, 0.0, -40.0],
    rotationY: 0,
    dimensions: [23.6, 23.6],
    facingDirection: 'south',
    outwardNormal: [0, 1],
    entranceWorldPosition: [0.0, 0.65, -31.1],
    entranceApproachPosition: [0.0, 0.65, -29.8],
    sidewalkNodePosition: [0.0, 0.22, -26.2],
    interactionRadius: 2.6,
    color: '#f97316',
    isEnterable: true,
  },
  {
    id: 'contact',
    registryKey: 'contact',
    name: 'CONTACT & COLLABORATION HUB',
    shortName: 'Contact Hub',
    shortCode: 'CT',
    subtitle: 'Direct Communication & Message Dispatch',
    blockId: 'block-2-0',
    center: [-40.0, 0.0, 40.0],
    rotationY: Math.PI,
    dimensions: [23.6, 23.6],
    facingDirection: 'north',
    outwardNormal: [0, -1],
    entranceWorldPosition: [-43.5, 0.24, 29.0],
    entranceApproachPosition: [-43.5, 0.24, 28.2],
    sidewalkNodePosition: [-43.5, 0.22, 26.2],
    interactionRadius: 2.6,
    color: '#0ea5e9',
    isEnterable: true,
  },
  {
    id: 'ai',
    registryKey: 'ai',
    name: 'AI RESEARCH & INNOVATION CENTER',
    shortName: 'AI Research Center',
    shortCode: 'AI',
    subtitle: 'Neural Intelligence & Multimodal Systems',
    blockId: 'block-2-1',
    center: [0.0, 0.0, 40.0],
    rotationY: Math.PI,
    dimensions: [23.6, 23.6],
    facingDirection: 'north',
    outwardNormal: [0, -1],
    entranceWorldPosition: [0.0, 0.48, 33.0],
    entranceApproachPosition: [0.0, 0.32, 31.0],
    sidewalkNodePosition: [0.0, 0.22, 26.2],
    interactionRadius: 2.8,
    color: '#8b5cf6',
    isEnterable: true,
  },
  {
    id: 'cloud',
    registryKey: 'cloud',
    name: 'CLOUD ECOSYSTEM HUB',
    shortName: 'Cloud Hub',
    shortCode: 'CL',
    subtitle: 'Connect • Build • Deploy',
    blockId: 'block-2-2',
    center: [40.0, 0.0, 40.0],
    rotationY: Math.PI,
    dimensions: [23.8, 23.8],
    facingDirection: 'north',
    outwardNormal: [0, -1],
    entranceWorldPosition: [40.0, 0.24, 30.4],
    entranceApproachPosition: [40.0, 0.24, 29.2],
    sidewalkNodePosition: [40.0, 0.22, 26.2],
    interactionRadius: 2.6,
    color: '#22d3ee',
    isEnterable: true,
  },
  {
    id: 'civic-plaza',
    registryKey: 'central-plaza',
    name: 'NORTHWEST CIVIC PLAZA',
    shortName: 'Civic Plaza',
    shortCode: 'CP',
    subtitle: 'Urban Commons, Fountains & Gardens',
    blockId: 'block-0-0',
    center: [-40.0, 0.0, -40.0],
    rotationY: 0,
    dimensions: [23.6, 23.6],
    facingDirection: 'south',
    outwardNormal: [0, 1],
    entranceWorldPosition: [-40.0, 0.24, -28.2],
    entranceApproachPosition: [-40.0, 0.24, -28.0],
    sidewalkNodePosition: [-40.0, 0.22, -26.2],
    interactionRadius: 2.6,
    color: '#eab308',
    isEnterable: false,
  },
] as const;

export const BUILDING_ENTRANCE_MAP: Record<string, BuildingEntranceDefinition> =
  Object.fromEntries(BUILDING_ENTRANCE_REGISTRY.map((entry) => [entry.id, entry]));

export function getBuildingEntrance(id: string | null | undefined): BuildingEntranceDefinition | undefined {
  if (!id) return undefined;
  return BUILDING_ENTRANCE_MAP[id];
}

export function getEnterableBuildingEntrances(): BuildingEntranceDefinition[] {
  return BUILDING_ENTRANCE_REGISTRY.filter((e) => e.isEnterable);
}

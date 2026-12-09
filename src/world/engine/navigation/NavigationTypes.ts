export type NavigationStatus = 'idle' | 'initializing' | 'ready' | 'fallback' | 'error';

export type NavigationBackend = 'recast' | 'graph-fallback';

export type NavigationZone = 'exterior' | 'hq_interior' | 'skills_interior';

export interface NavMeshBuildConfig {
  cs: number;
  ch: number;
  walkableSlopeAngle: number;
  walkableHeight: number;
  walkableClimb: number;
  walkableRadius: number;
  maxEdgeLen: number;
  maxSimplificationError: number;
  minRegionArea: number;
  mergeRegionArea: number;
  maxVertsPerPoly: number;
  detailSampleDist: number;
  detailSampleMaxError: number;
}

export interface NavPathResult {
  success: boolean;
  points: [number, number, number][];
  totalDistance: number;
  queryDurationMs: number;
  reason?: string;
}

export interface NavPortalConnection {
  id: string;
  buildingId: string;
  exteriorApproach: [number, number, number];
  interiorEntry: [number, number, number];
  hasInterior: boolean;
}

export interface NavigationTelemetry {
  backend: NavigationBackend;
  status: NavigationStatus;
  recastInitMs: number;
  navMeshGenMs: number;
  polygonCount: number;
  activeAgents: number;
  queryCount: number;
  avgQueryMs: number;
  failedQueries: number;
  errorMessage: string | null;
}

export interface PedestrianAgentSnapshot {
  id: number;
  position: [number, number, number];
  velocity: [number, number, number];
  target: [number, number, number] | null;
  state: 'walking' | 'waiting';
}

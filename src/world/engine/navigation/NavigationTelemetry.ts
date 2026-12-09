import { NavigationTelemetry } from './NavigationTypes';

export function createDefaultNavigationTelemetry(): NavigationTelemetry {
  return {
    backend: 'recast',
    status: 'idle',
    recastInitMs: 0,
    navMeshGenMs: 0,
    polygonCount: 0,
    activeAgents: 0,
    queryCount: 0,
    avgQueryMs: 0,
    failedQueries: 0,
    errorMessage: null,
  };
}

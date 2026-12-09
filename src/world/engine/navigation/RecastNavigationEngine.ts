import { init as initRecastWasm, NavMesh } from '@recast-navigation/core';
import { INavigationEngine } from './NavigationEngine';
import {
  buildExteriorNavMeshGeometry,
  buildHQInteriorNavMeshGeometry,
  buildSkillsInteriorNavMeshGeometry,
  generateZoneNavMesh,
  getBuildingPortalConnections,
} from './NavMeshBuilder';
import { NavMeshRegistry } from './NavMeshRegistry';
import { NavigationQueryService } from './NavigationQuery';
import { NavigationCrowdManager } from './NavigationAgent';
import {
  NavPathResult,
  NavPortalConnection,
  NavigationTelemetry,
  NavigationZone,
} from './NavigationTypes';

let cachedRecastInitPromise: Promise<void> | null = null;

/**
 * Loads the Recast Navigation WASM module once per runtime.
 * Uses @recast-navigation/wasm's default embedded wasm-compat build
 * so Next.js and Vercel require no COOP/COEP headers or .wasm asset routing.
 */
export async function loadRecastWasm(): Promise<void> {
  if (!cachedRecastInitPromise) {
    cachedRecastInitPromise = initRecastWasm();
  }
  return cachedRecastInitPromise;
}

export class RecastNavigationEngine implements INavigationEngine {
  private readonly registry = new NavMeshRegistry();
  private readonly queries = new Map<NavigationZone, NavigationQueryService>();
  private crowdManager: NavigationCrowdManager | null = null;
  private portals: NavPortalConnection[] = [];

  private initialized = false;
  private disposed = false;
  private navMeshBuilt = false;
  private recastInitMs = 0;
  private navMeshGenMs = 0;
  private errorMessage: string | null = null;

  public async init(): Promise<void> {
    if (this.initialized || this.disposed) return;

    const t0 = performance.now();
    try {
      await loadRecastWasm();
      if (this.disposed) return;
      this.initialized = true;
      this.recastInitMs = parseFloat((performance.now() - t0).toFixed(2));
    } catch (err) {
      this.errorMessage = err instanceof Error ? err.message : String(err);
      throw err;
    }
  }

  public buildWorldNavMesh(): void {
    if (!this.initialized || this.disposed || this.navMeshBuilt) return;

    const t0 = performance.now();

    // 1. Exterior District NavMesh
    const extGeo = buildExteriorNavMeshGeometry();
    const extNav = generateZoneNavMesh(extGeo, 0.35);
    this.registry.register('exterior', extNav);
    this.queries.set('exterior', new NavigationQueryService(extNav));
    this.crowdManager = new NavigationCrowdManager(extNav, 24, 0.35);

    // 2. HQ Interior NavMesh (real implemented interior)
    const hqGeo = buildHQInteriorNavMeshGeometry();
    const hqNav = generateZoneNavMesh(hqGeo, 0.25);
    this.registry.register('hq_interior', hqNav);
    this.queries.set('hq_interior', new NavigationQueryService(hqNav));

    // 3. Skills Tower Interior NavMesh (real implemented interior)
    const skillsGeo = buildSkillsInteriorNavMeshGeometry();
    const skillsNav = generateZoneNavMesh(skillsGeo, 0.25);
    this.registry.register('skills_interior', skillsNav);
    this.queries.set('skills_interior', new NavigationQueryService(skillsNav));

    // 4. Authoritative building portals
    this.portals = getBuildingPortalConnections();

    this.navMeshBuilt = true;
    this.navMeshGenMs = parseFloat((performance.now() - t0).toFixed(2));
  }

  public findPath(
    start: [number, number, number],
    end: [number, number, number],
    zone: NavigationZone = 'exterior'
  ): NavPathResult {
    const q = this.queries.get(zone);
    if (!q) {
      return {
        success: false,
        points: [],
        totalDistance: 0,
        queryDurationMs: 0,
        reason: 'NAVMESH_NOT_READY',
      };
    }
    return q.computePath(start, end);
  }

  public findNearestPoint(
    point: [number, number, number],
    zone: NavigationZone = 'exterior'
  ): [number, number, number] | null {
    return this.queries.get(zone)?.findNearestPoint(point) ?? null;
  }

  public isReachable(
    start: [number, number, number],
    end: [number, number, number],
    zone: NavigationZone = 'exterior'
  ): boolean {
    return this.queries.get(zone)?.isReachable(start, end) ?? false;
  }

  public getNavMesh(zone: NavigationZone = 'exterior'): NavMesh | null {
    return this.registry.get(zone)?.navMesh ?? null;
  }

  public getCrowdManager(): NavigationCrowdManager | null {
    return this.crowdManager;
  }

  public getPortals(): NavPortalConnection[] {
    return this.portals;
  }

  public getTelemetry(): NavigationTelemetry {
    let queryCount = 0;
    let totalMs = 0;
    let failedQueries = 0;
    for (const q of this.queries.values()) {
      const s = q.getStats();
      queryCount += s.queryCount;
      totalMs += s.avgQueryMs * s.queryCount;
      failedQueries += s.failedQueries;
    }

    return {
      backend: 'recast',
      status: this.errorMessage ? 'error' : this.navMeshBuilt ? 'ready' : this.initialized ? 'initializing' : 'idle',
      recastInitMs: this.recastInitMs,
      navMeshGenMs: this.navMeshGenMs,
      polygonCount: this.registry.getTotalPolygons(),
      activeAgents: this.crowdManager?.getAgentCount() ?? 0,
      queryCount,
      avgQueryMs: queryCount > 0 ? parseFloat((totalMs / queryCount).toFixed(3)) : 0,
      failedQueries,
      errorMessage: this.errorMessage,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.initialized = false;
    this.navMeshBuilt = false;

    if (this.crowdManager) {
      this.crowdManager.dispose();
      this.crowdManager = null;
    }
    for (const q of this.queries.values()) {
      q.dispose();
    }
    this.queries.clear();
    this.registry.dispose();
    this.portals = [];
  }
}

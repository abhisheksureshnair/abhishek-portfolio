import { NavMesh, NavMeshQuery } from '@recast-navigation/core';
import { NavPathResult } from './NavigationTypes';

/**
 * Reusable Recast NavMeshQuery wrapper with latency & failure tracking.
 */
export class NavigationQueryService {
  private readonly query: NavMeshQuery;
  private readonly halfExtents = { x: 4, y: 2, z: 4 };
  private queryCount = 0;
  private totalQueryMs = 0;
  private failedQueries = 0;

  constructor(navMesh: NavMesh) {
    this.query = new NavMeshQuery(navMesh);
  }

  public findNearestPoint(
    point: [number, number, number]
  ): [number, number, number] | null {
    const res = this.query.findClosestPoint(
      { x: point[0], y: point[1], z: point[2] },
      { halfExtents: this.halfExtents }
    );
    if (!res.success) return null;
    return [res.point.x, res.point.y, res.point.z];
  }

  public computePath(
    start: [number, number, number],
    end: [number, number, number]
  ): NavPathResult {
    const t0 = performance.now();
    this.queryCount++;

    const res = this.query.computePath(
      { x: start[0], y: start[1], z: start[2] },
      { x: end[0], y: end[1], z: end[2] },
      { halfExtents: this.halfExtents }
    );

    const queryDurationMs = parseFloat((performance.now() - t0).toFixed(3));
    this.totalQueryMs += queryDurationMs;

    if (!res.success || res.path.length === 0) {
      this.failedQueries++;
      return {
        success: false,
        points: [],
        totalDistance: 0,
        queryDurationMs,
        reason: 'NO_VALID_PATH',
      };
    }

    const points: [number, number, number][] = res.path.map((p) => [p.x, p.y, p.z]);
    let totalDistance = 0;
    for (let i = 1; i < points.length; i++) {
      totalDistance += Math.hypot(
        points[i][0] - points[i - 1][0],
        points[i][2] - points[i - 1][2]
      );
    }

    // Verify end point isn't disconnected (closest point on navmesh far from requested end)
    const last = points[points.length - 1];
    const endGap = Math.hypot(last[0] - end[0], last[2] - end[2]);
    if (endGap > 5.0) {
      this.failedQueries++;
      return {
        success: false,
        points: [],
        totalDistance: 0,
        queryDurationMs,
        reason: 'DESTINATION_UNREACHABLE',
      };
    }

    return {
      success: true,
      points,
      totalDistance: parseFloat(totalDistance.toFixed(2)),
      queryDurationMs,
    };
  }

  public isReachable(
    start: [number, number, number],
    end: [number, number, number]
  ): boolean {
    return this.computePath(start, end).success;
  }

  public getStats(): {
    queryCount: number;
    avgQueryMs: number;
    failedQueries: number;
  } {
    return {
      queryCount: this.queryCount,
      avgQueryMs:
        this.queryCount > 0
          ? parseFloat((this.totalQueryMs / this.queryCount).toFixed(3))
          : 0,
      failedQueries: this.failedQueries,
    };
  }

  public dispose(): void {
    this.query.destroy();
  }
}

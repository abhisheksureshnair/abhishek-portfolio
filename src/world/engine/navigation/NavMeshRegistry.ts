import type { NavMesh } from '@recast-navigation/core';
import { NavigationZone } from './NavigationTypes';

export interface RegisteredNavMesh {
  zone: NavigationZone;
  navMesh: NavMesh;
  polygonCount: number;
}

/**
 * Counts total valid polygons across all tiles in a Recast NavMesh.
 */
export function countNavMeshPolygons(navMesh: NavMesh): number {
  let total = 0;
  const maxTiles = navMesh.getMaxTiles();
  for (let i = 0; i < maxTiles; i++) {
    const tile = navMesh.getTile(i);
    if (!tile) continue;
    const header = tile.header();
    if (!header) continue;
    total += header.polyCount();
  }
  return total;
}

/**
 * Tracks active Recast NavMesh instances by zone and ensures clean WASM disposal.
 */
export class NavMeshRegistry {
  private readonly meshes = new Map<NavigationZone, RegisteredNavMesh>();

  public register(zone: NavigationZone, navMesh: NavMesh): RegisteredNavMesh {
    const existing = this.meshes.get(zone);
    if (existing) {
      existing.navMesh.destroy();
    }
    const entry: RegisteredNavMesh = {
      zone,
      navMesh,
      polygonCount: countNavMeshPolygons(navMesh),
    };
    this.meshes.set(zone, entry);
    return entry;
  }

  public get(zone: NavigationZone): RegisteredNavMesh | undefined {
    return this.meshes.get(zone);
  }

  public getTotalPolygons(): number {
    let sum = 0;
    for (const entry of this.meshes.values()) {
      sum += entry.polygonCount;
    }
    return sum;
  }

  public dispose(): void {
    for (const entry of this.meshes.values()) {
      entry.navMesh.destroy();
    }
    this.meshes.clear();
  }
}

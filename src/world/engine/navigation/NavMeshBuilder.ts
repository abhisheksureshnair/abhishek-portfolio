import { generateSoloNavMesh, type SoloNavMeshGeneratorConfig } from '@recast-navigation/generators';
import type { NavMesh } from '@recast-navigation/core';
import { getCityRoadNetwork } from '../../WorldConfig';
import { getDistrictFreeRoamNavigator } from '../../avatar/districtFreeRoamNavigator';
import { BUILDING_ENTRANCE_REGISTRY } from '../../buildings/entranceRegistry';
import { getAllCityParcels } from '../../layout/parcelGenerator';
import { EXPANDED_PLAYABLE_BOUNDS } from '../core/EngineConfig';
import { NavPortalConnection } from './NavigationTypes';

export interface RawNavGeometry {
  positions: Float32Array;
  indices: Uint32Array;
}

class GeometryAccumulator {
  private readonly pos: number[] = [];
  private readonly idx: number[] = [];

  public addWalkableQuad(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y: number
  ): void {
    const base = this.pos.length / 3;
    // CCW winding when viewed from +Y so normal points up (+Y)
    this.pos.push(
      minX, y, minZ,
      minX, y, maxZ,
      maxX, y, maxZ,
      maxX, y, minZ
    );
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /**
   * Adds an open-top vertical box wall (4 vertical sides, NO top cap)
   * so Recast carves out the obstacle without creating walkable polygons on top.
   */
  public addOpenTopBoxObstacle(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    yBottom: number,
    yTop: number
  ): void {
    const corners: [number, number][] = [
      [minX, minZ],
      [maxX, minZ],
      [maxX, maxZ],
      [minX, maxZ],
    ];
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = corners[i];
      const [x1, z1] = corners[(i + 1) % 4];
      const base = this.pos.length / 3;
      this.pos.push(
        x0, yBottom, z0,
        x1, yBottom, z1,
        x1, yTop, z1,
        x0, yTop, z0
      );
      // Both windings so Recast treats vertical wall as solid regardless of side
      this.idx.push(
        base, base + 1, base + 2,
        base, base + 2, base + 3,
        base, base + 2, base + 1,
        base, base + 3, base + 2
      );
    }
  }

  /**
   * Adds an open-top cylindrical obstacle wall (no top cap).
   */
  public addOpenTopCylinderObstacle(
    cx: number,
    cz: number,
    radius: number,
    yBottom: number,
    yTop: number,
    segments = 12
  ): void {
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * radius;
      const z0 = cz + Math.sin(a0) * radius;
      const x1 = cx + Math.cos(a1) * radius;
      const z1 = cz + Math.sin(a1) * radius;
      const base = this.pos.length / 3;
      this.pos.push(
        x0, yBottom, z0,
        x1, yBottom, z1,
        x1, yTop, z1,
        x0, yTop, z0
      );
      this.idx.push(
        base, base + 1, base + 2,
        base, base + 2, base + 3,
        base, base + 2, base + 1,
        base, base + 3, base + 2
      );
    }
  }

  public addWalkableDisc(
    cx: number,
    cz: number,
    radius: number,
    y: number,
    segments = 16
  ): void {
    const centerIdx = this.pos.length / 3;
    this.pos.push(cx, y, cz);
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      this.pos.push(cx + Math.cos(a) * radius, y, cz + Math.sin(a) * radius);
    }
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      this.idx.push(centerIdx, centerIdx + 1 + next, centerIdx + 1 + i);
    }
  }

  public build(): RawNavGeometry {
    return {
      positions: new Float32Array(this.pos),
      indices: new Uint32Array(this.idx),
    };
  }
}

/**
 * Recast voxelization config tuned to the player capsule:
 * - Radius: 0.35m (cs=0.35, walkableRadius=1 => 0.35m erosion)
 * - Height: 1.75m (ch=0.08, walkableHeight=22 => 1.76m)
 * - Step-up: 0.25m (walkableClimb=3 => 0.24m)
 * - Max slope: 45 deg
 */
export function getWorldNavMeshConfig(cellSize = 0.35): Partial<SoloNavMeshGeneratorConfig> {
  return {
    cs: cellSize,
    ch: 0.08,
    walkableSlopeAngle: 45,
    walkableHeight: 22,
    walkableClimb: 3,
    walkableRadius: Math.max(1, Math.round(0.35 / cellSize)),
    maxEdgeLen: 12,
    maxSimplificationError: 1.3,
    minRegionArea: 4,
    mergeRegionArea: 16,
    maxVertsPerPoly: 6,
    detailSampleDist: 6,
    detailSampleMaxError: 1,
  };
}

export function buildExteriorNavMeshGeometry(): RawNavGeometry {
  const network = getCityRoadNetwork();
  const nav = getDistrictFreeRoamNavigator(network);
  const acc = new GeometryAccumulator();

  // Walkable district ground plane aligned with expanded playable bounds (49 blocks: Central + Zone A)
  acc.addWalkableQuad(
    EXPANDED_PLAYABLE_BOUNDS.minX - nav.avatarRadius,
    EXPANDED_PLAYABLE_BOUNDS.maxX + nav.avatarRadius,
    EXPANDED_PLAYABLE_BOUNDS.minZ - nav.avatarRadius,
    EXPANDED_PLAYABLE_BOUNDS.maxZ + nav.avatarRadius,
    0.22
  );

  // Open-top obstacle walls aligned with Jolt central exterior colliders
  for (const box of nav.colliders) {
    acc.addOpenTopBoxObstacle(box.minX, box.maxX, box.minZ, box.maxZ, 0.22, 2.5);
  }
  for (const cyl of nav.circleColliders) {
    acc.addOpenTopCylinderObstacle(cyl.x, cyl.z, cyl.radius, 0.22, 2.5, 12);
  }

  // Open-top obstacle walls for Zone A parcels (matching streamed ChunkRegistry Jolt colliders)
  const zoneAParcels = getAllCityParcels(false);
  for (const parcel of zoneAParcels) {
    if (
      parcel.center[0] >= EXPANDED_PLAYABLE_BOUNDS.minX &&
      parcel.center[0] <= EXPANDED_PLAYABLE_BOUNDS.maxX &&
      parcel.center[1] >= EXPANDED_PLAYABLE_BOUNDS.minZ &&
      parcel.center[1] <= EXPANDED_PLAYABLE_BOUNDS.maxZ
    ) {
      acc.addOpenTopBoxObstacle(
        parcel.bounds.minX,
        parcel.bounds.maxX,
        parcel.bounds.minZ,
        parcel.bounds.maxZ,
        0.22,
        2.5
      );
    }
  }

  return acc.build();
}

export function buildHQInteriorNavMeshGeometry(): RawNavGeometry {
  const acc = new GeometryAccumulator();
  acc.addWalkableQuad(-7.75, 7.75, -0.95, 8.05, 0.22);
  // Central raised podium at [0, 3.8], radius 2.22m, y=0.28m
  acc.addWalkableDisc(0, 3.8, 2.22, 0.28, 16);

  // Interior obstacles
  acc.addOpenTopBoxObstacle(-2.8, 2.8, -0.95, -0.05, 0.22, 2.5);
  acc.addOpenTopBoxObstacle(6.2, 7.75, 0.4, 4.4, 0.22, 2.5);
  acc.addOpenTopCylinderObstacle(0, 8.6, 1.3, 0.22, 2.5, 12);
  acc.addOpenTopCylinderObstacle(-7.6, 4.5, 0.32, 0.22, 2.5, 8);
  acc.addOpenTopCylinderObstacle(7.6, 4.5, 0.32, 0.22, 2.5, 8);
  acc.addOpenTopCylinderObstacle(-5.6, 1.8, 0.65, 0.22, 2.5, 10);
  acc.addOpenTopCylinderObstacle(-6.0, 3.8, 0.65, 0.22, 2.5, 10);
  acc.addOpenTopCylinderObstacle(-5.6, 5.8, 0.65, 0.22, 2.5, 10);
  acc.addOpenTopCylinderObstacle(5.0, 5.7, 0.95, 0.22, 2.5, 10);

  return acc.build();
}

export function buildSkillsInteriorNavMeshGeometry(): RawNavGeometry {
  const acc = new GeometryAccumulator();
  acc.addWalkableQuad(-48.1, -31.9, -8.1, 8.1, 0.255);

  acc.addOpenTopBoxObstacle(-40.15, -39.85, -7.4, -5.0, 0.255, 2.5);
  acc.addOpenTopBoxObstacle(-40.15, -39.85, 5.0, 7.4, 0.255, 2.5);
  acc.addOpenTopBoxObstacle(-47.4, -45.0, -0.15, 0.15, 0.255, 2.5);
  acc.addOpenTopCylinderObstacle(-40.0, 0.0, 1.35, 0.255, 2.5, 12);
  acc.addOpenTopCylinderObstacle(-44.2, -4.4, 1.05, 0.255, 2.5, 10);
  acc.addOpenTopCylinderObstacle(-44.2, 4.4, 1.05, 0.255, 2.5, 10);
  acc.addOpenTopCylinderObstacle(-36.8, -4.6, 1.05, 0.255, 2.5, 10);
  acc.addOpenTopCylinderObstacle(-36.8, 4.6, 1.05, 0.255, 2.5, 10);

  return acc.build();
}

export function generateZoneNavMesh(
  geo: RawNavGeometry,
  cellSize = 0.35
): NavMesh {
  const result = generateSoloNavMesh(
    geo.positions,
    geo.indices,
    getWorldNavMeshConfig(cellSize)
  );
  if (!result.success) {
    const errMsg = (result as { error?: string }).error ?? 'unknown error';
    throw new Error(`Recast NavMesh generation failed: ${errMsg}`);
  }
  if (!result.navMesh) {
    throw new Error('Recast NavMesh generation succeeded without navMesh');
  }
  return result.navMesh;
}

/**
 * Authoritative portal connections between exterior district approaches and
 * buildings that have implemented walkable 3D interiors (HQ and Skills Tower).
 */
export function getBuildingPortalConnections(): NavPortalConnection[] {
  return BUILDING_ENTRANCE_REGISTRY.filter((e) => e.isEnterable).map((entry) => {
    const hasInterior = entry.id === 'hq' || entry.id === 'skills';
    const interiorEntry: [number, number, number] =
      entry.id === 'hq'
        ? [0, 0.28, 3.8]
        : entry.id === 'skills'
          ? [-37.2, 0.255, 0]
          : entry.entranceApproachPosition;

    return {
      id: `portal-${entry.id}`,
      buildingId: entry.id,
      exteriorApproach: entry.entranceApproachPosition,
      interiorEntry,
      hasInterior,
    };
  });
}

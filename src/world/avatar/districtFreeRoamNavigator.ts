import { FullCityRoadNetwork } from '../navigation/cityGridBuilder';
import { BUILDING_ENTRANCE_REGISTRY } from '../buildings/entranceRegistry';

export interface DistrictBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildingCollider {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface MovementConstraintResult {
  x: number;
  z: number;
  vx: number;
  vz: number;
  isBlocked: boolean;
  contactCount: number;
  colliderId: string | null;
  contactX: number;
  contactZ: number;
  normalX: number;
  normalZ: number;
}

export interface LandmarkPortal {
  id: string;
  name: string;
  subtitle: string;
  portalX: number;
  portalZ: number;
  interactionRadius: number;
}

/**
 * Lightweight 2D Uniform Spatial Grid for O(1) static collider lookups.
 * Zero per-frame allocations via pre-allocated epoch stamps and scratch buffers.
 */
class SpatialColliderGrid {
  private readonly cellSize = 10;
  private readonly origin = -75;
  private readonly gridDim = 15; // Covers [-75, +75]
  private readonly aabbCells: number[][];
  private readonly circleCells: number[][];
  private readonly aabbSeen: Uint32Array;
  private readonly circleSeen: Uint32Array;
  private queryEpoch = 1;

  public readonly queryAabbs: BuildingCollider[] = [];
  public readonly queryCircles: CircleCollider[] = [];

  constructor(
    private readonly aabbs: BuildingCollider[],
    private readonly circles: CircleCollider[]
  ) {
    const totalCells = this.gridDim * this.gridDim;
    this.aabbCells = Array.from({ length: totalCells }, () => []);
    this.circleCells = Array.from({ length: totalCells }, () => []);
    this.aabbSeen = new Uint32Array(aabbs.length);
    this.circleSeen = new Uint32Array(circles.length);

    for (let i = 0; i < aabbs.length; i++) {
      const c = aabbs[i];
      const cx0 = this.toCell(c.minX - 0.5);
      const cx1 = this.toCell(c.maxX + 0.5);
      const cz0 = this.toCell(c.minZ - 0.5);
      const cz1 = this.toCell(c.maxZ + 0.5);
      for (let gz = cz0; gz <= cz1; gz++) {
        for (let gx = cx0; gx <= cx1; gx++) {
          this.aabbCells[gz * this.gridDim + gx].push(i);
        }
      }
    }

    for (let i = 0; i < circles.length; i++) {
      const cc = circles[i];
      const pad = cc.radius + 0.5;
      const cx0 = this.toCell(cc.x - pad);
      const cx1 = this.toCell(cc.x + pad);
      const cz0 = this.toCell(cc.z - pad);
      const cz1 = this.toCell(cc.z + pad);
      for (let gz = cz0; gz <= cz1; gz++) {
        for (let gx = cx0; gx <= cx1; gx++) {
          this.circleCells[gz * this.gridDim + gx].push(i);
        }
      }
    }
  }

  private toCell(val: number): number {
    const idx = Math.floor((val - this.origin) / this.cellSize);
    return idx < 0 ? 0 : idx >= this.gridDim ? this.gridDim - 1 : idx;
  }

  public queryBox(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.queryAabbs.length = 0;
    this.queryCircles.length = 0;
    this.queryEpoch += 1;
    if (this.queryEpoch >= 0xfffffff0) {
      this.aabbSeen.fill(0);
      this.circleSeen.fill(0);
      this.queryEpoch = 1;
    }
    const epoch = this.queryEpoch;

    const cx0 = this.toCell(minX);
    const cx1 = this.toCell(maxX);
    const cz0 = this.toCell(minZ);
    const cz1 = this.toCell(maxZ);

    for (let gz = cz0; gz <= cz1; gz++) {
      const rowOffset = gz * this.gridDim;
      for (let gx = cx0; gx <= cx1; gx++) {
        const cellIdx = rowOffset + gx;
        const aList = this.aabbCells[cellIdx];
        for (let k = 0; k < aList.length; k++) {
          const idx = aList[k];
          if (this.aabbSeen[idx] !== epoch) {
            this.aabbSeen[idx] = epoch;
            this.queryAabbs.push(this.aabbs[idx]);
          }
        }
        const cList = this.circleCells[cellIdx];
        for (let k = 0; k < cList.length; k++) {
          const idx = cList[k];
          if (this.circleSeen[idx] !== epoch) {
            this.circleSeen[idx] = epoch;
            this.queryCircles.push(this.circles[idx]);
          }
        }
      }
    }
  }
}

export class DistrictFreeRoamNavigator {
  public bounds: DistrictBounds;
  public colliders: BuildingCollider[] = [];
  public circleColliders: CircleCollider[] = [];
  public portals: LandmarkPortal[] = [];
  public readonly avatarRadius = 0.35; // 35cm character capsule radius
  public readonly avatarHeight = 1.75; // 1.75m character capsule height
  public readonly maxStepUpHeight = 0.25;

  private exteriorGrid!: SpatialColliderGrid;
  private hqInteriorGrid!: SpatialColliderGrid;
  private skillsInteriorGrid!: SpatialColliderGrid;

  constructor(network: FullCityRoadNetwork) {
    const config = network.config;
    const minAvenueX = Math.min(...config.avenueXs); // -60.0
    const maxAvenueX = Math.max(...config.avenueXs); // +60.0
    const minStreetZ = Math.min(...config.streetZs); // -60.0
    const maxStreetZ = Math.max(...config.streetZs); // +60.0
    const halfRoad = config.roadWidth / 2; // 5.0m
    const sidewalkWidth = 2.4; // 2.4m

    this.bounds = {
      minX: minAvenueX - halfRoad - sidewalkWidth + this.avatarRadius, // -67.05m
      maxX: maxAvenueX + halfRoad + sidewalkWidth - this.avatarRadius, // +67.05m
      minZ: minStreetZ - halfRoad - sidewalkWidth + this.avatarRadius, // -67.05m
      maxZ: maxStreetZ + halfRoad + sidewalkWidth - this.avatarRadius, // +67.05m
    };

    this.initBuildingColliders();
    this.initLandmarkPortals();

    this.exteriorGrid = new SpatialColliderGrid(this.colliders, this.circleColliders);
    this.hqInteriorGrid = new SpatialColliderGrid(
      DistrictFreeRoamNavigator.HQ_INTERIOR_AABBS,
      DistrictFreeRoamNavigator.HQ_INTERIOR_CIRCLES
    );
    this.skillsInteriorGrid = new SpatialColliderGrid(
      DistrictFreeRoamNavigator.SKILLS_INTERIOR_AABBS,
      DistrictFreeRoamNavigator.SKILLS_INTERIOR_CIRCLES
    );
  }

  /**
   * Initialize accurate 2D AABB and Circle colliders matching actual visible 3D meshes.
   * Excludes thin decorative decals, LED floor strips, and non-blocking visual trim.
   */
  private initBuildingColliders() {
    this.colliders = [
      // 1. Developer HQ (block-1-1, center [0, 0])
      { id: 'hq-tower-lobby', name: 'Developer HQ Tower & Lobby', minX: -10.05, maxX: 11.05, minZ: -11.05, maxZ: 8.55 },
      { id: 'hq-west-wing', name: 'Developer HQ West Wing', minX: -11.05, maxX: -10.05, minZ: -11.05, maxZ: 2.05 },
      { id: 'hq-portal-left', name: 'HQ West Portal Pylon', minX: -4.4, maxX: -3.6, minZ: 8.55, maxZ: 9.0 },
      { id: 'hq-portal-right', name: 'HQ East Portal Pylon', minX: 3.6, maxX: 4.4, minZ: 8.55, maxZ: 9.0 },
      { id: 'hq-reflecting-pool', name: 'HQ Water Mirror', minX: -11.0, maxX: -4.4, minZ: 8.55, maxZ: 11.2 },
      { id: 'hq-directory', name: 'HQ Directory Board', minX: 4.04, maxX: 4.96, minZ: 10.62, maxZ: 11.0 },
      { id: 'hq-monument', name: 'HQ Monument Sign', minX: 6.0, maxX: 9.0, minZ: 10.2, maxZ: 11.0 },

      // 2. Innovation & Projects Center (block-0-2, center [40, -40])
      // South entrance at [40.0, -31.3] is wide open between X=35.8 and X=44.2
      { id: 'innovation-main', name: 'Innovation Center Core', minX: 29.4, maxX: 50.6, minZ: -49.6, maxZ: -31.4 },
      { id: 'innovation-portal-left', name: 'Innovation Portal West Pylon', minX: 36.05, maxX: 36.75, minZ: -31.4, maxZ: -31.05 },
      { id: 'innovation-portal-right', name: 'Innovation Portal East Pylon', minX: 43.25, maxX: 43.95, minZ: -31.4, maxZ: -31.05 },
      { id: 'innovation-pool', name: 'Innovation Reflecting Pool', minX: 29.2, maxX: 35.8, minZ: -31.4, maxZ: -28.8 },
      { id: 'innovation-planter', name: 'Innovation East Planter', minX: 44.2, maxX: 50.8, minZ: -31.4, maxZ: -28.8 },

      // 3. Skills & Technology Tower (block-1-0, center [-40, 0])
      // East entrance at [-31.1, 0] is open between Z=-4.2 and Z=4.2
      { id: 'skills-main', name: 'Skills Tower Core', minX: -49.25, maxX: -31.4, minZ: -9.25, maxZ: 9.25 },
      { id: 'skills-portal-north', name: 'Skills Portal North Pier', minX: -31.4, maxX: -30.9, minZ: -4.6, maxZ: -3.8 },
      { id: 'skills-portal-south', name: 'Skills Portal South Pier', minX: -31.4, maxX: -30.9, minZ: 3.8, maxZ: 4.6 },
      { id: 'skills-planter-north', name: 'Skills North Planter', minX: -31.4, maxX: -28.8, minZ: -10.8, maxZ: -4.2 },
      { id: 'skills-planter-south', name: 'Skills South Planter', minX: -31.4, maxX: -28.8, minZ: 4.2, maxZ: 10.8 },
      { id: 'skills-directory', name: 'Skills Directory Board', minX: -29.4, maxX: -29.0, minZ: -4.96, maxZ: -4.04 },

      // 4. Career & Experience Center (block-1-2, center [40, 0])
      // West entrance at [32.2, 0]
      { id: 'career-main', name: 'Career Center Core', minX: 33.4, maxX: 46.6, minZ: -11.2, maxZ: 11.2 },
      { id: 'career-planter-north', name: 'Career North Planter', minX: 29.2, maxX: 32.8, minZ: -10.9, maxZ: -4.7 },
      { id: 'career-planter-south', name: 'Career South Planter', minX: 29.2, maxX: 32.8, minZ: 4.7, maxZ: 10.9 },
      { id: 'career-directory', name: 'Career Directory Board', minX: 29.0, maxX: 29.4, minZ: 4.34, maxZ: 5.26 },

      // 5. About Me Studio (block-0-1, center [0, -40])
      // South terrace steps open at X in [-3.6, 3.6] up to doors at Z=-31.1
      { id: 'about-main', name: 'About Studio Gallery', minX: -9.5, maxX: 9.5, minZ: -49.0, maxZ: -31.2 },
      { id: 'about-guardrail-sw', name: 'About South-West Guardrail', minX: -10.6, maxX: -3.8, minZ: -29.25, maxZ: -28.95 },
      { id: 'about-guardrail-se', name: 'About South-East Guardrail', minX: 3.8, maxX: 10.6, minZ: -29.25, maxZ: -28.95 },
      { id: 'about-guardrail-west', name: 'About West Guardrail', minX: -11.05, maxX: -10.75, minZ: -50.6, maxZ: -29.1 },
      { id: 'about-guardrail-east', name: 'About East Guardrail', minX: 10.75, maxX: 11.05, minZ: -50.6, maxZ: -29.1 },
      { id: 'about-directory', name: 'About Directory Board', minX: 6.04, maxX: 6.96, minZ: -28.38, maxZ: -28.02 },

      // 6. Contact & Collaboration Hub (block-2-0, center [-40, 40])
      // Curved main building is modeled as a CircleCollider below; pool occupies right forecourt
      { id: 'contact-pool', name: 'Contact Reflecting Pool', minX: -39.7, maxX: -29.9, minZ: 28.2, maxZ: 33.4 },
      { id: 'contact-directory', name: 'Contact Directory Board', minX: -33.0, maxX: -32.0, minZ: 29.1, maxZ: 29.7 },

      // 7. AI Research & Innovation Center (block-2-1, center [0, 40])
      { id: 'ai-east-wing', name: 'AI East Monolith', minX: 3.4, maxX: 10.2, minZ: 33.5, maxZ: 47.5 },
      { id: 'ai-center-atrium', name: 'AI Center Atrium', minX: -3.3, maxX: 3.3, minZ: 33.0, maxZ: 45.0 },
      { id: 'ai-west-wing', name: 'AI West Wing', minX: -10.2, maxX: -3.4, minZ: 34.0, maxZ: 47.0 },
      { id: 'ai-planter', name: 'AI Forecourt Planter', minX: 4.9, maxX: 8.1, minZ: 29.2, maxZ: 31.6 },
      { id: 'ai-directory', name: 'AI Directory Board', minX: 3.54, maxX: 4.46, minZ: 29.0, maxZ: 29.4 },

      // 8. Northwest Civic Plaza (block-0-0, center [-40, -40])
      { id: 'plaza-dir-south', name: 'Civic Plaza South Plinth', minX: -41.1, maxX: -38.9, minZ: -30.4, maxZ: -30.0 },
      { id: 'plaza-dir-east', name: 'Civic Plaza East Plinth', minX: -30.4, maxX: -30.0, minZ: -41.1, maxZ: -38.9 },

      // 9. Cloud Ecosystem Hub (block-2-2, center [40, 40])
      { id: 'cloud-main', name: 'Cloud Hub Core', minX: 31.9, maxX: 48.1, minZ: 30.4, maxZ: 50.8 },
      { id: 'cloud-directory', name: 'Cloud Directory Board', minX: 47.04, maxX: 47.96, minZ: 28.2, maxZ: 28.6 },
    ];

    const circles: CircleCollider[] = [
      // HQ revolving door drum at [0, 8.6]
      { id: 'hq-revolving-drum', name: 'HQ Revolving Door', x: 0, z: 8.6, radius: 1.32 },
      // Career revolving door drum at [33.5, 0]
      { id: 'career-revolving-drum', name: 'Career Revolving Door', x: 33.5, z: 0, radius: 1.32 },
      // Contact Hub curved main tower & north revolving door
      { id: 'contact-main-cylinder', name: 'Contact Hub Tower', x: -40.0, z: 40.0, radius: 10.2 },
      { id: 'contact-revolving-door', name: 'Contact Revolving Door', x: -43.5, z: 30.4, radius: 1.45 },
      // AI Research circular pool
      { id: 'ai-pool', name: 'AI Reflecting Pool', x: -6.8, z: 31.0, radius: 2.52 },
      // Civic Plaza circular fountain
      { id: 'plaza-fountain', name: 'Civic Plaza Fountain', x: -40.0, z: -40.0, radius: 3.8 },
      // Cloud Hub tree planters & viaduct pilotis columns
      // Note: viaduct column 1 sits inside cloud-tree-nw footprint so it is omitted to avoid nested pinch seams.
      { id: 'cloud-tree-nw', name: 'Cloud NW Planter Tree', x: 31.2, z: 31.5, radius: 2.35 },
      { id: 'cloud-tree-east', name: 'Cloud East Planter Tree', x: 49.0, z: 35.5, radius: 2.15 },
      { id: 'cloud-viaduct-col-2', name: 'Cloud Viaduct Column 2', x: 31.5, z: 37.5, radius: 0.32 },
      { id: 'cloud-viaduct-col-3', name: 'Cloud Viaduct Column 3', x: 31.5, z: 42.5, radius: 0.32 },
    ];

    // Forecourt entrance bollards flanking open entrance gaps (exclude edge bollards hugging pools/planters to prevent narrow-gap traps)
    [-2.5, 2.5].forEach((bx) => {
      circles.push({ id: `hq-bollard-${bx}`, name: 'HQ Bollard', x: bx, z: 11.6, radius: 0.1 });
      circles.push({ id: `inno-bollard-${bx}`, name: 'Innovation Bollard', x: 40 + bx, z: -28.4, radius: 0.1 });
    });
    [-2.5, 2.5].forEach((bz) => {
      circles.push({ id: `skills-bollard-${bz}`, name: 'Skills Bollard', x: -28.4, z: bz, radius: 0.1 });
      circles.push({ id: `career-bollard-${bz}`, name: 'Career Bollard', x: 28.5, z: bz, radius: 0.1 });
    });

    this.circleColliders = circles;
  }

  /**
   * Derive entrance portals directly from the Single Authoritative Building Entrance Registry.
   */
  private initLandmarkPortals() {
    this.portals = BUILDING_ENTRANCE_REGISTRY.filter((entry) => entry.isEnterable).map((entry) => ({
      id: entry.id,
      name: entry.name,
      subtitle: entry.subtitle,
      portalX: entry.entranceApproachPosition[0],
      portalZ: entry.entranceApproachPosition[2],
      interactionRadius: entry.interactionRadius,
    }));
  }

  public isPointInsideDistrict(x: number, z: number): boolean {
    return (
      x >= this.bounds.minX &&
      x <= this.bounds.maxX &&
      z >= this.bounds.minZ &&
      z <= this.bounds.maxZ
    );
  }

  /**
   * Fast spatial-grid check if a capsule (radius avatarRadius) overlaps any solid collider.
   */
  public checkBuildingCollision(x: number, z: number, radius: number = this.avatarRadius): boolean {
    this.exteriorGrid.queryBox(x - radius, x + radius, z - radius, z + radius);
    const aabbs = this.exteriorGrid.queryAabbs;
    const circles = this.exteriorGrid.queryCircles;
    const rSq = radius * radius;

    for (let i = 0; i < aabbs.length; i++) {
      const c = aabbs[i];
      const closestX = Math.max(c.minX, Math.min(x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < rSq) return true;
    }

    for (let i = 0; i < circles.length; i++) {
      const cc = circles[i];
      const minDist = cc.radius + radius;
      const dx = x - cc.x;
      const dz = z - cc.z;
      if (dx * dx + dz * dz < minDist * minDist) return true;
    }
    return false;
  }

  /**
   * Check whether a 2D straight line segment between two points avoids all building colliders.
   */
  public isSegmentClear(ax: number, az: number, bx: number, bz: number, clearance: number = 0.2): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    const samples = Math.max(2, Math.ceil(dist / 0.75));
    for (let i = 1; i < samples; i++) {
      const t = i / samples;
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      if (this.checkBuildingCollision(px, pz, clearance)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Smooth walkable ground surface elevation (handles roads, curbs, plinths, and entrance steps).
   */
  public getGroundElevation(x: number, z: number): number {
    // 1. Check central 3x3 blocks (centers at -40, 0, +40; outer sidewalk [-15, 15], plinth [-11.8, 11.8])
    const blockCenters = [-40, 0, 40];
    let blockCx = NaN;
    let blockCz = NaN;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(x - blockCenters[i]) <= 15.0) blockCx = blockCenters[i];
      if (Math.abs(z - blockCenters[i]) <= 15.0) blockCz = blockCenters[i];
    }

    if (!Number.isNaN(blockCx) && !Number.isNaN(blockCz)) {
      const lx = x - blockCx;
      const lz = z - blockCz;

      // About Studio [0, -40]: raised terrace (0.65m) and South steps
      if (blockCx === 0 && blockCz === -40) {
        if (Math.abs(lx) <= 11.2 && Math.abs(lz) <= 11.2) {
          return 0.65;
        }
        if (Math.abs(lx) <= 3.6 && lz > 11.2 && lz <= 12.25) {
          const t = Math.max(0, Math.min(1, (12.25 - lz) / 1.05));
          return 0.24 + t * (0.65 - 0.24);
        }
      }

      // AI Research [0, 40]: monumental North steps
      if (blockCx === 0 && blockCz === 40) {
        if (Math.abs(lx) <= 4.3 && lz >= -10.0 && lz <= -8.0) {
          const t = Math.max(0, Math.min(1, (lz - -10.0) / 2.0));
          return 0.24 + t * 0.24;
        }
      }

      // Building plinth surface
      if (Math.abs(lx) <= 11.8 && Math.abs(lz) <= 11.8) {
        return 0.24;
      }

      // Sidewalk surface
      return 0.20;
    }

    // 2. Outer perimeter sidewalks outside [-65, 65]
    if (Math.abs(x) >= 65.0 || Math.abs(z) >= 65.0) {
      return 0.20;
    }

    // 3. Asphalt roads and intersections
    return 0.02;
  }

  /**
   * Depenetrate a stuck capsule outward to the nearest non-overlapping point.
   */
  public depenetratePosition(x: number, z: number): { x: number; z: number; moved: boolean } {
    const res = this.resolveCapsuleMovement(x, z, 0, 0, 0.016, this.exteriorGrid, this.bounds);
    return {
      x: res.x,
      z: res.z,
      moved: Math.hypot(res.x - x, res.z - z) > 0.001,
    };
  }

  /**
   * Swept sub-stepped capsule solver with iterative multi-contact resolution & tangent velocity projection.
   */
  private resolveCapsuleMovement(
    currentX: number,
    currentZ: number,
    desiredVx: number,
    desiredVz: number,
    dt: number,
    grid: SpatialColliderGrid,
    bounds: DistrictBounds
  ): MovementConstraintResult {
    let x = currentX;
    let z = currentZ;
    let vx = desiredVx;
    let vz = desiredVz;

    const totalDx = vx * dt;
    const totalDz = vz * dt;
    const totalDist = Math.hypot(totalDx, totalDz);

    // Sub-step every <= 0.06m so sprinting at 5+ m/s never tunnels past thin features or corners
    const maxStepDist = 0.06;
    const numSteps = Math.max(1, Math.min(12, Math.ceil(totalDist / maxStepDist)));
    const subDt = dt / numSteps;
    const r = this.avatarRadius;
    const rSq = r * r;

    let isBlocked = false;
    let contactCount = 0;
    let colliderId: string | null = null;
    let contactX = x;
    let contactZ = z;
    let normalX = 0;
    let normalZ = 0;

    // Query spatial grid once for the entire swept movement envelope (plus safety margin)
    const minEnvX = Math.min(x, x + totalDx) - r - 0.5;
    const maxEnvX = Math.max(x, x + totalDx) + r + 0.5;
    const minEnvZ = Math.min(z, z + totalDz) - r - 0.5;
    const maxEnvZ = Math.max(z, z + totalDz) + r + 0.5;
    grid.queryBox(minEnvX, maxEnvX, minEnvZ, maxEnvZ);
    const aabbs = grid.queryAabbs;
    const circles = grid.queryCircles;

    for (let s = 0; s < numSteps; s++) {
      x += vx * subDt;
      z += vz * subDt;

      let prevNx = 0;
      let prevNz = 0;
      let hasPrevNormal = false;

      // Multi-contact iterative projection (up to 6 passes, early-exit when clear)
      for (let iter = 0; iter < 6; iter++) {
        let maxPen = 0;

        // 1. Capsule vs AABB colliders
        for (let i = 0; i < aabbs.length; i++) {
          const c = aabbs[i];
          const closestX = Math.max(c.minX, Math.min(x, c.maxX));
          const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
          const dx = x - closestX;
          const dz = z - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < rSq) {
            let nx = 0;
            let nz = 0;
            let pen = 0;

            if (distSq > 1e-8) {
              const dist = Math.sqrt(distSq);
              nx = dx / dist;
              nz = dz / dist;
              pen = r - dist;
              contactX = closestX;
              contactZ = closestZ;
            } else {
              const dLeft = Math.abs(x - c.minX);
              const dRight = Math.abs(c.maxX - x);
              const dTop = Math.abs(z - c.minZ);
              const dBot = Math.abs(c.maxZ - z);
              const minD = Math.min(dLeft, dRight, dTop, dBot);
              if (minD === dLeft) {
                nx = -1;
                contactX = c.minX;
                contactZ = z;
                pen = dLeft + r;
              } else if (minD === dRight) {
                nx = 1;
                contactX = c.maxX;
                contactZ = z;
                pen = dRight + r;
              } else if (minD === dTop) {
                nz = -1;
                contactX = x;
                contactZ = c.minZ;
                pen = dTop + r;
              } else {
                nz = 1;
                contactX = x;
                contactZ = c.maxZ;
                pen = dBot + r;
              }
            }

            if (pen > maxPen) maxPen = pen;
            x += nx * pen;
            z += nz * pen;

            if (iter === 0) contactCount += 1;
            isBlocked = true;
            colliderId = c.id;
            normalX = nx;
            normalZ = nz;

            // Project velocity onto collision tangent plane so avatar slides smoothly
            const vn = vx * nx + vz * nz;
            if (vn < 0) {
              vx -= vn * nx;
              vz -= vn * nz;
            }

            // Pinch guard: only zero velocity when truly wedged between nearly opposite walls (>160 deg)
            if (hasPrevNormal && nx * prevNx + nz * prevNz < -0.94) {
              vx = 0;
              vz = 0;
            }
            prevNx = nx;
            prevNz = nz;
            hasPrevNormal = true;
          }
        }

        // 2. Capsule vs Circle colliders
        for (let i = 0; i < circles.length; i++) {
          const cc = circles[i];
          const minDist = cc.radius + r;
          const dx = x - cc.x;
          const dz = z - cc.z;
          const distSq = dx * dx + dz * dz;

          if (distSq < minDist * minDist) {
            const dist = distSq > 1e-8 ? Math.sqrt(distSq) : 0.001;
            const nx = distSq > 1e-8 ? dx / dist : 0;
            const nz = distSq > 1e-8 ? dz / dist : 1;
            const pen = minDist - dist;

            if (pen > maxPen) maxPen = pen;
            x += nx * pen;
            z += nz * pen;

            if (iter === 0) contactCount += 1;
            isBlocked = true;
            colliderId = cc.id;
            contactX = cc.x + nx * cc.radius;
            contactZ = cc.z + nz * cc.radius;
            normalX = nx;
            normalZ = nz;

            const vn = vx * nx + vz * nz;
            if (vn < 0) {
              vx -= vn * nx;
              vz -= vn * nz;
            }

            if (hasPrevNormal && nx * prevNx + nz * prevNz < -0.94) {
              vx = 0;
              vz = 0;
            }
            prevNx = nx;
            prevNz = nz;
            hasPrevNormal = true;
          }
        }

        // 3. Outer District / Room Boundary Clamping with tangent velocity projection
        if (x < bounds.minX) {
          const pen = bounds.minX - x;
          if (pen > maxPen) maxPen = pen;
          x = bounds.minX;
          isBlocked = true;
          colliderId = 'district-bounds-west';
          normalX = 1;
          normalZ = 0;
          contactX = bounds.minX;
          contactZ = z;
          if (vx < 0) vx = 0;
        } else if (x > bounds.maxX) {
          const pen = x - bounds.maxX;
          if (pen > maxPen) maxPen = pen;
          x = bounds.maxX;
          isBlocked = true;
          colliderId = 'district-bounds-east';
          normalX = -1;
          normalZ = 0;
          contactX = bounds.maxX;
          contactZ = z;
          if (vx > 0) vx = 0;
        }

        if (z < bounds.minZ) {
          const pen = bounds.minZ - z;
          if (pen > maxPen) maxPen = pen;
          z = bounds.minZ;
          isBlocked = true;
          colliderId = 'district-bounds-north';
          normalX = 0;
          normalZ = 1;
          contactX = x;
          contactZ = bounds.minZ;
          if (vz < 0) vz = 0;
        } else if (z > bounds.maxZ) {
          const pen = z - bounds.maxZ;
          if (pen > maxPen) maxPen = pen;
          z = bounds.maxZ;
          isBlocked = true;
          colliderId = 'district-bounds-south';
          normalX = 0;
          normalZ = -1;
          contactX = x;
          contactZ = bounds.maxZ;
          if (vz > 0) vz = 0;
        }

        if (maxPen < 1e-4) break;
      }
    }

    return {
      x,
      z,
      vx,
      vz,
      isBlocked,
      contactCount,
      colliderId,
      contactX,
      contactZ,
      normalX,
      normalZ,
    };
  }

  public constrainMovement(
    currentX: number,
    currentZ: number,
    desiredVx: number,
    desiredVz: number,
    dt: number
  ): MovementConstraintResult {
    return this.resolveCapsuleMovement(
      currentX,
      currentZ,
      desiredVx,
      desiredVz,
      dt,
      this.exteriorGrid,
      this.bounds
    );
  }

  public checkLandmarkProximity(px: number, pz: number): LandmarkPortal | null {
    for (let i = 0; i < this.portals.length; i++) {
      const portal = this.portals[i];
      const dist = Math.hypot(px - portal.portalX, pz - portal.portalZ);
      if (dist <= portal.interactionRadius) {
        return portal;
      }
    }
    return null;
  }

  public getHQSpawn(): { x: number; y: number; z: number; heading: number } {
    return {
      x: 0,
      y: 0.22,
      z: 13.8,
      heading: Math.PI, // Facing North (-Z)
    };
  }

  public getHQInteriorFloorY(x: number, z: number): number {
    const distToPlatform = Math.hypot(x, z - 3.8);
    return distToPlatform <= 2.22 ? 0.28 : 0.22;
  }

  private static readonly HQ_INTERIOR_BOUNDS: DistrictBounds = {
    minX: -7.75,
    maxX: 7.75,
    minZ: -0.95,
    maxZ: 8.05,
  };

  private static readonly HQ_INTERIOR_AABBS: BuildingCollider[] = [
    {
      id: 'hq-identity-monolith',
      name: 'Identity Atrium Monolith',
      minX: -2.8,
      maxX: 2.8,
      minZ: -0.95,
      maxZ: -0.05,
    },
    {
      id: 'hq-journey-wall',
      name: 'Professional Journey Timeline',
      minX: 6.2,
      maxX: 7.75,
      minZ: 0.4,
      maxZ: 4.4,
    },
  ];

  private static readonly HQ_INTERIOR_CIRCLES: CircleCollider[] = [
    { id: 'hq-revolving-drum', name: 'Revolving Door Drum', x: 0, z: 8.6, radius: 1.3 },
    { id: 'hq-column-west', name: 'West Perimeter Pilaster', x: -7.6, z: 4.5, radius: 0.32 },
    { id: 'hq-column-east', name: 'East Perimeter Pilaster', x: 7.6, z: 4.5, radius: 0.32 },
    { id: 'hq-proj-flowsync', name: 'FlowSync Plinth', x: -5.6, z: 1.8, radius: 0.65 },
    { id: 'hq-proj-echo', name: 'Echo Desktop AI Plinth', x: -6.0, z: 3.8, radius: 0.65 },
    { id: 'hq-proj-vts', name: 'VTS Plinth', x: -5.6, z: 5.8, radius: 0.65 },
    { id: 'hq-tech-lab', name: 'Technology Lab Table', x: 5.0, z: 5.7, radius: 0.95 },
  ];

  public constrainHQInteriorMovement(
    currentX: number,
    currentZ: number,
    desiredVx: number,
    desiredVz: number,
    dt: number
  ): MovementConstraintResult {
    return this.resolveCapsuleMovement(
      currentX,
      currentZ,
      desiredVx,
      desiredVz,
      dt,
      this.hqInteriorGrid,
      DistrictFreeRoamNavigator.HQ_INTERIOR_BOUNDS
    );
  }

  private static readonly SKILLS_INTERIOR_BOUNDS: DistrictBounds = {
    minX: -48.1,
    maxX: -31.9,
    minZ: -8.1,
    maxZ: 8.1,
  };

  private static readonly SKILLS_INTERIOR_AABBS: BuildingCollider[] = [
    { id: 'skills-partition-north', name: 'North Glass Partition', minX: -0.15, maxX: 0.15, minZ: -7.4, maxZ: -5.0 },
    { id: 'skills-partition-south', name: 'South Glass Partition', minX: -0.15, maxX: 0.15, minZ: 5.0, maxZ: 7.4 },
    { id: 'skills-partition-west', name: 'West Glass Partition', minX: -7.4, maxX: -5.0, minZ: -0.15, maxZ: 0.15 },
  ].map((b) => ({
    ...b,
    minX: b.minX - 40.0,
    maxX: b.maxX - 40.0,
  }));

  private static readonly SKILLS_INTERIOR_CIRCLES: CircleCollider[] = [
    { id: 'skills-central-core', name: 'Central Technology Core', x: -40.0, z: 0.0, radius: 1.35 },
    { id: 'skills-zone-frontend', name: 'Frontend Zone', x: -44.2, z: -4.4, radius: 1.05 },
    { id: 'skills-zone-mobile', name: 'Mobile Zone', x: -44.2, z: 4.4, radius: 1.05 },
    { id: 'skills-zone-backend', name: 'Backend Zone', x: -36.8, z: -4.6, radius: 1.05 },
    { id: 'skills-zone-ai', name: 'Python & AI Zone', x: -36.8, z: 4.6, radius: 1.05 },
    { id: 'skills-col-nw', name: 'NW Column', x: -47.8, z: -7.8, radius: 0.35 },
    { id: 'skills-col-sw', name: 'SW Column', x: -47.8, z: 7.8, radius: 0.35 },
    { id: 'skills-col-ne', name: 'NE Column', x: -32.2, z: -7.8, radius: 0.35 },
    { id: 'skills-col-se', name: 'SE Column', x: -32.2, z: 7.8, radius: 0.35 },
  ];

  public constrainSkillsInteriorMovement(
    currentX: number,
    currentZ: number,
    desiredVx: number,
    desiredVz: number,
    dt: number
  ): MovementConstraintResult {
    return this.resolveCapsuleMovement(
      currentX,
      currentZ,
      desiredVx,
      desiredVz,
      dt,
      this.skillsInteriorGrid,
      DistrictFreeRoamNavigator.SKILLS_INTERIOR_BOUNDS
    );
  }
}

let cachedDistrictNavigator: DistrictFreeRoamNavigator | null = null;

export function getDistrictFreeRoamNavigator(network: FullCityRoadNetwork): DistrictFreeRoamNavigator {
  if (!cachedDistrictNavigator) {
    cachedDistrictNavigator = new DistrictFreeRoamNavigator(network);
  }
  return cachedDistrictNavigator;
}

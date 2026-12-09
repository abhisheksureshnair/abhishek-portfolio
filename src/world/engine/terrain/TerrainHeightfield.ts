import { getCoastlineRadius, getCoastlineZone, WATER_ELEVATION } from '../../island/islandCoastline';
import { DEFAULT_TERRAIN_CONFIG, TerrainNoiseSampler } from './TerrainNoise';
import { TerrainConfig, TerrainSample, TerrainSurfaceType } from './TerrainTypes';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class TerrainHeightfield {
  public readonly config: TerrainConfig;
  private readonly noise: TerrainNoiseSampler;

  constructor(config: TerrainConfig = DEFAULT_TERRAIN_CONFIG) {
    this.config = config;
    this.noise = new TerrainNoiseSampler(config.seed, config);
  }

  public isProtectedUrban(x: number, z: number): boolean {
    const ext = this.config.urbanProtectedHalfExtent;
    return Math.abs(x) <= ext && Math.abs(z) <= ext;
  }

  /**
   * Authoritative height sampling at world (x, z).
   * - Strictly 0.00m inside the protected 19x19 urban city footprint (|x|,|z| <= 402m).
   * - Smoothly transitions into FastNoiseLite coastal hills, rocky bluffs, and sandy beaches.
   */
  public getHeight(x: number, z: number): number {
    const maxCoord = Math.max(Math.abs(x), Math.abs(z));
    const urbanExt = this.config.urbanProtectedHalfExtent;
    if (maxCoord <= urbanExt) {
      return 0.0;
    }

    const angle = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const coastR = getCoastlineRadius(angle);
    const zone = getCoastlineZone(angle);
    const coastDist = coastR - r; // >0 inland, <0 ocean

    // 1. Urban-to-nature smooth blend factor [0..1]
    const urbanBlend = smoothstep(urbanExt, urbanExt + this.config.transitionWidth, maxCoord);

    // 2. Coastal falloff toward water
    if (coastDist <= -22.0) {
      return WATER_ELEVATION - 1.4;
    }

    const hillVal = Math.max(0, this.noise.sampleHill(x, z) * 0.5 + 0.5);
    const ridgeVal = Math.max(0, this.noise.sampleRidge(x, z));
    const detailVal = this.noise.sampleDetail(x, z) * 0.45;

    let rawHeight = 0.0;
    if (zone === 'sandy_beach') {
      // Gentle beach slope down into shallow water
      const beachFactor = smoothstep(-14.0, 42.0, coastDist);
      const inlandHills = smoothstep(35.0, 95.0, coastDist) * (hillVal * 4.5 + detailVal);
      rawHeight = WATER_ELEVATION - 0.8 + beachFactor * 2.2 + inlandHills;
    } else if (zone === 'rocky_headland') {
      // Dramatic rocky coastal bluffs
      const cliffEdge = smoothstep(-8.0, 14.0, coastDist);
      const bluffHeight = cliffEdge * (4.5 + ridgeVal * this.config.cliffAmplitude * 0.75 + hillVal * 3.5);
      rawHeight = WATER_ELEVATION - 1.0 + bluffHeight + detailVal;
    } else if (zone === 'scenic_drive' || zone === 'battery_promenade') {
      // Rolling coastal green hills
      const shoreRamp = smoothstep(-8.0, 18.0, coastDist);
      const hillRoll = smoothstep(14.0, 75.0, coastDist) * (hillVal * this.config.hillAmplitude);
      rawHeight = WATER_ELEVATION - 0.8 + shoreRamp * 1.4 + hillRoll + detailVal;
    } else {
      // urban_seawall (East Harbor): level seawall edge at +0.20m with gentle inland rise
      const shoreDrop = smoothstep(-6.0, 4.0, coastDist);
      const gentleRise = smoothstep(18.0, 70.0, coastDist) * (hillVal * 4.0);
      rawHeight = WATER_ELEVATION - 1.0 + shoreDrop * 1.2 + gentleRise;
    }

    return urbanBlend * rawHeight;
  }

  public sample(x: number, z: number): TerrainSample {
    const height = this.getHeight(x, z);
    const isUrban = this.isProtectedUrban(x, z);
    const angle = Math.atan2(z, x);
    const coastDist = getCoastlineRadius(angle) - Math.hypot(x, z);

    if (isUrban) {
      return {
        x,
        z,
        height: 0,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        slopeDeg: 0,
        surface: 'urban',
        isProtectedUrban: true,
        coastDistance: coastDist,
      };
    }

    // Finite-difference normal
    const eps = 1.5;
    const hL = this.getHeight(x - eps, z);
    const hR = this.getHeight(x + eps, z);
    const hD = this.getHeight(x, z - eps);
    const hU = this.getHeight(x, z + eps);

    const nx = hL - hR;
    const ny = 2.0 * eps;
    const nz = hD - hU;
    const len = Math.hypot(nx, ny, nz) || 1;
    const normalX = nx / len;
    const normalY = ny / len;
    const normalZ = nz / len;
    const slopeDeg = (Math.acos(Math.max(-1, Math.min(1, normalY))) * 180) / Math.PI;

    const zone = getCoastlineZone(angle);
    let surface: TerrainSurfaceType = 'grass';
    if (height <= this.config.waterLevel + 0.15) {
      surface = 'wet_sand';
    } else if (zone === 'sandy_beach' && coastDist < 42.0 && height < 2.2) {
      surface = 'sand';
    } else if (slopeDeg > 34.0) {
      surface = 'cliff';
    } else if (slopeDeg > 22.0 || (zone === 'rocky_headland' && coastDist < 28.0)) {
      surface = 'rock';
    } else if (height < 0.8 && coastDist < 12.0) {
      surface = 'soil';
    }

    return {
      x,
      z,
      height,
      normalX,
      normalY,
      normalZ,
      slopeDeg,
      surface,
      isProtectedUrban: false,
      coastDistance: coastDist,
    };
  }
}

let cachedHeightfield: TerrainHeightfield | null = null;

export function getAuthoritativeTerrainHeightfield(): TerrainHeightfield {
  if (!cachedHeightfield) {
    cachedHeightfield = new TerrainHeightfield(DEFAULT_TERRAIN_CONFIG);
  }
  return cachedHeightfield;
}

import FastNoiseLite from 'fastnoise-lite';
import { TerrainConfig } from './TerrainTypes';

export const DEFAULT_TERRAIN_CONFIG: TerrainConfig = {
  seed: 4062026,
  urbanProtectedHalfExtent: 402.0,
  transitionWidth: 28.0,
  hillFrequency: 0.0055,
  hillAmplitude: 11.5,
  cliffAmplitude: 14.0,
  octaves: 4,
  waterLevel: -1.2,
};

/**
 * Deterministic FastNoiseLite wrapper providing OpenSimplex2 FBm hills,
 * ridged coastal cliffs, and fine surface micro-variation.
 */
export class TerrainNoiseSampler {
  private readonly hillNoise: FastNoiseLite;
  private readonly ridgeNoise: FastNoiseLite;
  private readonly detailNoise: FastNoiseLite;

  constructor(seed: number = DEFAULT_TERRAIN_CONFIG.seed, config: TerrainConfig = DEFAULT_TERRAIN_CONFIG) {
    this.hillNoise = new FastNoiseLite(seed);
    this.hillNoise.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    this.hillNoise.SetFractalType(FastNoiseLite.FractalType.FBm);
    this.hillNoise.SetFractalOctaves(config.octaves);
    this.hillNoise.SetFrequency(config.hillFrequency);

    this.ridgeNoise = new FastNoiseLite(seed + 101);
    this.ridgeNoise.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    this.ridgeNoise.SetFractalType(FastNoiseLite.FractalType.Ridged);
    this.ridgeNoise.SetFractalOctaves(3);
    this.ridgeNoise.SetFrequency(0.0085);

    this.detailNoise = new FastNoiseLite(seed + 307);
    this.detailNoise.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    this.detailNoise.SetFrequency(0.025);
  }

  public sampleHill(x: number, z: number): number {
    return this.hillNoise.GetNoise(x, z);
  }

  public sampleRidge(x: number, z: number): number {
    return this.ridgeNoise.GetNoise(x, z);
  }

  public sampleDetail(x: number, z: number): number {
    return this.detailNoise.GetNoise(x, z);
  }
}

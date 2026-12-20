import FastNoiseLite from 'fastnoise-lite';

/**
 * Deterministic 32-bit PRNG (Mulberry32) so every floating island, spire,
 * tree, and cloud reproduces identically across renders.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface IslandNoiseSet {
  shape: FastNoiseLite;
  cliff: FastNoiseLite;
  top: FastNoiseLite;
}

export function createIslandNoise(seed: number): IslandNoiseSet {
  const shape = new FastNoiseLite(seed);
  shape.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  shape.SetFractalType(FastNoiseLite.FractalType.FBm);
  shape.SetFractalOctaves(4);
  shape.SetFrequency(0.055);

  const cliff = new FastNoiseLite(seed + 137);
  cliff.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  cliff.SetFractalType(FastNoiseLite.FractalType.Ridged);
  cliff.SetFractalOctaves(3);
  cliff.SetFrequency(0.08);

  const top = new FastNoiseLite(seed + 293);
  top.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  top.SetFractalType(FastNoiseLite.FractalType.FBm);
  top.SetFractalOctaves(3);
  top.SetFrequency(0.045);

  return { shape, cliff, top };
}

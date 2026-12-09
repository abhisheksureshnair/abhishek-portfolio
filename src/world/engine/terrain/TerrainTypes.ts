export type TerrainQualityLevel = 'low' | 'medium' | 'high';

export type TerrainSurfaceType =
  | 'urban'
  | 'grass'
  | 'soil'
  | 'sand'
  | 'wet_sand'
  | 'rock'
  | 'cliff';

export interface TerrainConfig {
  seed: number;
  urbanProtectedHalfExtent: number;
  transitionWidth: number;
  hillFrequency: number;
  hillAmplitude: number;
  cliffAmplitude: number;
  octaves: number;
  waterLevel: number;
}

export interface TerrainSample {
  x: number;
  z: number;
  height: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  slopeDeg: number;
  surface: TerrainSurfaceType;
  isProtectedUrban: boolean;
  coastDistance: number;
}

export interface VegetationInstance {
  type: 'palm' | 'tree' | 'rock' | 'shrub';
  x: number;
  y: number;
  z: number;
  scale: number;
  rotationY: number;
}

export interface TerrainTelemetry {
  seed: number;
  generationMs: number;
  chunkCount: number;
  visibleChunks: number;
  triangleCount: number;
  lodTier: TerrainQualityLevel;
  vegetationInstances: number;
  oceanQuality: TerrainQualityLevel;
}

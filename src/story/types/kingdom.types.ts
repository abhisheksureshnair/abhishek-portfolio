export type ChapterId =
  | 'awakening'
  | 'origins'
  | 'experience'
  | 'knowledge'
  | 'creations'
  | 'observatory'
  | 'horizon';

export type Vec3 = readonly [number, number, number];

export interface CameraKeyframe {
  /** Normalized scroll progress [0, 1] at which this keyframe sits. */
  t: number;
  position: Vec3;
  lookAt: Vec3;
  fov?: number;
}

export interface ChapterDefinition {
  index: number;
  id: ChapterId;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  detailTags?: readonly string[];
  /** Inclusive scroll progress range where this chapter's overlay is active. */
  range: readonly [number, number];
  /** Target scroll progress used by keyboard / rail chapter jumps. */
  focusProgress: number;
  /** World-space center of this chapter's primary island. */
  islandPosition: Vec3;
  /** Approximate island radius (meters) for silhouette scaling. */
  islandRadius: number;
  /** Depth of the eroded rocky underside. */
  islandDepth: number;
  /** Deterministic PRNG/noise seed. */
  seed: number;
  /** Preferred overlay alignment so text stays clear of the hero focal landmark. */
  align: 'center' | 'left' | 'right';
}

export type QualityTier = 'high' | 'medium' | 'low';

export interface StoryPerformanceStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

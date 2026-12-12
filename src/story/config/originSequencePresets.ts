import {
  getRotationYToFaceCamera,
  ORIGIN_COORDINATES,
} from '@/story/environment/earth/EarthGeography';

export interface OriginSequencePhase {
  segment: 'approach' | 'origin-reveal' | 'education' | 'departure';
  localProgress: number;
  markerOpacity: number;
}

export const ORIGIN_SEQUENCE_SEGMENTS = {
  approach: [0.0, 0.22] as const,
  originReveal: [0.22, 0.45] as const,
  education: [0.45, 0.8] as const,
  departure: [0.8, 1.0] as const,
};

export const ORIGIN_TARGET_ROTATION_Y = getRotationYToFaceCamera(
  ORIGIN_COORDINATES.lon
);

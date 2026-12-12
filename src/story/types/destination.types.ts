import { StoryChapterId } from '@/story/types/story.types';

export type DestinationLandmarkType =
  | 'horizon'
  | 'earth'
  | 'relay'
  | 'system'
  | 'station'
  | 'anomaly'
  | 'exoplanet';

export interface DestinationPreset {
  id: StoryChapterId;
  destinationId: string;
  name: string;
  subtitle: string;
  landmarkType: DestinationLandmarkType;
  /** World-space anchor for the destination landmark (1 unit ≈ 1,000 km compressed) */
  worldPosition: [number, number, number];
  spatialScale: number;
  /** Normalized journey progress range [start, end] during which this landmark is active */
  visibilityRange: [number, number];
  arrivalProgress: number;
  departureProgress: number;
  sunDirection: [number, number, number];
  atmosphereColor: string;
  solarTint: string;
  atmosphereIntensity: number;
  solarGlow: number;
  nebulaDensity: number;
  /** Spacecraft & camera trajectory coordinates for this destination */
  spacecraftPosition: [number, number, number];
  spacecraftEuler: [number, number, number];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  engineIntensity: number;
}

export interface DestinationResolution {
  current: DestinationPreset;
  upcoming: DestinationPreset;
  localProgress: number;
}

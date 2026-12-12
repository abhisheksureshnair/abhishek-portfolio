import { ORIGIN_TARGET_ROTATION_Y } from '@/story/config/originSequencePresets';

export interface EarthOrbitState {
  rotationY: number;
  cloudRotationY: number;
}

/**
 * Deterministic scroll-driven Earth orbital rotation that smoothly centers
 * the Indian subcontinent (Pathanamthitta, Kerala) during Chapter 02.
 */
export function computeEarthOrbitState(
  originLocalProgress: number,
  elapsedSec: number,
  reducedMotion: boolean
): EarthOrbitState {
  // Approach from slightly west of India -> center India -> slowly rotate eastward on departure
  const approachOffset = -0.22;
  const departureOffset = 0.18;

  const p = Math.min(Math.max(originLocalProgress, 0), 1);
  const offset =
    p < 0.35
      ? approachOffset * (1 - p / 0.35)
      : departureOffset * ((p - 0.35) / 0.65);

  const ambient = reducedMotion ? 0 : elapsedSec * 0.0025;
  const rotationY = ORIGIN_TARGET_ROTATION_Y + offset + ambient;
  const cloudRotationY = rotationY + (reducedMotion ? 0.1 : elapsedSec * 0.004);

  return { rotationY, cloudRotationY };
}

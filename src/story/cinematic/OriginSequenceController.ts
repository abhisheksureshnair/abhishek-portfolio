import {
  ORIGIN_SEQUENCE_SEGMENTS,
  OriginSequencePhase,
} from '@/story/config/originSequencePresets';

/**
 * Maps total normalized story progress [0..1] to Chapter 02 (Origin)
 * local progress [0..1]. Chapter 02 spans roughly [0.07 .. 0.31].
 */
export function evaluateOriginSequence(totalProgress: number): OriginSequencePhase {
  const start = 0.095;
  const end = 0.275;
  const local = Math.min(Math.max((totalProgress - start) / (end - start), 0), 1);

  let segment: OriginSequencePhase['segment'] = 'approach';
  if (local >= ORIGIN_SEQUENCE_SEGMENTS.departure[0]) {
    segment = 'departure';
  } else if (local >= ORIGIN_SEQUENCE_SEGMENTS.education[0]) {
    segment = 'education';
  } else if (local >= ORIGIN_SEQUENCE_SEGMENTS.originReveal[0]) {
    segment = 'origin-reveal';
  }

  // Marker fades in smoothly during origin-reveal and remains visible through education,
  // then fades out cleanly during orbital departure.
  const fadeIn = Math.min(Math.max((local - 0.16) / 0.12, 0), 1);
  const fadeOut = 1 - Math.min(Math.max((local - 0.82) / 0.14, 0), 1);
  const markerOpacity = Math.min(fadeIn, fadeOut);

  return {
    segment,
    localProgress: local,
    markerOpacity,
  };
}

export const ANOMALY_SEQUENCE_SEGMENTS = {
  detection: [0.0, 0.18] as const,
  approach: [0.18, 0.38] as const,
  observation: [0.38, 0.5] as const,
  research: [0.5, 0.85] as const,
  departure: [0.85, 1.0] as const,
};

export function isAnomalyResearchActive(localProgress: number): boolean {
  return (
    localProgress >= ANOMALY_SEQUENCE_SEGMENTS.approach[0] &&
    localProgress <= ANOMALY_SEQUENCE_SEGMENTS.departure[0]
  );
}

export const RESEARCH_SEQUENCE_SEGMENTS = {
  discovery: [0.0, 0.18] as const,
  flyby: [0.18, 0.38] as const,
  archiveAccess: [0.38, 0.5] as const,
  exploration: [0.5, 0.85] as const,
  departure: [0.85, 1.0] as const,
};

export function isResearchExplorationActive(localProgress: number): boolean {
  return (
    localProgress >= RESEARCH_SEQUENCE_SEGMENTS.discovery[1] &&
    localProgress <= RESEARCH_SEQUENCE_SEGMENTS.departure[0]
  );
}

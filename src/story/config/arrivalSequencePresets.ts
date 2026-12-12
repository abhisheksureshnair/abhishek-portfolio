export const ARRIVAL_SEQUENCE_SEGMENTS = {
  leavingUnknown: [0.0, 0.18] as const,
  discovery: [0.18, 0.38] as const,
  orbitalApproach: [0.38, 0.58] as const,
  sunriseRendezvous: [0.58, 0.82] as const,
  completion: [0.82, 1.0] as const,
};

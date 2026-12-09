import { CharacterTelemetry } from './CharacterTypes';

export function createDefaultCharacterTelemetry(): CharacterTelemetry {
  return {
    activeState: 'idle',
    activeClip: 'Idle',
    isTransitioning: false,
    physicalSpeed: 0,
    playbackSpeed: 1,
    grounded: true,
    headingDeg: 180,
    lodTier: 'full',
    animatedCount: 1,
    updateMs: 0,
  };
}

export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'airborne'
  | 'landing';

export type CharacterLODTier = 'full' | 'medium' | 'low' | 'culled';

export interface AnimationStateInput {
  horizontalSpeed: number;
  verticalVelocity: number;
  grounded: boolean;
  isSprinting: boolean;
  isAutoWalking: boolean;
  dt: number;
}

export interface AnimationStateOutput {
  state: LocomotionState;
  clipKey: 'idle' | 'walk' | 'run';
  timeScale: number;
  crossfadeDuration: number;
  isTransitioning: boolean;
}

export interface CharacterTelemetry {
  activeState: LocomotionState;
  activeClip: string;
  isTransitioning: boolean;
  physicalSpeed: number;
  playbackSpeed: number;
  grounded: boolean;
  headingDeg: number;
  lodTier: CharacterLODTier;
  animatedCount: number;
  updateMs: number;
}

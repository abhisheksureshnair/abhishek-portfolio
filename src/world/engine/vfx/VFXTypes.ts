export type VFXBackend = 'effekseer' | 'three-points' | 'disabled';

export type VFXStatus = 'idle' | 'initializing' | 'ready' | 'fallback' | 'error';

export type VFXQualityLevel = 'low' | 'medium' | 'high';

export type VFXCategory = 'fountain' | 'coastal' | 'atmosphere' | 'character' | 'building';

export type VFXEventType =
  | 'PlayerFootstep'
  | 'PlayerLanding'
  | 'PlayerSprintStart'
  | 'BuildingInteraction'
  | 'ExhibitActivated'
  | 'DestinationReached'
  | 'FountainActivated';

export interface VFXEventPayload {
  type: VFXEventType;
  position: [number, number, number];
  category: VFXCategory;
  color?: string;
  intensity?: number;
  surface?: 'exterior' | 'interior';
}

export interface VFXEmitterDescriptor {
  id: string;
  category: VFXCategory;
  position: [number, number, number];
  ratePerSecond: number;
  maxDistance: number;
  priority: number;
  color: [number, number, number];
  velocityBase: [number, number, number];
  velocitySpread: [number, number, number];
  lifetimeSec: number;
  size: number;
  gravity: number;
  minQuality: VFXQualityLevel;
}

export interface VFXTelemetry {
  backend: VFXBackend;
  status: VFXStatus;
  quality: VFXQualityLevel;
  effekseerInitMs: number;
  loadedEffects: number;
  failedEffects: number;
  activeEmitters: number;
  activeParticles: number;
  maxParticles: number;
  poolUtilizationPct: number;
  updateMs: number;
}

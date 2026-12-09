import { VFXTelemetry } from './VFXTypes';

export function createDefaultVFXTelemetry(): VFXTelemetry {
  return {
    backend: 'three-points',
    status: 'idle',
    quality: 'high',
    effekseerInitMs: 0,
    loadedEffects: 0,
    failedEffects: 0,
    activeEmitters: 0,
    activeParticles: 0,
    maxParticles: 750,
    poolUtilizationPct: 0,
    updateMs: 0,
  };
}

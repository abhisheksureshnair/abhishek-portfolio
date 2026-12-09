import { VFXQualityLevel } from './VFXTypes';

export interface VFXQualityBudget {
  maxParticles: number;
  densityMultiplier: number;
  allowAtmosphere: boolean;
  allowCoastal: boolean;
  allowCharacter: boolean;
}

export function getVFXQualityBudget(
  quality: VFXQualityLevel,
  reducedMotion = false
): VFXQualityBudget {
  if (reducedMotion || quality === 'low') {
    return {
      maxParticles: 180,
      densityMultiplier: 0.4,
      allowAtmosphere: false,
      allowCoastal: false,
      allowCharacter: false,
    };
  }
  if (quality === 'medium') {
    return {
      maxParticles: 420,
      densityMultiplier: 0.7,
      allowAtmosphere: false,
      allowCoastal: true,
      allowCharacter: true,
    };
  }
  return {
    maxParticles: 750,
    densityMultiplier: 1.0,
    allowAtmosphere: true,
    allowCoastal: true,
    allowCharacter: true,
  };
}

import * as THREE from 'three';
import { createEarthLayers, EarthLayersHandle } from '@/story/environment/EarthLayers';

export interface PlanetaryHorizonHandle {
  group: THREE.Group;
  update: (
    elapsedSec: number,
    horizonYOffset: number,
    atmosphereIntensity: number,
    solarGlow: number,
    sunDirection?: [number, number, number],
    opacity?: number
  ) => void;
  dispose: () => void;
}

export function createPlanetaryHorizon(lowQuality = false): PlanetaryHorizonHandle {
  const group = new THREE.Group();
  const baseY = -15.35;
  group.position.set(0, baseY, -12.5);

  const earth: EarthLayersHandle = createEarthLayers(
    13.2,
    lowQuality ? 36 : 64,
    !lowQuality
  );
  group.add(earth.group);

  const sunVec = new THREE.Vector3(0.42, 0.58, -0.69).normalize();

  const update = (
    elapsedSec: number,
    horizonYOffset: number,
    atmosphereIntensity: number,
    solarGlow: number,
    sunDirection?: [number, number, number],
    opacity = 1.0
  ) => {
    group.position.y = baseY + horizonYOffset;
    if (sunDirection) {
      sunVec.set(sunDirection[0], sunDirection[1], sunDirection[2]).normalize();
    }
    earth.update(elapsedSec, sunVec, atmosphereIntensity, solarGlow, opacity);
  };

  const dispose = () => {
    earth.dispose();
  };

  return { group, update, dispose };
}

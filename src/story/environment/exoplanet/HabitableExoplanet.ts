import * as THREE from 'three';
import { DestinationLandmarkHandle } from '@/story/environment/destinations/DestinationEnvironment';
import { createExoplanetSurfaceMaterial } from '@/story/environment/exoplanet/ExoplanetSurface';
import { createExoplanetCloudsMaterial } from '@/story/environment/exoplanet/ExoplanetClouds';
import { createExoplanetAtmosphereMaterial } from '@/story/environment/exoplanet/ExoplanetAtmosphere';
import {
  createExoplanetMoon,
  ExoplanetMoonHandle,
} from '@/story/environment/exoplanet/ExoplanetMoon';

export interface HabitableExoplanetHandle extends DestinationLandmarkHandle {
  setReducedMotion: (reduced: boolean) => void;
}

/**
 * HZN-07 — New Horizons
 * Fictional habitable exoplanet with seeded 3D spherical continents,
 * turquoise coastal shelves, ocean specular highlights, independent clouds,
 * Rayleigh/Mie sunrise atmosphere, and an optional rocky moon.
 */
export function createHabitableExoplanet(
  id: string,
  worldPosition: [number, number, number],
  lowQuality: boolean
): HabitableExoplanetHandle {
  const group = new THREE.Group();
  group.position.set(...worldPosition);

  const radius = 11.8;
  const segs = lowQuality ? 28 : 48;
  const sphereGeo = new THREE.SphereGeometry(radius, segs, Math.floor(segs * 0.75));

  const surfaceMat = createExoplanetSurfaceMaterial(lowQuality);
  const surfaceMesh = new THREE.Mesh(sphereGeo, surfaceMat);

  const cloudMat = createExoplanetCloudsMaterial();
  const cloudMesh = new THREE.Mesh(sphereGeo, cloudMat);
  cloudMesh.scale.setScalar(1.016);

  const atmoMat = createExoplanetAtmosphereMaterial();
  const atmoMesh = new THREE.Mesh(sphereGeo, atmoMat);
  atmoMesh.scale.setScalar(1.062);

  group.add(surfaceMesh, cloudMesh, atmoMesh);

  let moon: ExoplanetMoonHandle | null = null;
  if (!lowQuality) {
    moon = createExoplanetMoon(radius);
    group.add(moon.mesh);
  }

  let isReducedMotion = false;

  const setReducedMotion = (reduced: boolean) => {
    isReducedMotion = reduced;
  };

  const update = (
    elapsedSec: number,
    sunDirection: THREE.Vector3,
    visibility: number
  ) => {
    const v = Math.min(Math.max(visibility, 0), 1);
    group.visible = v > 0.01;
    if (!group.visible) return;

    const animSec = isReducedMotion ? 0 : elapsedSec;
    surfaceMesh.rotation.y = animSec * 0.008;
    cloudMesh.rotation.y = animSec * 0.014;

    surfaceMat.uniforms.uSunDir.value.copy(sunDirection);
    surfaceMat.uniforms.uOpacity.value = v;

    cloudMat.uniforms.uSunDir.value.copy(sunDirection);
    cloudMat.uniforms.uOpacity.value = v;

    atmoMat.uniforms.uSunDir.value.copy(sunDirection);
    atmoMat.uniforms.uOpacity.value = v;

    if (moon) {
      moon.update(elapsedSec, sunDirection, v, isReducedMotion);
    }
  };

  const dispose = () => {
    sphereGeo.dispose();
    surfaceMat.dispose();
    cloudMat.dispose();
    atmoMat.dispose();
    moon?.dispose();
  };

  return {
    id,
    group,
    update,
    dispose,
    setReducedMotion,
  };
}

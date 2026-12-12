import * as THREE from 'three';
import { DestinationLandmarkHandle } from '@/story/environment/destinations/DestinationEnvironment';
import { createGravitationalLensing } from '@/story/environment/anomaly/GravitationalLensing';
import { createAccretionDisk } from '@/story/environment/anomaly/AccretionDisk';

export interface BlackHoleEnvironmentHandle extends DestinationLandmarkHandle {
  setContext: (
    camera: THREE.Camera,
    qualityTier: 'high' | 'medium' | 'low',
    reducedMotion: boolean
  ) => void;
}

/**
 * ANM-06 — The Unknown Frontier
 * Scientifically inspired black hole visualization combining:
 * - Event horizon shadow sphere (depth-writing obsidian core)
 * - Camera-aligned analytic gravitational lensing & photon ring
 * - Differentially rotating, Doppler-shaded procedural accretion disk
 * - Restrained warm accretion illumination
 */
export function createBlackHoleEnvironment(
  id: string,
  worldPosition: [number, number, number],
  lowQuality: boolean
): BlackHoleEnvironmentHandle {
  const group = new THREE.Group();
  group.position.set(...worldPosition);

  // Event horizon shadow core
  const coreGeo = new THREE.SphereGeometry(
    1.18,
    lowQuality ? 20 : 36,
    lowQuality ? 16 : 28
  );
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#020306'),
    transparent: true,
    opacity: 1,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 2;

  const lensing = createGravitationalLensing();
  lensing.mesh.renderOrder = 1;

  const disk = createAccretionDisk();
  disk.mesh.renderOrder = 3;

  // Subtle warm accretion illumination for nearby spacecraft hull
  const accretionLight = new THREE.PointLight('#C69C63', 1.4, 24, 1.4);
  accretionLight.position.set(-1.5, 0.4, 2.2);

  group.add(coreMesh, lensing.mesh, disk.mesh, accretionLight);

  let activeCamera: THREE.Camera | null = null;
  let activeQuality: 'high' | 'medium' | 'low' = lowQuality ? 'low' : 'high';
  let isReducedMotion = false;

  const setContext = (
    camera: THREE.Camera,
    qualityTier: 'high' | 'medium' | 'low',
    reducedMotion: boolean
  ) => {
    activeCamera = camera;
    activeQuality = qualityTier;
    isReducedMotion = reducedMotion;
  };

  const update = (
    elapsedSec: number,
    _sunDirection: THREE.Vector3,
    visibility: number
  ) => {
    const v = Math.min(Math.max(visibility, 0), 1);
    group.visible = v > 0.01;
    if (!group.visible) return;

    const animTime = isReducedMotion ? 0 : elapsedSec;
    coreMat.opacity = v;
    accretionLight.intensity = 1.4 * v;

    if (activeCamera) {
      lensing.update(animTime, activeCamera, v, activeQuality);
    }
    disk.update(animTime, v, activeQuality);
  };

  const dispose = () => {
    coreGeo.dispose();
    coreMat.dispose();
    lensing.dispose();
    disk.dispose();
  };

  return {
    id,
    group,
    update,
    dispose,
    setContext,
  };
}

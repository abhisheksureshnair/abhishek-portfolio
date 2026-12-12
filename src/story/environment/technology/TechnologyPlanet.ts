import * as THREE from 'three';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';
import { createPlanetMaterial } from '@/story/environment/technology/PlanetMaterials';
import { createPlanetAtmosphereMaterial } from '@/story/environment/technology/PlanetAtmosphere';
import { createPlanetRings } from '@/story/environment/technology/PlanetRings';
import { computeOrbitalPosition } from '@/story/environment/technology/OrbitalMechanics';

export interface TechnologyPlanetHandle {
  preset: TechnologyPlanetPreset;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  update: (
    elapsedSec: number,
    starWorldPos: THREE.Vector3,
    visibility: number,
    isSelected: boolean,
    reducedMotion: boolean
  ) => void;
  dispose: () => void;
}

export function createTechnologyPlanet(
  preset: TechnologyPlanetPreset,
  sharedSphereGeo: THREE.SphereGeometry,
  lowQuality: boolean
): TechnologyPlanetHandle {
  const group = new THREE.Group();
  const surfaceMat = createPlanetMaterial(preset.archetype, preset.accentColor);
  const planetMesh = new THREE.Mesh(sharedSphereGeo, surfaceMat);
  planetMesh.scale.setScalar(preset.radius);
  planetMesh.userData.planetId = preset.id;
  group.add(planetMesh);

  let atmoMesh: THREE.Mesh | null = null;
  let atmoMat: THREE.ShaderMaterial | null = null;
  if (!lowQuality || preset.hasClouds) {
    atmoMat = createPlanetAtmosphereMaterial(preset.atmosphereColor);
    atmoMesh = new THREE.Mesh(sharedSphereGeo, atmoMat);
    atmoMesh.scale.setScalar(preset.radius * 1.07);
    group.add(atmoMesh);
  }

  const rings = preset.hasRings ? createPlanetRings(preset.radius, lowQuality) : null;
  if (rings) {
    group.add(rings.mesh);
  }

  const planetWorldPos = new THREE.Vector3();
  const starDir = new THREE.Vector3();

  const update = (
    elapsedSec: number,
    starWorldPos: THREE.Vector3,
    visibility: number,
    isSelected: boolean,
    reducedMotion: boolean
  ) => {
    computeOrbitalPosition(preset, elapsedSec, reducedMotion, group.position);

    if (!reducedMotion) {
      planetMesh.rotation.y = elapsedSec * preset.rotationSpeed;
    }

    group.getWorldPosition(planetWorldPos);
    starDir.copy(starWorldPos).sub(planetWorldPos);
    const len = Math.max(starDir.length(), 1e-5);
    starDir.divideScalar(len);

    const sel = isSelected ? 1.0 : 0.0;
    surfaceMat.uniforms.uStarDir.value.copy(starDir);
    surfaceMat.uniforms.uTime.value = elapsedSec;
    surfaceMat.uniforms.uOpacity.value = visibility;
    surfaceMat.uniforms.uSelected.value = sel;

    if (atmoMat) {
      atmoMat.uniforms.uStarDir.value.copy(starDir);
      atmoMat.uniforms.uOpacity.value = visibility;
      atmoMat.uniforms.uSelected.value = sel;
    }

    if (rings) {
      rings.material.uniforms.uOpacity.value = visibility;
    }
  };

  const dispose = () => {
    surfaceMat.dispose();
    atmoMat?.dispose();
    rings?.geometry.dispose();
    rings?.material.dispose();
  };

  return {
    preset,
    group,
    hitMesh: planetMesh,
    update,
    dispose,
  };
}

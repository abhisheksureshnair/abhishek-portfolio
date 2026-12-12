import * as THREE from 'three';
import { EnvironmentQuality } from '@/story/hooks/useEnvironmentQuality';
import {
  createSpacecraftMaterials,
  SpacecraftMaterialSet,
} from '@/story/environment/spacecraft/SpacecraftMaterials';
import {
  createSpacecraftLighting,
  SpacecraftLightingHandle,
} from '@/story/environment/spacecraft/SpacecraftLighting';
import {
  createPropulsionEffects,
  PropulsionEffectsHandle,
} from '@/story/environment/spacecraft/PropulsionEffects';
import {
  loadSpacecraftModel,
  LoadedSpacecraftModel,
} from '@/story/environment/spacecraft/SpacecraftModel';

export interface SpacecraftHandle {
  group: THREE.Group;
  lightingGroup: THREE.Group;
  envMap: THREE.Texture | null;
  getTriangleCount: () => number;
  update: (
    elapsedSec: number,
    engineIntensity: number,
    sunDirection: [number, number, number],
    quality: EnvironmentQuality,
    lightingTarget?: THREE.Vector3
  ) => void;
  dispose: () => void;
}

export function createSpacecraft(
  renderer: THREE.WebGLRenderer,
  initialQuality: EnvironmentQuality,
  onModelLoaded?: () => void
): SpacecraftHandle {
  const group = new THREE.Group();
  const isLow = initialQuality === 'low';
  const enableShadows = initialQuality === 'high';

  const materials: SpacecraftMaterialSet = createSpacecraftMaterials(isLow);
  const lighting: SpacecraftLightingHandle = createSpacecraftLighting(
    renderer,
    enableShadows
  );
  const propulsion: PropulsionEffectsHandle = createPropulsionEffects(
    initialQuality !== 'low'
  );

  group.add(propulsion.group);

  let loadedModel: LoadedSpacecraftModel | null = null;
  let disposed = false;

  loadSpacecraftModel(materials, enableShadows).then((res) => {
    if (disposed) {
      res?.dispose();
      return;
    }
    if (res) {
      loadedModel = res;
      propulsion.setAftOffset(res.aftZ);
      group.add(res.root);
    }
    onModelLoaded?.();
  });

  const update = (
    elapsedSec: number,
    engineIntensity: number,
    sunDirection: [number, number, number],
    quality: EnvironmentQuality,
    lightingTarget?: THREE.Vector3
  ) => {
    lighting.updateSunDirection(sunDirection, lightingTarget);
    propulsion.update(elapsedSec, engineIntensity, quality !== 'low');

    // Subtle navigation strobe pulse
    const strobe = 0.45 + 0.55 * Math.max(0, Math.sin(elapsedSec * 2.6));
    materials.navLightStrobe.opacity = strobe;
  };

  const getTriangleCount = () => loadedModel?.triangleCount ?? 0;

  const dispose = () => {
    disposed = true;
    loadedModel?.dispose();
    propulsion.dispose();
    lighting.dispose();
    materials.dispose();
  };

  return {
    group,
    lightingGroup: lighting.group,
    envMap: lighting.envMap,
    getTriangleCount,
    update,
    dispose,
  };
}

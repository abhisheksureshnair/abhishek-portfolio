import * as THREE from 'three';
import { DestinationLandmarkHandle } from '@/story/environment/destinations/DestinationEnvironment';
import { createStationMaterials } from '@/story/environment/station/StationMaterials';
import { createStationModel } from '@/story/environment/station/StationModel';
import { createDockingCorridor } from '@/story/environment/station/DockingCorridor';
import { StationAnimationController } from '@/story/environment/station/StationAnimationController';

export interface OrbitalCommandStationHandle extends DestinationLandmarkHandle {
  setReducedMotion: (reduced: boolean) => void;
}

export function createOrbitalCommandStation(
  id: string,
  worldPosition: [number, number, number],
  lowQuality: boolean
): OrbitalCommandStationHandle {
  const group = new THREE.Group();
  group.position.set(...worldPosition);
  // Orient docking corridor (-Z) at a clear three-quarter angle toward the camera
  group.rotation.set(0.22, -0.58, 0.08);

  const materials = createStationMaterials(lowQuality);
  const model = createStationModel(materials, lowQuality);
  const corridor = createDockingCorridor(materials, lowQuality);
  const animator = new StationAnimationController();

  group.add(model.root);
  group.add(corridor.group);

  let reducedMotion = false;

  const setReducedMotion = (reduced: boolean) => {
    reducedMotion = reduced;
  };

  const update = (
    elapsedSec: number,
    _sunDirection: THREE.Vector3,
    visibility: number
  ) => {
    const v = Math.min(Math.max(visibility, 0), 1);
    group.visible = v > 0.01;
    if (!group.visible) return;

    animator.update(elapsedSec, v, reducedMotion, model, materials, corridor);
  };

  const dispose = () => {
    corridor.dispose();
    model.dispose();
    materials.dispose();
  };

  return {
    id,
    group,
    update,
    dispose,
    setReducedMotion,
  };
}

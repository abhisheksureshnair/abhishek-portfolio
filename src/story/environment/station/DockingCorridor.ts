import * as THREE from 'three';
import { StationMaterialSet } from '@/story/environment/station/StationMaterials';

export interface DockingCorridorHandle {
  group: THREE.Group;
  update: (elapsedSec: number, visibility: number) => void;
  dispose: () => void;
}

/**
 * Sequential docking approach corridor leading into the OCS-03 forward docking port.
 * Uses InstancedMesh for guide rings and beacons to minimize draw calls.
 */
export function createDockingCorridor(
  materials: StationMaterialSet,
  lowQuality: boolean
): DockingCorridorHandle {
  const group = new THREE.Group();
  const ringCount = lowQuality ? 3 : 4;

  const ringGeo = new THREE.TorusGeometry(0.42, 0.022, 8, lowQuality ? 16 : 24);
  const rings = new THREE.InstancedMesh(ringGeo, materials.titaniumTruss, ringCount);

  const guideGeo = new THREE.SphereGeometry(0.03, 8, 8);
  const guideMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#6499C9'),
    transparent: true,
    opacity: 0.8,
  });
  const guides = new THREE.InstancedMesh(guideGeo, guideMat, ringCount * 2);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < ringCount; i++) {
    const z = -1.65 - i * 0.55;
    dummy.position.set(0, 0, z);
    dummy.scale.setScalar(1 + i * 0.08);
    dummy.updateMatrix();
    rings.setMatrixAt(i, dummy.matrix);

    const sideOffset = 0.44 * (1 + i * 0.08);
    dummy.scale.setScalar(1);
    dummy.position.set(-sideOffset, 0, z);
    dummy.updateMatrix();
    guides.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(sideOffset, 0, z);
    dummy.updateMatrix();
    guides.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  rings.instanceMatrix.needsUpdate = true;
  guides.instanceMatrix.needsUpdate = true;

  group.add(rings, guides);

  const update = (elapsedSec: number, visibility: number) => {
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsedSec * 2.4));
    guideMat.opacity = visibility * pulse;
  };

  const dispose = () => {
    ringGeo.dispose();
    guideGeo.dispose();
    guideMat.dispose();
  };

  return { group, update, dispose };
}

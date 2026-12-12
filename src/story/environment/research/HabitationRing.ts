import * as THREE from 'three';
import { ResearchStationMaterials } from '@/story/environment/research/ResearchStationMaterials';

export interface HabitationRingHandle {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Structurally articulated centrifuge habitation ring:
 * - Instanced pressurized hull segments around the perimeter
 * - Inner titanium structural spine ring
 * - 6 radial structural spokes connecting to the central bearing collar
 * - Instanced observation viewport strips
 */
export function createHabitationRing(
  materials: ResearchStationMaterials,
  lowQuality: boolean
): HabitationRingHandle {
  const group = new THREE.Group();
  const radius = 2.15;
  const segmentCount = lowQuality ? 12 : 18;
  const spokeCount = 6;

  // Inner structural spine ring
  const spineGeo = new THREE.TorusGeometry(
    radius - 0.14,
    0.045,
    8,
    lowQuality ? 28 : 48
  );
  const spineRing = new THREE.Mesh(spineGeo, materials.titaniumTruss);
  group.add(spineRing);

  // Outer pressurized habitation modules (instanced around ring)
  const podGeo = new THREE.BoxGeometry(0.56, 0.28, 0.34);
  const pods = new THREE.InstancedMesh(podGeo, materials.ceramicHull, segmentCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < segmentCount; i++) {
    const angle = (i / segmentCount) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    dummy.rotation.set(0, 0, angle + Math.PI / 2);
    dummy.updateMatrix();
    pods.setMatrixAt(i, dummy.matrix);
  }
  pods.instanceMatrix.needsUpdate = true;
  group.add(pods);

  // Observation window strips along each habitation pod
  const winGeo = new THREE.BoxGeometry(0.32, 0.055, 0.36);
  const windows = new THREE.InstancedMesh(
    winGeo,
    materials.windowGlow,
    segmentCount
  );
  for (let i = 0; i < segmentCount; i++) {
    const angle = (i / segmentCount) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    dummy.rotation.set(0, 0, angle + Math.PI / 2);
    dummy.updateMatrix();
    windows.setMatrixAt(i, dummy.matrix);
  }
  windows.instanceMatrix.needsUpdate = true;
  group.add(windows);

  // Radial structural spokes from central bearing collar to spine ring
  const spokeLen = radius - 0.36;
  const spokeGeo = new THREE.BoxGeometry(spokeLen, 0.055, 0.075);
  const spokes = new THREE.InstancedMesh(
    spokeGeo,
    materials.titaniumTruss,
    spokeCount
  );
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const midR = 0.28 + spokeLen * 0.5;
    dummy.position.set(Math.cos(angle) * midR, Math.sin(angle) * midR, 0);
    dummy.rotation.set(0, 0, angle);
    dummy.updateMatrix();
    spokes.setMatrixAt(i, dummy.matrix);
  }
  spokes.instanceMatrix.needsUpdate = true;
  group.add(spokes);

  // Central bearing collar
  const collarGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, lowQuality ? 10 : 16);
  const collar = new THREE.Mesh(collarGeo, materials.graphiteThermal);
  collar.rotation.x = Math.PI / 2;
  group.add(collar);

  const dispose = () => {
    spineGeo.dispose();
    podGeo.dispose();
    winGeo.dispose();
    spokeGeo.dispose();
    collarGeo.dispose();
  };

  return { group, dispose };
}

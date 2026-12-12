import * as THREE from 'three';
import { ResearchStationMaterials } from '@/story/environment/research/ResearchStationMaterials';
import {
  createHabitationRing,
  HabitationRingHandle,
} from '@/story/environment/research/HabitationRing';
import {
  createInstancedResearchModules,
  InstancedResearchModulesHandle,
} from '@/story/environment/research/ResearchModule';

export interface ResearchStationModelHandle {
  root: THREE.Group;
  habitationRing: HabitationRingHandle;
  solarWingLeft: THREE.Group;
  solarWingRight: THREE.Group;
  moduleCluster: InstancedResearchModulesHandle;
  dockingGuides: THREE.InstancedMesh;
  navBeacons: THREE.Mesh[];
  dispose: () => void;
}

export function createResearchStationModel(
  materials: ResearchStationMaterials,
  lowQuality: boolean
): ResearchStationModelHandle {
  const root = new THREE.Group();
  const segs = lowQuality ? 10 : 16;

  // Central stationary research spine
  const spineGeo = new THREE.CylinderGeometry(0.26, 0.28, 6.2, segs);
  const spineMesh = new THREE.Mesh(spineGeo, materials.titaniumTruss);
  spineMesh.rotation.x = Math.PI / 2;
  spineMesh.position.z = 0.2;
  root.add(spineMesh);

  // Forward central research hub & docking port
  const hubGeo = new THREE.CylinderGeometry(0.54, 0.44, 1.05, segs);
  const hubMesh = new THREE.Mesh(hubGeo, materials.ceramicHull);
  hubMesh.rotation.x = Math.PI / 2;
  hubMesh.position.z = -2.55;
  root.add(hubMesh);

  const collarGeo = new THREE.TorusGeometry(0.42, 0.06, 8, segs);
  const dockingCollar = new THREE.Mesh(collarGeo, materials.graphiteThermal);
  dockingCollar.position.z = -3.08;
  root.add(dockingCollar);

  // Communications antenna mast atop forward hub
  const mastGeo = new THREE.CylinderGeometry(0.025, 0.04, 1.15, 6);
  const mastMesh = new THREE.Mesh(mastGeo, materials.titaniumTruss);
  mastMesh.position.set(0, 0.78, -2.55);
  root.add(mastMesh);

  const dishGeo = new THREE.ConeGeometry(0.24, 0.14, lowQuality ? 10 : 16, 1, true);
  const dishMesh = new THREE.Mesh(dishGeo, materials.ceramicHull);
  dishMesh.rotation.x = Math.PI * 0.68;
  dishMesh.position.set(0, 1.32, -2.62);
  root.add(dishMesh);

  // Aft rotating centrifuge habitation ring (z = 1.95, clear of research modules)
  const habitationRing = createHabitationRing(materials, lowQuality);
  habitationRing.group.position.z = 1.95;
  root.add(habitationRing.group);

  // Articulated photovoltaic solar array wings (aft truss at z = 2.95)
  const solarWingLeft = new THREE.Group();
  const solarWingRight = new THREE.Group();
  solarWingLeft.position.set(-0.35, 0, 2.95);
  solarWingRight.position.set(0.35, 0, 2.95);

  const panelGeo = new THREE.BoxGeometry(2.35, 0.025, 0.68);
  const strutGeo = new THREE.BoxGeometry(2.45, 0.045, 0.055);

  const leftPanel = new THREE.Mesh(panelGeo, materials.solarCell);
  leftPanel.position.x = -1.25;
  const leftStrut = new THREE.Mesh(strutGeo, materials.titaniumTruss);
  leftStrut.position.x = -1.25;
  solarWingLeft.add(leftPanel, leftStrut);

  const rightPanel = new THREE.Mesh(panelGeo, materials.solarCell);
  rightPanel.position.x = 1.25;
  const rightStrut = new THREE.Mesh(strutGeo, materials.titaniumTruss);
  rightStrut.position.x = 1.25;
  solarWingRight.add(rightPanel, rightStrut);

  root.add(solarWingLeft, solarWingRight);

  // Instanced research modules along the stationary spine
  const moduleCluster = createInstancedResearchModules(materials, lowQuality);
  root.add(moduleCluster.group);

  // Instanced sequential docking guide lights leading into the forward docking port
  const guideGeo = new THREE.SphereGeometry(0.036, 8, 8);
  const dockingGuides = new THREE.InstancedMesh(guideGeo, materials.guideLight, 8);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 4; i++) {
    const z = -3.25 - i * 0.35;
    dummy.position.set(-0.36, -0.18, z);
    dummy.updateMatrix();
    dockingGuides.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(0.36, -0.18, z);
    dummy.updateMatrix();
    dockingGuides.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  dockingGuides.instanceMatrix.needsUpdate = true;
  root.add(dockingGuides);

  // Navigation beacons on antenna mast and aft spine
  const beaconGeo = new THREE.SphereGeometry(0.045, 8, 8);
  const beaconTop = new THREE.Mesh(beaconGeo, materials.beaconGold);
  beaconTop.position.set(0, 1.42, -2.55);
  const beaconAft = new THREE.Mesh(beaconGeo, materials.beaconGold);
  beaconAft.position.set(0, 0.34, 3.25);
  root.add(beaconTop, beaconAft);
  const navBeacons = [beaconTop, beaconAft];

  const dispose = () => {
    spineGeo.dispose();
    hubGeo.dispose();
    collarGeo.dispose();
    mastGeo.dispose();
    dishGeo.dispose();
    panelGeo.dispose();
    strutGeo.dispose();
    guideGeo.dispose();
    beaconGeo.dispose();
    habitationRing.dispose();
    moduleCluster.dispose();
  };

  return {
    root,
    habitationRing,
    solarWingLeft,
    solarWingRight,
    moduleCluster,
    dockingGuides,
    navBeacons,
    dispose,
  };
}

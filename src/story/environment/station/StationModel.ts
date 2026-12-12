import * as THREE from 'three';
import { StationMaterialSet } from '@/story/environment/station/StationMaterials';

export interface StationModelHandle {
  root: THREE.Group;
  solarWingGroup: THREE.Group;
  commsDish: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the original OCS-03 — Mission Control Orbital Command Station:
 * - Central titanium structural spine with instanced truss ribs
 * - Pressurized ceramic command & operations modules with observation windows
 * - Forward docking collar & aft propulsion/attitude cluster
 * - Articulated twin photovoltaic solar array wings & thermal radiator fins
 * - Rotating high-gain parabolic communications dish
 */
export function createStationModel(
  materials: StationMaterialSet,
  lowQuality: boolean
): StationModelHandle {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const segs = lowQuality ? 12 : 20;

  // 1. Central structural spine along Z
  const spineGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 4.4, 8));
  const spine = new THREE.Mesh(spineGeo, materials.titaniumTruss);
  spine.rotation.x = Math.PI / 2;
  root.add(spine);

  // Instanced structural collar ribs along the spine
  const ribCount = 6;
  const ribGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.028, 6, 12));
  const ribs = new THREE.InstancedMesh(ribGeo, materials.titaniumTruss, ribCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    dummy.position.set(0, 0, -1.7 + i * 0.68);
    dummy.updateMatrix();
    ribs.setMatrixAt(i, dummy.matrix);
  }
  ribs.instanceMatrix.needsUpdate = true;
  root.add(ribs);

  // 2. Pressurized command hub & operations compartments
  const commandHubGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 1.35, 8));
  const commandHub = new THREE.Mesh(commandHubGeo, materials.ceramicHull);
  commandHub.rotation.x = Math.PI / 2;
  commandHub.position.z = -0.55;
  root.add(commandHub);

  const aftModuleGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.42, 1.4, segs));
  const aftModule = new THREE.Mesh(aftModuleGeo, materials.ceramicHull);
  aftModule.rotation.x = Math.PI / 2;
  aftModule.position.z = 1.05;
  root.add(aftModule);

  // Lateral pressurized laboratory pods
  const podGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 1.25, 8));
  const portPod = new THREE.Mesh(podGeo, materials.ceramicHull);
  portPod.rotation.z = Math.PI / 2;
  portPod.position.set(-0.95, 0, -0.55);

  const starboardPod = new THREE.Mesh(podGeo, materials.ceramicHull);
  starboardPod.rotation.z = Math.PI / 2;
  starboardPod.position.set(0.95, 0, -0.55);
  root.add(portPod, starboardPod);

  // Observation window strips on command hub
  const windowGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.08, 0.05));
  const windowFore = new THREE.Mesh(windowGeo, materials.observationWindow);
  windowFore.position.set(0, 0.36, -1.21);
  const windowPort = new THREE.Mesh(windowGeo, materials.observationWindow);
  windowPort.rotation.y = Math.PI / 2;
  windowPort.position.set(-0.56, 0.14, -0.55);
  root.add(windowFore, windowPort);

  // Forward docking collar (-Z)
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 0.45, 12));
  const collar = new THREE.Mesh(collarGeo, materials.graphiteThermal);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = -1.45;
  root.add(collar);

  // 3. Articulated twin photovoltaic solar array wings
  const solarWingGroup = new THREE.Group();
  solarWingGroup.position.set(0, 0, 0.45);

  const boomGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 6.2, 8));
  const boom = new THREE.Mesh(boomGeo, materials.titaniumTruss);
  boom.rotation.z = Math.PI / 2;
  solarWingGroup.add(boom);

  const panelGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.025, 0.78));
  const panelPositions: [number, number, number][] = [
    [-1.85, 0, 0.48],
    [-1.85, 0, -0.48],
    [1.85, 0, 0.48],
    [1.85, 0, -0.48],
  ];
  panelPositions.forEach(([x, y, z]) => {
    const panel = new THREE.Mesh(panelGeo, materials.solarArray);
    panel.position.set(x, y, z);
    solarWingGroup.add(panel);
  });
  root.add(solarWingGroup);

  // 4. Thermal radiator fins (instanced perpendicular to solar boom)
  const radGeo = trackGeo(new THREE.BoxGeometry(0.02, 1.35, 0.48));
  const radiators = new THREE.InstancedMesh(radGeo, materials.graphiteThermal, 4);
  const radOffsets: [number, number, number][] = [
    [0, 0.95, 0.95],
    [0, -0.95, 0.95],
    [0, 0.85, 1.55],
    [0, -0.85, 1.55],
  ];
  radOffsets.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    radiators.setMatrixAt(idx, dummy.matrix);
  });
  radiators.instanceMatrix.needsUpdate = true;
  root.add(radiators);

  // 5. Parabolic high-gain communications dish (LatheGeometry)
  const dishPoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const r = (i / 8) * 0.58;
    const y = r * r * 0.45;
    dishPoints.push(new THREE.Vector2(r, y));
  }
  const dishGeo = trackGeo(new THREE.LatheGeometry(dishPoints, lowQuality ? 14 : 24));
  const commsDish = new THREE.Mesh(dishGeo, materials.ceramicHull);
  commsDish.position.set(0, 0.78, -0.4);
  commsDish.rotation.x = -0.35;
  root.add(commsDish);

  // 6. Restrained navigation beacons
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 8));
  const beaconTop = new THREE.Mesh(beaconGeo, materials.beaconGold);
  beaconTop.position.set(0, 1.68, 1.25);
  const beaconPort = new THREE.Mesh(beaconGeo, materials.beaconBlue);
  beaconPort.position.set(-2.95, 0, 0.45);
  const beaconStarboard = new THREE.Mesh(beaconGeo, materials.beaconBlue);
  beaconStarboard.position.set(2.95, 0, 0.45);
  root.add(beaconTop, beaconPort, beaconStarboard);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
  };

  return {
    root,
    solarWingGroup,
    commsDish,
    dispose,
  };
}

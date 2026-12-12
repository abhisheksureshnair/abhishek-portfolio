import * as THREE from 'three';
import {
  RESEARCH_PROJECTS,
  ResearchProjectPreset,
} from '@/story/config/researchProjectPresets';
import { ResearchStationMaterials } from '@/story/environment/research/ResearchStationMaterials';

export interface InstancedResearchModulesHandle {
  group: THREE.Group;
  hitTarget: THREE.InstancedMesh;
  modules: {
    preset: ResearchProjectPreset;
    anchor: THREE.Object3D;
    setHighlight: (selected: boolean, pulse: number, visibility: number) => void;
    dispose: () => void;
  }[];
  dispose: () => void;
}

/**
 * Renders all 6 ORS-05 research modules using instanced static hulls,
 * structural struts, and thermal radiator fins while preserving per-module
 * highlight accents, deterministic instanceId raycasting, and world-space anchors.
 */
export function createInstancedResearchModules(
  materials: ResearchStationMaterials,
  lowQuality: boolean
): InstancedResearchModulesHandle {
  const group = new THREE.Group();
  const count = RESEARCH_PROJECTS.length;
  const segs = lowQuality ? 8 : 14;

  const bodyGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.68, segs);
  const strutGeo = new THREE.BoxGeometry(0.79, 0.09, 0.09);
  const finGeo = new THREE.BoxGeometry(0.03, 0.42, 0.28);
  const viewportGeo = new THREE.BoxGeometry(0.28, 0.07, 0.5);
  const beaconGeo = new THREE.SphereGeometry(0.042, 8, 8);

  const instancedBodies = new THREE.InstancedMesh(
    bodyGeo,
    materials.ceramicHull,
    count
  );
  instancedBodies.userData.isResearchModuleGroup = true;

  const instancedStruts = new THREE.InstancedMesh(
    strutGeo,
    materials.titaniumTruss,
    count
  );
  const instancedFins = new THREE.InstancedMesh(
    finGeo,
    materials.graphiteThermal,
    count
  );

  const dummy = new THREE.Object3D();
  const modules: InstancedResearchModulesHandle['modules'] = [];

  RESEARCH_PROJECTS.forEach((preset, idx) => {
    const [mx, my, mz] = preset.moduleOffset;
    const signX = mx >= 0 ? -1 : 1;
    const strutLen = Math.abs(mx) - 0.36;

    // Hull instance
    dummy.position.set(mx, my, mz);
    dummy.rotation.set(0, 0, Math.PI / 2);
    dummy.updateMatrix();
    instancedBodies.setMatrixAt(idx, dummy.matrix);

    // Structural strut instance
    dummy.position.set(mx + signX * (0.34 + strutLen * 0.5), my, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    instancedStruts.setMatrixAt(idx, dummy.matrix);

    // Thermal radiator fin instance
    dummy.position.set(mx - signX * 0.36, my, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    instancedFins.setMatrixAt(idx, dummy.matrix);

    // Per-module anchor & highlight accent meshes
    const anchor = new THREE.Group();
    anchor.position.set(mx, my, mz);

    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C7D6EA'),
      emissive: new THREE.Color('#6499C9'),
      emissiveIntensity: 0.45,
      metalness: 0.2,
      roughness: 0.25,
      transparent: true,
      opacity: 1,
    });

    const viewportMesh = new THREE.Mesh(viewportGeo, accentMat);
    const beaconMesh = new THREE.Mesh(beaconGeo, accentMat);
    beaconMesh.position.set(-signX * 0.16, 0.27, 0);
    anchor.add(viewportMesh, beaconMesh);
    group.add(anchor);

    modules.push({
      preset,
      anchor,
      setHighlight: (selected: boolean, pulse: number, visibility: number) => {
        if (selected) {
          accentMat.emissive.set('#C69C63');
          accentMat.emissiveIntensity = 1.25 + 0.35 * pulse;
        } else {
          accentMat.emissive.set('#6499C9');
          accentMat.emissiveIntensity = 0.4 + 0.12 * pulse;
        }
        accentMat.opacity = visibility;
      },
      dispose: () => {
        accentMat.dispose();
      },
    });
  });

  instancedBodies.instanceMatrix.needsUpdate = true;
  instancedStruts.instanceMatrix.needsUpdate = true;
  instancedFins.instanceMatrix.needsUpdate = true;

  group.add(instancedBodies, instancedStruts, instancedFins);

  const dispose = () => {
    bodyGeo.dispose();
    strutGeo.dispose();
    finGeo.dispose();
    viewportGeo.dispose();
    beaconGeo.dispose();
    modules.forEach((m) => m.dispose());
  };

  return {
    group,
    hitTarget: instancedBodies,
    modules,
    dispose,
  };
}

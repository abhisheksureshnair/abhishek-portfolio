import * as THREE from 'three';

export interface ResearchStationMaterials {
  ceramicHull: THREE.MeshStandardMaterial;
  titaniumTruss: THREE.MeshStandardMaterial;
  graphiteThermal: THREE.MeshStandardMaterial;
  solarCell: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  guideLight: THREE.MeshBasicMaterial;
  beaconGold: THREE.MeshBasicMaterial;
  hitMaterial: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createResearchStationMaterials(
  lowQuality: boolean
): ResearchStationMaterials {
  const ceramicHull = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#DCE3EE'),
    metalness: 0.24,
    roughness: 0.48,
    transparent: true,
    opacity: 1,
  });

  const titaniumTruss = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7C8B9E'),
    metalness: lowQuality ? 0.55 : 0.78,
    roughness: 0.36,
    transparent: true,
    opacity: 1,
  });

  const graphiteThermal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B2432'),
    metalness: 0.44,
    roughness: 0.64,
    transparent: true,
    opacity: 1,
  });

  const solarCell = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0E1E38'),
    metalness: 0.68,
    roughness: 0.25,
    transparent: true,
    opacity: 1,
  });

  const windowGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#DCE8F7'),
    emissive: new THREE.Color('#6499C9'),
    emissiveIntensity: 0.55,
    metalness: 0.15,
    roughness: 0.22,
    transparent: true,
    opacity: 1,
  });

  const guideLight = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#6499C9'),
    transparent: true,
    opacity: 0.85,
  });

  const beaconGold = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#C69C63'),
    transparent: true,
    opacity: 0.85,
  });

  const hitMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const dispose = () => {
    ceramicHull.dispose();
    titaniumTruss.dispose();
    graphiteThermal.dispose();
    solarCell.dispose();
    windowGlow.dispose();
    guideLight.dispose();
    beaconGold.dispose();
    hitMaterial.dispose();
  };

  return {
    ceramicHull,
    titaniumTruss,
    graphiteThermal,
    solarCell,
    windowGlow,
    guideLight,
    beaconGold,
    hitMaterial,
    dispose,
  };
}

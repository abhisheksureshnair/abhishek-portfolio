import * as THREE from 'three';

export interface StationMaterialSet {
  ceramicHull: THREE.MeshStandardMaterial;
  titaniumTruss: THREE.MeshStandardMaterial;
  graphiteThermal: THREE.MeshStandardMaterial;
  solarArray: THREE.MeshStandardMaterial;
  observationWindow: THREE.MeshStandardMaterial;
  beaconGold: THREE.MeshBasicMaterial;
  beaconBlue: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createHullPanelTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#e2e8f2';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(20, 32, 50, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(size, i + 0.5);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(130, 145, 168, 0.12)';
  ctx.fillRect(32, 32, 64, 32);
  ctx.fillRect(128, 96, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSolarGridTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0c1b2e';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(100, 153, 201, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, size);
    ctx.stroke();
  }
  for (let j = 0; j <= size; j += 32) {
    ctx.beginPath();
    ctx.moveTo(0, j + 0.5);
    ctx.lineTo(size, j + 0.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStationMaterials(lowQuality: boolean): StationMaterialSet {
  const hullTex = lowQuality ? null : createHullPanelTexture();
  const solarTex = lowQuality ? null : createSolarGridTexture();

  const ceramicHull = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E2E8F2'),
    map: hullTex,
    metalness: lowQuality ? 0.15 : 0.24,
    roughness: 0.38,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 1,
  });

  const titaniumTruss = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7D8B9E'),
    metalness: 0.82,
    roughness: 0.3,
    envMapIntensity: 1.0,
    transparent: true,
    opacity: 1,
  });

  const graphiteThermal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B2331'),
    metalness: 0.55,
    roughness: 0.52,
    envMapIntensity: 0.75,
    transparent: true,
    opacity: 1,
  });

  const solarArray = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#132944'),
    map: solarTex,
    metalness: 0.78,
    roughness: 0.22,
    envMapIntensity: 1.1,
    transparent: true,
    opacity: 1,
  });

  const observationWindow = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F3D5A5'),
    emissive: new THREE.Color('#C69C63'),
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 1,
  });

  const beaconGold = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#C69C63'),
    transparent: true,
    opacity: 0.9,
  });

  const beaconBlue = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#6499C9'),
    transparent: true,
    opacity: 0.85,
  });

  const dispose = () => {
    ceramicHull.dispose();
    titaniumTruss.dispose();
    graphiteThermal.dispose();
    solarArray.dispose();
    observationWindow.dispose();
    beaconGold.dispose();
    beaconBlue.dispose();
    hullTex?.dispose();
    solarTex?.dispose();
  };

  return {
    ceramicHull,
    titaniumTruss,
    graphiteThermal,
    solarArray,
    observationWindow,
    beaconGold,
    beaconBlue,
    dispose,
  };
}

import * as THREE from 'three';

export interface SpacecraftMaterialSet {
  hullPrimary: THREE.MeshStandardMaterial;
  hullGraphite: THREE.MeshStandardMaterial;
  cockpitGlass: THREE.MeshStandardMaterial;
  navLightPort: THREE.MeshBasicMaterial;
  navLightStarboard: THREE.MeshBasicMaterial;
  navLightStrobe: THREE.MeshBasicMaterial;
  panelDetailTexture: THREE.CanvasTexture | null;
  dispose: () => void;
}

/**
 * Generates a compact 256x256 procedural aerospace panel seam texture
 * for subtle metallic surface variation without large external image downloads.
 */
function createPanelDetailTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#e6ebf3';
  ctx.fillRect(0, 0, size, size);

  // Subtle aerospace panel grid & tonal variation
  ctx.strokeStyle = 'rgba(18, 28, 45, 0.14)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(size, i + 0.5);
    ctx.stroke();
  }

  // Subtle alternating thermal tile shades
  ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.fillRect(32, 64, 64, 32);
  ctx.fillRect(160, 128, 64, 64);
  ctx.fillRect(64, 192, 96, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createSpacecraftMaterials(lowQuality: boolean): SpacecraftMaterialSet {
  const panelDetailTexture = lowQuality ? null : createPanelDetailTexture();

  const hullPrimary = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E7ECF4'),
    map: panelDetailTexture,
    metalness: lowQuality ? 0.15 : 0.32,
    roughness: lowQuality ? 0.5 : 0.36,
    envMapIntensity: 0.9,
  });

  const hullGraphite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B2434'),
    metalness: 0.58,
    roughness: 0.44,
    envMapIntensity: 0.8,
  });

  const cockpitGlass = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#09101C'),
    metalness: 0.85,
    roughness: 0.12,
    envMapIntensity: 1.15,
  });

  const navLightPort = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#C94A4A'),
    transparent: true,
    opacity: 0.9,
  });

  const navLightStarboard = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#6499C9'),
    transparent: true,
    opacity: 0.9,
  });

  const navLightStrobe = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#E7ECF4'),
    transparent: true,
    opacity: 0.85,
  });

  const dispose = () => {
    hullPrimary.dispose();
    hullGraphite.dispose();
    cockpitGlass.dispose();
    navLightPort.dispose();
    navLightStarboard.dispose();
    navLightStrobe.dispose();
    panelDetailTexture?.dispose();
  };

  return {
    hullPrimary,
    hullGraphite,
    cockpitGlass,
    navLightPort,
    navLightStarboard,
    navLightStrobe,
    panelDetailTexture,
    dispose,
  };
}

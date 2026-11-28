import * as THREE from 'three';

const textureCache = new Map<string, THREE.Texture>();

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createOffscreenCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof window === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Concrete Sidewalk Paver Texture
 * Architectural precast paving slabs with subtle per-tile tonal variation,
 * natural aggregate grain, and crisp expansion joints.
 */
export function getSidewalkPaverTexture(): THREE.CanvasTexture {
  const key = 'sidewalk_paver_v2';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = createOffscreenCanvas(512, 512);
  if (!canvas) return new THREE.CanvasTexture(document?.createElement('canvas') as any);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(314159);

  // Neutral architectural warm grey concrete
  ctx.fillStyle = '#aeb5be';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle per-slab tonal variation across the 4x4 paver grid
  const tileSize = 128;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const shade = Math.round((rng() - 0.5) * 12);
      const r = 174 + shade;
      const g = 181 + shade;
      const b = 190 + shade;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(col * tileSize, row * tileSize, tileSize, tileSize);
    }
  }

  // Micro-texture aggregate noise
  const imgData = ctx.getImageData(0, 0, 512, 512);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (rng() - 0.5) * 14;
    data[i] = Math.min(255, Math.max(0, data[i] + noise));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
  }
  ctx.putImageData(imgData, 0, 0);

  // Paver slab grid expansion joints (4x4 tiles in 512px)
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.lineWidth = 2;

  for (let x = 0; x <= 512; x += tileSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += tileSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, texture);
  return texture;
}

export function getSidewalkNormalTexture(): THREE.CanvasTexture {
  const key = 'sidewalk_normal_v2';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = createOffscreenCanvas(256, 256);
  if (!canvas) return new THREE.CanvasTexture(document?.createElement('canvas') as any);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(271828);

  const heights = new Float32Array(256 * 256);
  const tileSize = 64;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const isJoint = x % tileSize === 0 || y % tileSize === 0;
      heights[y * 256 + x] = isJoint ? 0.0 : 0.25 + rng() * 0.12;
    }
  }

  const imgData = ctx.createImageData(256, 256);
  const data = imgData.data;

  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const idx = y * 256 + x;
      const xLeft = y * 256 + (x > 0 ? x - 1 : 255);
      const xRight = y * 256 + (x < 255 ? x + 1 : 0);
      const yUp = (y > 0 ? y - 1 : 255) * 256 + x;
      const yDown = (y < 255 ? y + 1 : 0) * 256 + x;

      const dx = (heights[xRight] - heights[xLeft]) * 1.8;
      const dy = (heights[yDown] - heights[yUp]) * 1.8;
      const dz = 1.0;

      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const pIdx = idx * 4;
      data[pIdx] = Math.floor(((dx / len) * 0.5 + 0.5) * 255);
      data[pIdx + 1] = Math.floor(((dy / len) * 0.5 + 0.5) * 255);
      data[pIdx + 2] = Math.floor(((dz / len) * 0.5 + 0.5) * 255);
      data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = 4;
  textureCache.set(key, texture);
  return texture;
}

/**
 * Granite Curb Stone Texture
 * Dense, deterministic granite curb stone profile with expansion joints.
 */
export function getCurbStoneTexture(): THREE.CanvasTexture {
  const key = 'curb_stone_v2';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = createOffscreenCanvas(256, 256);
  if (!canvas) return new THREE.CanvasTexture(document?.createElement('canvas') as any);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(654321);

  ctx.fillStyle = '#8b95a1';
  ctx.fillRect(0, 0, 256, 256);

  // Fine granite flecks
  for (let i = 0; i < 420; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.fillStyle = rng() > 0.5 ? '#cbd5e1' : '#475569';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Linear joint grooves along curb blocks
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 8);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, texture);
  return texture;
}

let sharedSidewalkMaterial: THREE.MeshStandardMaterial | null = null;
let sharedCurbMaterial: THREE.MeshStandardMaterial | null = null;

export function getSharedSidewalkMaterial(): THREE.MeshStandardMaterial {
  if (sharedSidewalkMaterial) return sharedSidewalkMaterial;

  const paverTex = getSidewalkPaverTexture();
  const normalTex = getSidewalkNormalTexture();
  sharedSidewalkMaterial = new THREE.MeshStandardMaterial({
    map: paverTex,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.85,
    metalness: 0.03,
    color: '#d4dae2',
  });
  return sharedSidewalkMaterial;
}

export function getSharedCurbMaterial(): THREE.MeshStandardMaterial {
  if (sharedCurbMaterial) return sharedCurbMaterial;

  const curbTex = getCurbStoneTexture();
  sharedCurbMaterial = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.78,
    metalness: 0.06,
    color: '#94a3b8',
  });
  return sharedCurbMaterial;
}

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
 * Realistic Weathered American City Asphalt Texture
 * Deterministic, seamless charcoal-slate aggregate with subtle mineral variation.
 * Base repeat is 1x1; world-space UV scaling is applied on road/intersection geometries
 * so road segments and intersections share identical texel density with zero stretching.
 */
export function getAsphaltDiffuseTexture(): THREE.CanvasTexture {
  const key = 'asphalt_diffuse_v3';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = createOffscreenCanvas(512, 512);
  if (!canvas) return new THREE.CanvasTexture(document?.createElement('canvas') as any);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(40961);

  // Medium weathered charcoal gray base
  ctx.fillStyle = '#474c55';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral grain & bitumen micro-variation
  const imgData = ctx.getImageData(0, 0, 512, 512);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const noise = (rng() - 0.5) * 20;
    data[i] = Math.min(255, Math.max(0, data[i] + noise));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise + 1));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise + 2));
  }
  ctx.putImageData(imgData, 0, 0);

  // Subtle tileable mineral aggregate flecks (wrapped across edges for seamless tiling)
  for (let s = 0; s < 750; s++) {
    const sx = rng() * 512;
    const sy = rng() * 512;
    const radius = 0.5 + rng() * 1.4;
    const isLight = rng() > 0.48;
    ctx.fillStyle = isLight ? 'rgba(148, 163, 184, 0.28)' : 'rgba(30, 35, 42, 0.35)';
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        const px = sx + ox;
        const py = sy + oy;
        if (px < -4 || px > 516 || py < -4 || py > 516) continue;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, texture);
  return texture;
}

export function getAsphaltNormalTexture(): THREE.CanvasTexture {
  const key = 'asphalt_normal_v3';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = createOffscreenCanvas(256, 256);
  if (!canvas) return new THREE.CanvasTexture(document?.createElement('canvas') as any);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(77123);

  const heights = new Float32Array(256 * 256);
  for (let i = 0; i < heights.length; i++) {
    heights[i] = rng() * 0.28;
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

      const dx = (heights[xRight] - heights[xLeft]) * 2.2;
      const dy = (heights[yDown] - heights[yUp]) * 2.2;
      const dz = 1.0;

      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const nx = (dx / len) * 0.5 + 0.5;
      const ny = (dy / len) * 0.5 + 0.5;
      const nz = (dz / len) * 0.5 + 0.5;

      const pIdx = idx * 4;
      data[pIdx] = Math.floor(nx * 255);
      data[pIdx + 1] = Math.floor(ny * 255);
      data[pIdx + 2] = Math.floor(nz * 255);
      data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  texture.anisotropy = 4;
  textureCache.set(key, texture);
  return texture;
}

export function getAsphaltRoughnessTexture(): THREE.CanvasTexture {
  const key = 'asphalt_roughness_v3';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = createOffscreenCanvas(256, 256);
  if (!canvas) return new THREE.CanvasTexture(document?.createElement('canvas') as any);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(99311);

  ctx.fillStyle = '#c8ccd2';
  ctx.fillRect(0, 0, 256, 256);

  const imgData = ctx.getImageData(0, 0, 256, 256);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const noise = (rng() - 0.5) * 24;
    const v = Math.min(248, Math.max(185, 215 + noise));
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  texture.anisotropy = 4;
  textureCache.set(key, texture);
  return texture;
}

let sharedAsphaltMaterial: THREE.MeshStandardMaterial | null = null;

export function getSharedAsphaltMaterial(): THREE.MeshStandardMaterial {
  if (sharedAsphaltMaterial) return sharedAsphaltMaterial;

  const diffuse = getAsphaltDiffuseTexture();
  const normal = getAsphaltNormalTexture();
  const roughness = getAsphaltRoughnessTexture();

  sharedAsphaltMaterial = new THREE.MeshStandardMaterial({
    map: diffuse,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: roughness,
    roughness: 0.88,
    metalness: 0.02,
    color: '#64748b',
  });

  return sharedAsphaltMaterial;
}

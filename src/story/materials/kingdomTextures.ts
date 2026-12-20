import * as THREE from 'three';
import { createSeededRng } from '../islands/proceduralNoise';

export interface ProceduralTextureSet {
  limestoneMap: THREE.CanvasTexture;
  limestoneBump: THREE.CanvasTexture;
  cliffMap: THREE.CanvasTexture;
  cliffBump: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates weathered carved limestone/sandstone ashlar masonry albedo + bump maps.
 * Breaks up flat architectural geometry with courses, warm mineral variation,
 * mortar grooves, and subtle moss/weathering.
 */
function buildLimestoneMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rng = createSeededRng(31415);

  // Mortar base
  col.fillStyle = '#9D8E75';
  col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#383838';
  bmp.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;

  for (let r = 0; r < rows; r++) {
    const blocks = 4;
    const offset = r % 2 === 0 ? 0 : size / (blocks * 2);
    const blockW = size / blocks;
    const y = r * rowH;

    for (let b = -1; b <= blocks; b++) {
      const x = b * blockW + offset;
      const tone = 212 + Math.floor((rng() - 0.5) * 34);
      const warm = Math.floor((rng() - 0.3) * 16);
      col.fillStyle = `rgb(${Math.min(248, tone + warm)}, ${Math.min(238, tone - 8)}, ${Math.max(145, tone - 34)})`;
      col.fillRect(x + 2, y + 2, blockW - 4, rowH - 4);

      const bv = 165 + Math.floor((rng() - 0.5) * 45);
      bmp.fillStyle = `rgb(${bv},${bv},${bv})`;
      bmp.fillRect(x + 2, y + 2, blockW - 4, rowH - 4);
    }
  }

  // Fine mineral grain & subtle lichen/moss speckles
  for (let i = 0; i < 1600; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 0.8 + rng() * 2.2;
    const isMoss = rng() > 0.92;
    col.fillStyle = isMoss
      ? `rgba(88, 108, 72, ${0.08 + rng() * 0.14})`
      : `rgba(110, 92, 68, ${0.04 + rng() * 0.08})`;
    col.beginPath();
    col.arc(px, py, rad, 0, Math.PI * 2);
    col.fill();

    bmp.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.1)';
    bmp.fillRect(px, py, rad, rad);
  }

  return {
    map: configureTexture(cCol, 2, 2, true),
    bump: configureTexture(cBmp, 2, 2, false),
  };
}

/**
 * Generates horizontal geological rock strata maps for eroded floating cliffs.
 */
function buildCliffMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rng = createSeededRng(27182);

  col.fillStyle = '#B8AD9E';
  col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, size, size);

  // Horizontal sedimentary striations
  for (let y = 0; y < size; y += 3) {
    const wave = Math.sin(y * 0.09) * 12 + (rng() - 0.5) * 18;
    const shade = Math.max(95, Math.min(230, Math.floor(178 + wave)));
    col.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.96)}, ${Math.floor(shade * 0.92)})`;
    col.fillRect(0, y, size, 3 + Math.floor(rng() * 2));

    const bv = Math.max(30, Math.min(230, Math.floor(128 + wave * 2.1)));
    bmp.fillStyle = `rgb(${bv},${bv},${bv})`;
    bmp.fillRect(0, y, size, 3);
  }

  // Subtle vertical erosion cracks
  for (let i = 0; i < 42; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const len = 18 + rng() * 68;
    col.strokeStyle = `rgba(60, 56, 52, ${0.12 + rng() * 0.14})`;
    col.lineWidth = 1 + rng() * 1.4;
    col.beginPath();
    col.moveTo(sx, sy);
    col.lineTo(sx + (rng() - 0.5) * 10, sy + len);
    col.stroke();

    bmp.strokeStyle = 'rgba(20, 20, 20, 0.4)';
    bmp.lineWidth = 1.5;
    bmp.beginPath();
    bmp.moveTo(sx, sy);
    bmp.lineTo(sx + (rng() - 0.5) * 10, sy + len);
    bmp.stroke();
  }

  return {
    map: configureTexture(cCol, 4, 2, true),
    bump: configureTexture(cBmp, 4, 2, false),
  };
}

/**
 * Generates scalloped weathered copper-verdigris shingle texture for spire roofs.
 */
function buildRoofMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rng = createSeededRng(16180);

  col.fillStyle = '#3F5A54';
  col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#404040';
  bmp.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off;
      const y = r * rh;
      const shift = Math.floor((rng() - 0.5) * 26);
      col.fillStyle = `rgb(${68 + shift}, ${96 + shift}, ${90 + shift})`;
      col.fillRect(x + 1, y + 1, cw - 2, rh - 2);

      const bv = 140 + Math.floor((rng() - 0.5) * 40);
      bmp.fillStyle = `rgb(${bv},${bv},${bv})`;
      bmp.fillRect(x + 1, y + 1, cw - 2, rh - 3);
    }
  }

  return {
    map: configureTexture(cCol, 2, 2, true),
    bump: configureTexture(cBmp, 2, 2, false),
  };
}

export function createKingdomTextureSet(): ProceduralTextureSet {
  const limestone = buildLimestoneMaps();
  const cliff = buildCliffMaps();
  const roof = buildRoofMaps();

  return {
    limestoneMap: limestone.map,
    limestoneBump: limestone.bump,
    cliffMap: cliff.map,
    cliffBump: cliff.bump,
    roofMap: roof.map,
    roofBump: roof.bump,
    dispose: () => {
      limestone.map.dispose();
      limestone.bump.dispose();
      cliff.map.dispose();
      cliff.bump.dispose();
      roof.map.dispose();
      roof.bump.dispose();
    },
  };
}

import * as THREE from 'three';
import { getCoastlineRadius } from '../../island/islandCoastline';
import { TerrainHeightfield } from './TerrainHeightfield';
import { TerrainQualityLevel, TerrainSurfaceType } from './TerrainTypes';

export interface CoastalTerrainChunk {
  id: string;
  geometry: THREE.BufferGeometry;
  triangleCount: number;
}

const SURFACE_COLORS: Record<TerrainSurfaceType, [number, number, number]> = {
  urban: [0.24, 0.27, 0.31],
  grass: [0.24, 0.42, 0.19],
  soil: [0.36, 0.28, 0.20],
  sand: [0.84, 0.76, 0.56],
  wet_sand: [0.58, 0.51, 0.37],
  rock: [0.44, 0.43, 0.41],
  cliff: [0.33, 0.32, 0.31],
};

/**
 * Generates 4 seamless radial coastal-ring BufferGeometry chunks surrounding
 * the protected 19x19 urban square (|x|,|z| <= 402m).
 * Shared boundary angles guarantee zero cracks between adjacent chunks.
 */
export function buildCoastalTerrainChunks(
  heightfield: TerrainHeightfield,
  quality: TerrainQualityLevel
): CoastalTerrainChunk[] {
  const angularSegsPerChunk = quality === 'low' ? 18 : quality === 'medium' ? 28 : 40;
  const radialSegs = quality === 'low' ? 8 : quality === 'medium' ? 12 : 16;
  const urbanExt = heightfield.config.urbanProtectedHalfExtent;
  const chunks: CoastalTerrainChunk[] = [];

  for (let q = 0; q < 4; q++) {
    const startAngle = (q * Math.PI) / 2;
    const endAngle = ((q + 1) * Math.PI) / 2;

    const cols = angularSegsPerChunk + 1;
    const rows = radialSegs + 1;
    const vertCount = cols * rows;

    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let a = 0; a < cols; a++) {
      const tA = a / angularSegsPerChunk;
      const theta = startAngle + tA * (endAngle - startAngle);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Inner boundary sits cleanly inside the urban square edge (396m) for zero seam
      const innerR = (urbanExt - 4.0) / Math.max(Math.abs(cosT), Math.abs(sinT), 0.001);
      const outerR = getCoastlineRadius(theta) + 20.0;

      for (let rIdx = 0; rIdx < rows; rIdx++) {
        const tR = rIdx / radialSegs;
        const r = innerR + tR * (outerR - innerR);
        const x = cosT * r;
        const z = sinT * r;

        const sample = heightfield.sample(x, z);
        const vIdx = a * rows + rIdx;

        positions[vIdx * 3] = x;
        positions[vIdx * 3 + 1] = sample.height;
        positions[vIdx * 3 + 2] = z;

        normals[vIdx * 3] = sample.normalX;
        normals[vIdx * 3 + 1] = sample.normalY;
        normals[vIdx * 3 + 2] = sample.normalZ;

        const col = SURFACE_COLORS[sample.surface];
        colors[vIdx * 3] = col[0];
        colors[vIdx * 3 + 1] = col[1];
        colors[vIdx * 3 + 2] = col[2];

        uvs[vIdx * 2] = x / 40.0;
        uvs[vIdx * 2 + 1] = z / 40.0;
      }
    }

    for (let a = 0; a < angularSegsPerChunk; a++) {
      for (let rIdx = 0; rIdx < radialSegs; rIdx++) {
        const i0 = a * rows + rIdx;
        const i1 = (a + 1) * rows + rIdx;
        const i2 = (a + 1) * rows + (rIdx + 1);
        const i3 = a * rows + (rIdx + 1);

        indices.push(i0, i1, i2, i0, i2, i3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    chunks.push({
      id: `coastal-chunk-${q}`,
      geometry: geo,
      triangleCount: indices.length / 3,
    });
  }

  return chunks;
}

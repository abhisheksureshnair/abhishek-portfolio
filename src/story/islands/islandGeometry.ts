import * as THREE from 'three';
import { createIslandNoise } from './proceduralNoise';

export interface FloatingIslandOptions {
  radius: number;
  depth: number;
  seed: number;
  radialSegments?: number;
  topHeight?: number;
  flattenCenterRadius?: number;
  /** Optional rim depression for a carved waterfall channel on hero islands. */
  waterfallAngle?: number;
}

// Lifted warm golden-hour palette — prevents dark muddy undersides when multiplied with PBR textures
const COLOR_GRASS = new THREE.Color('#8BA46B');
const COLOR_SUN_GRASS = new THREE.Color('#A6BA7B');
const COLOR_MOSS = new THREE.Color('#647F52');
const COLOR_LIMESTONE = new THREE.Color('#EFE6D5');
const COLOR_SANDSTONE = new THREE.Color('#D9C3A3');
const COLOR_TAUPE = new THREE.Color('#B8A58E');
const COLOR_WARM_SLATE = new THREE.Color('#8F877B');
const TMP_COLOR = new THREE.Color();

/**
 * Generates a broad, naturally eroded floating mesa/plateau BufferGeometry.
 * Avoids symmetrical geometric cones by combining asymmetric harmonic lobes,
 * stepped sedimentary cliff ledges, a broad irregular rocky keel, and warm
 * sunlit limestone-to-sandstone vertex colors.
 */
export function buildFloatingIslandGeometry({
  radius,
  depth,
  seed,
  radialSegments = 52,
  topHeight = 2.4,
  flattenCenterRadius = 0.5,
  waterfallAngle,
}: FloatingIslandOptions): THREE.BufferGeometry {
  const noise = createIslandNoise(seed);
  const ringsTop = 9;
  const ringsSide = 14;
  const totalRings = ringsTop + ringsSide;
  const cols = radialSegments;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Seeded asymmetric offset so the underside keel never aligns dead-center like a cone
  const phaseA = (seed * 0.73) % (Math.PI * 2);
  const phaseB = (seed * 1.41) % (Math.PI * 2);
  const keelOffsetX = Math.cos(phaseA) * radius * 0.14;
  const keelOffsetZ = Math.sin(phaseB) * radius * 0.12;

  const getRimRadius = (angle: number): number => {
    const cx = Math.cos(angle);
    const cz = Math.sin(angle);
    const lobes =
      1.0 +
      Math.sin(angle * 2.0 + phaseA) * 0.12 +
      Math.cos(angle * 3.0 + phaseB) * 0.08;
    const n1 = noise.shape.GetNoise(cx * 16, cz * 16);
    const n2 = noise.cliff.GetNoise(cx * 28, cz * 28);
    return radius * lobes * (0.9 + n1 * 0.18 + n2 * 0.06);
  };

  for (let r = 0; r <= totalRings; r++) {
    const vNorm = r / totalRings;

    for (let c = 0; c <= cols; c++) {
      const uNorm = c / cols;
      const angle = uNorm * Math.PI * 2;
      const rimR = getRimRadius(angle);

      let px = 0;
      let py = 0;
      let pz = 0;

      if (r <= ringsTop) {
        const t = r / ringsTop;
        const rad = rimR * t;
        px = Math.cos(angle) * rad;
        pz = Math.sin(angle) * rad;

        const baseHill = noise.top.GetNoise(px, pz) * topHeight;
        const flatMask = Math.max(0, Math.min(1, (t - flattenCenterRadius) / (1 - flattenCenterRadius)));
        const smoothFlat = flatMask * flatMask * (3 - 2 * flatMask);
        const rimDrop = Math.pow(t, 4.0) * 1.05;
        py = 2.4 + baseHill * (0.1 + smoothFlat * 0.9) - rimDrop;

        // Slight natural notch along waterfall channel
        if (waterfallAngle !== undefined && t > 0.52) {
          const dAng = Math.abs(Math.atan2(Math.sin(angle - waterfallAngle), Math.cos(angle - waterfallAngle)));
          if (dAng < 0.3) {
            const notch = (1 - dAng / 0.3) * Math.min(1, (t - 0.52) / 0.35);
            py -= notch * 1.05;
          }
        }

        const patch = 0.5 + 0.5 * noise.top.GetNoise(px * 1.5, pz * 1.5);
        TMP_COLOR.copy(COLOR_GRASS).lerp(COLOR_SUN_GRASS, patch * 0.55);
        if (t > 0.7) {
          TMP_COLOR.lerp(COLOR_MOSS, ((t - 0.7) / 0.3) * 0.5);
        }
        if (t > 0.9) {
          TMP_COLOR.lerp(COLOR_LIMESTONE, ((t - 0.9) / 0.1) * 0.65);
        }
      } else {
        // Broad stratified cliff face curving under into an irregular rocky keel
        const t = (r - ringsTop) / ringsSide; // 0 at rim -> 1 at underside base
        // Keep upper 45% steep & blocky like real cliffs before curving underneath
        const cliffProfile =
          t < 0.42
            ? 1.0 - t * 0.18
            : Math.pow(Math.max(0, 1.0 - (t - 0.42) / 0.58), 0.62) * 0.924;

        // Stepped horizontal sedimentary ledges
        const ledge = Math.sin(t * Math.PI * 6.0 + noise.shape.GetNoise(angle * 3.5, t * 4.5) * 1.6) * 0.045;
        const crag = noise.cliff.GetNoise(Math.cos(angle) * 20, t * 22 + seed * 0.01);
        const rad = Math.max(0.05, rimR * (cliffProfile + ledge * (1 - t * 0.6)) * (0.93 + crag * 0.15));

        const shift = Math.pow(t, 1.4);
        px = Math.cos(angle) * rad + keelOffsetX * shift;
        pz = Math.sin(angle) * rad + keelOffsetZ * shift;
        py = 1.35 - Math.pow(t, 1.15) * depth + crag * (0.9 + t * 1.5);

        if (r === totalRings) {
          // Rounded irregular flat-ish underside cap instead of a sharp needle point
          px = keelOffsetX;
          pz = keelOffsetZ;
          py = -depth * 0.92;
        }

        const band = 0.5 + 0.5 * Math.sin(py * 0.78 + crag * 2.2);
        if (t < 0.34) {
          TMP_COLOR.copy(COLOR_LIMESTONE).lerp(COLOR_SANDSTONE, band * 0.55);
          TMP_COLOR.lerp(COLOR_MOSS, Math.max(0, 1 - t / 0.14) * 0.35);
        } else if (t < 0.7) {
          TMP_COLOR.copy(COLOR_SANDSTONE).lerp(COLOR_TAUPE, (t - 0.34) / 0.36);
        } else {
          TMP_COLOR.copy(COLOR_TAUPE).lerp(COLOR_WARM_SLATE, (t - 0.7) / 0.3);
        }
      }

      positions.push(px, py, pz);
      colors.push(TMP_COLOR.r, TMP_COLOR.g, TMP_COLOR.b);
      uvs.push(uNorm, vNorm);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < totalRings; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + stride;
      const d = b + 1;
      const e = a + 1;
      indices.push(a, e, b);
      indices.push(b, e, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Generates a broad weathered boulder/ledge geometry for secondary cliff masses
 * and mossy flank islets (replaces spiky vertical shards).
 */
export function buildRockSpireGeometry(seed: number): THREE.BufferGeometry {
  const geom = new THREE.DodecahedronGeometry(1, 1);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const noise = createIslandNoise(seed);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.78 + 0.3 * (0.5 + 0.5 * noise.cliff.GetNoise(x * 1.4, y * 1.4 + z * 1.4));
    // Broad natural rock mass proportions (wider than tall)
    pos.setXYZ(i, x * n * 1.25, y * n * 0.85, z * n * 1.15);
  }

  geom.computeVertexNormals();
  return geom;
}

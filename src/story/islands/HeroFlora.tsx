'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeededRng } from './proceduralNoise';
import { loadStoryGlb } from './useStoryGlb';
import { USE_HERO_ISLAND_V2 } from '../config/kingdomConfig';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

interface HeroFloraProps {
  quality: QualityTier;
}

interface Placement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  colorHex?: string;
}

interface VegAssets {
  geoms: Record<string, THREE.BufferGeometry>;
  atlasTex: THREE.Texture | null;
  islandRoot: THREE.Object3D | null;
}

function pointToSegDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function isProtectedCorridor(x: number, z: number): boolean {
  if (Math.abs(x) < 10.6 && z > -24 && z < 34) return true;
  if (Math.abs(x) < 16.5 && z > -9 && z < 5.0) return true;
  if (pointToSegDist(x, z, -4.5, -21.0, -16.0, -44.0) < 6.5) return true;
  if (Math.hypot(x - 27.5, z - 11.0) < 8.5 || Math.hypot(x - 29.5, z - 1.8) < 7.5) return true;
  return false;
}

function buildWindVertexReplacement(strength: number, isCrown: boolean): string {
  return `#include <begin_vertex>
  float phase = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.31;
  float mask = ${
    isCrown
      ? 'clamp(length(position.xz) * 0.22 + max(0.0, position.y - 3.5) * 0.14, 0.0, 1.0)'
      : 'clamp(abs(position.y) * 0.85, 0.0, 1.0)'
  };
  float gust = sin(uWindTime * 1.65 + phase) * ${strength.toFixed(3)};
  float flutter = cos(uWindTime * 3.4 + phase * 1.7 + position.x) * ${(strength * 0.35).toFixed(3)};
  transformed.x += (gust + flutter) * mask;
  transformed.z += (gust * 0.55 - flutter * 0.4) * mask;`;
}

function bakeMeshGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  mesh.updateMatrix();
  const geom = mesh.geometry.clone();
  const pos = geom.getAttribute('position');
  if (pos && !(pos.array instanceof Float32Array)) {
    const f32 = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      f32[i * 3] = v.x;
      f32[i * 3 + 1] = v.y;
      f32[i * 3 + 2] = v.z;
    }
    geom.setAttribute('position', new THREE.BufferAttribute(f32, 3));
  }
  const norm = geom.getAttribute('normal');
  if (norm && !(norm.array instanceof Float32Array)) {
    const f32 = new Float32Array(norm.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < norm.count; i++) {
      v.fromBufferAttribute(norm, i);
      f32[i * 3] = v.x;
      f32[i * 3 + 1] = v.y;
      f32[i * 3 + 2] = v.z;
    }
    geom.setAttribute('normal', new THREE.BufferAttribute(f32, 3));
  }
  geom.applyMatrix4(mesh.matrix);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Phase 3.9.1 High-Quality Vegetation Reconstruction.
 * - Grounds every Hero Island instance via downward Raycaster against the active island terrain
 * - Synchronizes animated foliage shadows via customDepthMaterial
 * - Zero ref mutation during render (0 ESLint warnings)
 */
export const HeroFlora: React.FC<HeroFloraProps> = ({ quality }) => {
  const [assets, setAssets] = useState<VegAssets | null>(null);
  const meshRefs = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const groundGroupRef = useRef<THREE.Group>(null);
  const windTimeUniformRef = useRef({ value: 0 });

  useEffect(() => {
    let active = true;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const islandUrl = search.includes('island=v1')
      ? '/story/models/hero-floating-island.glb'
      : USE_HERO_ISLAND_V2 || search.includes('island=v2')
        ? '/story/models/hero-floating-island-v2.glb'
        : '/story/models/hero-floating-island.glb';

    Promise.all([loadStoryGlb('/story/models/vegetation-library-v2.glb'), loadStoryGlb(islandUrl)])
      .then(([vegGltf, islandGltf]) => {
        if (!active) return;
        const geoms: Record<string, THREE.BufferGeometry> = {};
        let atlasTex: THREE.Texture | null = null;

        vegGltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            geoms[child.name] = bakeMeshGeometry(child);
            const mat = child.material as THREE.MeshStandardMaterial;
            if (!atlasTex && mat?.map) {
              atlasTex = mat.map;
              atlasTex.colorSpace = THREE.SRGBColorSpace;
              atlasTex.needsUpdate = true;
            }
          }
        });
        islandGltf.scene.updateMatrixWorld(true);
        setAssets({ geoms, atlasTex, islandRoot: islandGltf.scene });
      })
      .catch((err: unknown) => {
        console.warn('HeroFlora failed to load vegetation-library-v2.glb:', err);
      });

    return () => {
      active = false;
    };
  }, []);

  const { barkMat, palmBarkMat, treeFoliageMat, treeDepthMat, groundFoliageMat } = useMemo(() => {
    const bark = new THREE.MeshStandardMaterial({ color: '#5E4938', roughness: 0.92, metalness: 0.0 });
    const palmBark = new THREE.MeshStandardMaterial({ color: '#6E5844', roughness: 0.90, metalness: 0.0 });

    const treeFoliageMat = new THREE.MeshStandardMaterial({
      map: assets?.atlasTex ?? null,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.80,
      metalness: 0.0,
      emissive: '#223816',
      emissiveIntensity: 0.25,
    });
    treeFoliageMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeUniformRef.current;
      shader.vertexShader =
        `uniform float uWindTime;\n` +
        shader.vertexShader.replace('#include <begin_vertex>', buildWindVertexReplacement(0.14, true));
    };
    treeFoliageMat.customProgramCacheKey = () => 'veg-wind-0.140-c';

    const groundFoliageMat = new THREE.MeshStandardMaterial({
      map: assets?.atlasTex ?? null,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.80,
      metalness: 0.0,
      emissive: '#243C18',
      emissiveIntensity: 0.28,
    });
    groundFoliageMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeUniformRef.current;
      shader.vertexShader =
        `uniform float uWindTime;\n` +
        shader.vertexShader.replace('#include <begin_vertex>', buildWindVertexReplacement(0.09, false));
    };
    groundFoliageMat.customProgramCacheKey = () => 'veg-wind-0.090-g';

    // Synchronized depth material so animated crown shadows match swaying foliage silhouettes
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: assets?.atlasTex ?? null,
      alphaTest: 0.45,
    });
    depthMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeUniformRef.current;
      shader.vertexShader =
        `uniform float uWindTime;\n` +
        shader.vertexShader.replace('#include <begin_vertex>', buildWindVertexReplacement(0.14, true));
    };
    depthMat.customProgramCacheKey = () => 'veg-depth-wind-0.140-c';

    return {
      barkMat: bark,
      palmBarkMat: palmBark,
      treeFoliageMat,
      treeDepthMat: depthMat,
      groundFoliageMat,
    };
  }, [assets]);

  useEffect(() => {
    return () => {
      barkMat.dispose();
      palmBarkMat.dispose();
      treeFoliageMat.dispose();
      treeDepthMat.dispose();
      groundFoliageMat.dispose();
    };
  }, [barkMat, palmBarkMat, treeFoliageMat, treeDepthMat, groundFoliageMat]);

  // Ground-sampled natural cluster placements
  const placements = useMemo(() => {
    const rng = createSeededRng(3909);
    const mult = quality === 'low' ? 0.38 : quality === 'medium' ? 0.72 : 1.0;

    const raycaster = new THREE.Raycaster();
    const rayOrigin = new THREE.Vector3();
    const rayDir = new THREE.Vector3(0, -1, 0);
    const islandRoot = assets?.islandRoot ?? null;

    const sampleGroundY = (x: number, z: number, fallbackY: number): number => {
      if (!islandRoot) return fallbackY;
      rayOrigin.set(x, 18.0, z);
      raycaster.set(rayOrigin, rayDir);
      const hits = raycaster.intersectObject(islandRoot, true);
      if (hits.length > 0 && hits[0].point.y > 0.5 && hits[0].point.y < 6.5) {
        return hits[0].point.y;
      }
      return fallbackY;
    };

    const buckets: Record<string, Placement[]> = {
      Palm_A: [],
      Palm_B: [],
      Palm_C: [],
      Broadleaf_A: [],
      Broadleaf_B: [],
      Broadleaf_C: [],
      Cypress_A: [],
      Cypress_B: [],
      Shrub_A: [],
      Shrub_B: [],
      Fern_Cluster: [],
      Tropical_Plant: [],
      Wildflower_Cluster: [],
      Grass_Clump: [],
      Hanging_Ivy: [],
    };

    const addCluster = (cx: number, cz: number, kind: 'grove' | 'palm_coast' | 'garden', fixedY?: number) => {
      const cy = fixedY ?? sampleGroundY(cx, cz, 2.22);

      if (kind === 'garden') {
        const sVariant = rng() > 0.5 ? 'Shrub_A' : 'Shrub_B';
        buckets[sVariant].push({ x: cx, y: cy, z: cz, scale: 0.75 + rng() * 0.35, rotY: rng() * Math.PI * 2 });
        buckets['Fern_Cluster'].push({
          x: cx + (rng() - 0.5) * 1.4,
          y: cy,
          z: cz + (rng() - 0.5) * 1.6,
          scale: 0.75 + rng() * 0.4,
          rotY: rng() * Math.PI * 2,
        });
        buckets['Wildflower_Cluster'].push({
          x: cx + (rng() - 0.5) * 1.3,
          y: cy,
          z: cz + (rng() - 0.5) * 1.8,
          scale: 0.8 + rng() * 0.45,
          rotY: rng() * Math.PI * 2,
        });
        if (rng() > 0.45) {
          buckets['Tropical_Plant'].push({
            x: cx + (rng() - 0.5) * 1.1,
            y: cy,
            z: cz + (rng() - 0.5) * 1.2,
            scale: 0.75 + rng() * 0.35,
            rotY: rng() * Math.PI * 2,
          });
        }
        return;
      }

      if (kind === 'palm_coast') {
        const pKey = (['Palm_A', 'Palm_B', 'Palm_C'] as const)[Math.floor(rng() * 3)];
        buckets[pKey].push({ x: cx, y: cy - 0.14, z: cz, scale: 0.88 + rng() * 0.32, rotY: rng() * Math.PI * 2 });
        const underCount = quality === 'low' ? 1 : 3;
        for (let k = 0; k < underCount; k++) {
          const ox = cx + (rng() - 0.5) * 3.6;
          const oz = cz + (rng() - 0.5) * 3.6;
          if (!isProtectedCorridor(ox, oz)) {
            const oy = fixedY ?? sampleGroundY(ox, oz, cy);
            buckets[k === 0 ? 'Tropical_Plant' : 'Fern_Cluster'].push({
              x: ox,
              y: oy - 0.06,
              z: oz,
              scale: 0.85 + rng() * 0.45,
              rotY: rng() * Math.PI * 2,
            });
          }
        }
        return;
      }

      const isCy = rng() > 0.62;
      const tKey = isCy
        ? rng() > 0.5
          ? 'Cypress_A'
          : 'Cypress_B'
        : (['Broadleaf_A', 'Broadleaf_B', 'Broadleaf_C'] as const)[Math.floor(rng() * 3)];
      buckets[tKey].push({ x: cx, y: cy - 0.18, z: cz, scale: 0.9 + rng() * 0.45, rotY: rng() * Math.PI * 2 });

      const subCount = Math.max(1, Math.round(3 * mult));
      for (let k = 0; k < subCount; k++) {
        const ang = rng() * Math.PI * 2;
        const d = 1.6 + rng() * 2.8;
        const sx = cx + Math.cos(ang) * d;
        const sz = cz + Math.sin(ang) * d;
        if (isProtectedCorridor(sx, sz)) continue;
        const sy = sampleGroundY(sx, sz, cy);
        buckets[rng() > 0.5 ? 'Shrub_A' : 'Shrub_B'].push({
          x: sx,
          y: sy - 0.06,
          z: sz,
          scale: 0.85 + rng() * 0.55,
          rotY: rng() * Math.PI * 2,
        });
        if (rng() > 0.35) {
          const fx = sx + (rng() - 0.5) * 1.4;
          const fz = sz + (rng() - 0.5) * 1.4;
          const fy = sampleGroundY(fx, fz, sy);
          buckets[rng() > 0.45 ? 'Fern_Cluster' : 'Wildflower_Cluster'].push({
            x: fx,
            y: fy - 0.05,
            z: fz,
            scale: 0.8 + rng() * 0.45,
            rotY: rng() * Math.PI * 2,
          });
        }
      }
    };

    // 1. Courtyard Raised Planting Beds
    for (const side of [-1, 1]) {
      const bedCount = quality === 'low' ? 3 : 6;
      for (let i = 0; i < bedCount; i++) {
        const bz = 5.5 + (i / Math.max(1, bedCount - 1)) * 20.5;
        addCluster(side * 8.45, bz, 'garden', 2.62);
      }
    }

    // 2. Hero Island Natural Groves (grounded to actual island surface)
    const groveTarget = Math.round(38 * mult);
    let tries = 0;
    while (
      buckets.Broadleaf_A.length +
        buckets.Broadleaf_B.length +
        buckets.Broadleaf_C.length +
        buckets.Cypress_A.length +
        buckets.Cypress_B.length <
        groveTarget &&
      tries < 500
    ) {
      tries++;
      const ang = rng() * Math.PI * 2;
      const dist = 13.0 + Math.pow(rng(), 0.78) * 32.0;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (isProtectedCorridor(x, z)) continue;
      addCluster(x, z, 'grove');
    }

    // 3. Bridge Abutment & Hero Island Coastal Coconut Palms
    const palmSpots: [number, number, number?][] = [
      [-10.5, -24.5],
      [2.5, -22.5],
      [20.5, 16.0],
      [-21.0, 21.0],
      [18.5, -15.0],
    ];
    const palmLimit = quality === 'low' ? 3 : palmSpots.length;
    for (let i = 0; i < palmLimit; i++) {
      const [px, pz, py] = palmSpots[i];
      addCluster(px, pz, 'palm_coast', py);
    }

    // 4. Ground-sampled Grass Clumps
    const grassCount = Math.round(300 * mult);
    const grassPalette = ['#7C965E', '#8EA86B', '#6A8650', '#9BB373'];
    for (let i = 0; i < grassCount; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 11.2 + Math.pow(rng(), 0.75) * 34.0;
      const gx = Math.cos(ang) * dist;
      const gz = Math.sin(ang) * dist;
      if (isProtectedCorridor(gx, gz)) continue;
      const gy = sampleGroundY(gx, gz, 2.18);
      buckets.Grass_Clump.push({
        x: gx,
        y: gy - 0.06,
        z: gz,
        scale: 0.75 + rng() * 0.85,
        rotY: rng() * Math.PI * 2,
        colorHex: grassPalette[Math.floor(rng() * grassPalette.length)],
      });
    }

    // 5. Cliff-edge & Bridge Abutment Hanging Ivy
    const ivySpots: [number, number, number, number][] = [
      [-8.5, 2.0, -25.5, 0.56],
      [-1.0, 2.0, -21.5, 0.56],
      [25.0, 1.5, 15.0, 0.8],
      [-24.0, 1.5, 14.0, -0.7],
      [16.0, 1.5, 24.0, 0.3],
    ];
    for (const [ix, iy, iz, ry] of ivySpots) {
      buckets.Hanging_Ivy.push({ x: ix, y: iy, z: iz, scale: 1.0, rotY: ry });
    }

    return buckets;
  }, [assets, quality]);

  useEffect(() => {
    if (!assets) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const applyList = (meshKey: string, list: Placement[]) => {
      const mesh = meshRefs.current[meshKey];
      if (!mesh) return;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (p.colorHex) {
          color.set(p.colorHex);
          mesh.setColorAt(i, color);
        }
      }
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    for (const key of ['Palm_A', 'Palm_B', 'Palm_C', 'Broadleaf_A', 'Broadleaf_B', 'Broadleaf_C', 'Cypress_A', 'Cypress_B']) {
      applyList(`${key}_Trunk`, placements[key]);
      applyList(`${key}_Foliage`, placements[key]);
    }
    for (const key of ['Shrub_A', 'Shrub_B', 'Fern_Cluster', 'Tropical_Plant', 'Wildflower_Cluster', 'Grass_Clump', 'Hanging_Ivy']) {
      applyList(key, placements[key]);
    }
  }, [assets, placements]);

  const timeRef = useRef(0);
  const courtyardAnchor = useMemo(() => new THREE.Vector3(0, 2.35, 6), []);

  useFrame(({ camera }, rawDelta) => {
    if (!storyStore.getReducedMotion()) {
      timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1);
      windTimeUniformRef.current.value = timeRef.current;
    }

    if (groundGroupRef.current) {
      const dist = camera.position.distanceTo(courtyardAnchor);
      groundGroupRef.current.visible = storyStore.getProgress() <= 0.19 && dist < 66;
    }
  });

  if (!assets) return null;

  const treePairs = ['Palm_A', 'Palm_B', 'Palm_C', 'Broadleaf_A', 'Broadleaf_B', 'Broadleaf_C', 'Cypress_A', 'Cypress_B'];
  const groundKeys = ['Shrub_A', 'Shrub_B', 'Fern_Cluster', 'Tropical_Plant', 'Wildflower_Cluster', 'Grass_Clump', 'Hanging_Ivy'];

  return (
    <group name="hero-flora-v2">
      {treePairs.map((key) => {
        const list = placements[key];
        const tGeom = assets.geoms[`${key}_Trunk`];
        const fGeom = assets.geoms[`${key}_Foliage`];
        if (!list.length || !tGeom || !fGeom) return null;
        const isPalm = key.startsWith('Palm');
        return (
          <React.Fragment key={key}>
            <instancedMesh
              ref={(el) => {
                meshRefs.current[`${key}_Trunk`] = el;
              }}
              args={[tGeom, isPalm ? palmBarkMat : barkMat, list.length]}
              castShadow={quality !== 'low'}
              receiveShadow={quality !== 'low'}
              frustumCulled={false}
            />
            <instancedMesh
              ref={(el) => {
                meshRefs.current[`${key}_Foliage`] = el;
              }}
              args={[fGeom, treeFoliageMat, list.length]}
              customDepthMaterial={treeDepthMat}
              castShadow={quality === 'high'}
              receiveShadow={quality !== 'low'}
              frustumCulled={false}
            />
          </React.Fragment>
        );
      })}

      <group ref={groundGroupRef}>
        {groundKeys.map((key) => {
          const list = placements[key];
          const geom = assets.geoms[key];
          if (!list.length || !geom) return null;
          return (
            <instancedMesh
              key={key}
              ref={(el) => {
                meshRefs.current[key] = el;
              }}
              args={[geom, groundFoliageMat, list.length]}
              castShadow={false}
              receiveShadow={quality !== 'low'}
              frustumCulled={false}
            />
          );
        })}
      </group>
    </group>
  );
};

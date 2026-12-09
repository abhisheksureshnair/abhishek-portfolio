'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAuthoritativeTerrainHeightfield } from './TerrainHeightfield';
import { generateCoastalVegetation } from './VegetationScatter';
import { sharedAssetCache } from '../assets/AssetCache';
import { getSharedPBRMaterial } from '../assets/MaterialRegistry';
import { TerrainQualityLevel } from './TerrainTypes';
import { worldStore } from '../../stores/worldStore';

interface CoastalVegetationProps {
  quality: TerrainQualityLevel;
}

/**
 * Renders deterministic coastal palms, trees, rocks, and shrubs using 5
 * InstancedMesh draw calls and lightweight vertex-shader wind animation.
 */
export const CoastalVegetation: React.FC<CoastalVegetationProps> = ({ quality }) => {
  const windTimeRef = useRef<{ value: number }>({ value: 0 });

  const instances = useMemo(() => {
    const hf = getAuthoritativeTerrainHeightfield();
    return generateCoastalVegetation(hf, quality);
  }, [quality]);

  const groups = useMemo(() => {
    return {
      palms: instances.filter((i) => i.type === 'palm'),
      trees: instances.filter((i) => i.type === 'tree'),
      rocks: instances.filter((i) => i.type === 'rock'),
      shrubs: instances.filter((i) => i.type === 'shrub'),
    };
  }, [instances]);

  useEffect(() => {
    worldStore.getState().setTerrainTelemetry({
      vegetationInstances: instances.length,
    });
  }, [instances.length]);

  const trunkGeo = useMemo(
    () =>
      sharedAssetCache.getOrCreateGeometry('veg:trunk', () => {
        const g = new THREE.CylinderGeometry(0.18, 0.28, 4.2, 6);
        g.translate(0, 2.1, 0);
        return g;
      }),
    []
  );
  const canopyGeo = useMemo(
    () =>
      sharedAssetCache.getOrCreateGeometry('veg:canopy', () => {
        const g = new THREE.ConeGeometry(2.1, 3.2, 7);
        g.translate(0, 4.4, 0);
        return g;
      }),
    []
  );
  const rockGeo = useMemo(
    () =>
      sharedAssetCache.getOrCreateGeometry('veg:rock', () => {
        const g = new THREE.DodecahedronGeometry(1.1, 0);
        g.scale(1.2, 0.7, 1.0);
        g.translate(0, 0.35, 0);
        return g;
      }),
    []
  );
  const shrubGeo = useMemo(
    () =>
      sharedAssetCache.getOrCreateGeometry('veg:shrub', () => {
        const g = new THREE.IcosahedronGeometry(0.75, 0);
        g.scale(1.1, 0.75, 1.1);
        g.translate(0, 0.35, 0);
        return g;
      }),
    []
  );

  const trunkMat = useMemo(() => getSharedPBRMaterial('wood'), []);
  const rockMat = useMemo(() => getSharedPBRMaterial('stone'), []);
  const foliageMat = useMemo(() => {
    return sharedAssetCache.getOrCreateMaterial('veg:foliage-wind', () => {
      const mat = new THREE.MeshStandardMaterial({
        color: '#2e6f32',
        roughness: 0.85,
        metalness: 0.02,
      });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windTimeRef.current;
        shader.vertexShader =
          'uniform float uWindTime;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             float swayFactor = clamp((position.y - 1.5) * 0.25, 0.0, 1.0);
             transformed.x += sin(uWindTime * 1.6 + position.z * 0.5) * 0.14 * swayFactor;
             transformed.z += cos(uWindTime * 1.3 + position.x * 0.5) * 0.10 * swayFactor;`
          );
      };
      return mat;
    });
  }, []);

  const palmTrunkRef = useRef<THREE.InstancedMesh>(null);
  const palmCanopyRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const treeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const fill = (
      mesh: THREE.InstancedMesh | null,
      items: typeof instances,
      scaleYMult = 1.0
    ) => {
      if (!mesh) return;
      items.forEach((item, idx) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0, item.rotationY, 0);
        dummy.scale.set(item.scale, item.scale * scaleYMult, item.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.count = items.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    fill(palmTrunkRef.current, groups.palms, 1.25);
    fill(palmCanopyRef.current, groups.palms, 1.15);
    fill(treeTrunkRef.current, groups.trees, 0.9);
    fill(treeCanopyRef.current, groups.trees, 1.0);
    fill(rockRef.current, groups.rocks, 1.0);
    fill(shrubRef.current, groups.shrubs, 1.0);
  }, [groups]);

  useFrame((_, delta) => {
    windTimeRef.current.value = (windTimeRef.current.value + Math.min(delta, 0.1)) % 628.318;
  });

  return (
    <group name="coastal-vegetation">
      {groups.palms.length > 0 && (
        <>
          <instancedMesh ref={palmTrunkRef} args={[trunkGeo, trunkMat, groups.palms.length]} />
          <instancedMesh ref={palmCanopyRef} args={[canopyGeo, foliageMat, groups.palms.length]} />
        </>
      )}
      {groups.trees.length > 0 && (
        <>
          <instancedMesh ref={treeTrunkRef} args={[trunkGeo, trunkMat, groups.trees.length]} />
          <instancedMesh ref={treeCanopyRef} args={[canopyGeo, foliageMat, groups.trees.length]} />
        </>
      )}
      {groups.rocks.length > 0 && (
        <instancedMesh ref={rockRef} args={[rockGeo, rockMat, groups.rocks.length]} />
      )}
      {groups.shrubs.length > 0 && (
        <instancedMesh ref={shrubRef} args={[shrubGeo, foliageMat, groups.shrubs.length]} />
      )}
    </group>
  );
};

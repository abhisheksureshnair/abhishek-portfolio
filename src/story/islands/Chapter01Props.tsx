'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStoryGlb } from './useStoryGlb';
import { USE_COURTYARD_V2 } from '../config/kingdomConfig';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

interface Chapter01PropsConfig {
  quality: QualityTier;
}

interface BoulderBatch {
  lod0Mesh: THREE.InstancedMesh;
  matrices: THREE.Matrix4[];
  centers: THREE.Vector3[];
  material: THREE.Material | THREE.Material[];
}

/**
 * Renders Chapter 01 courtyard props (/story/models/chapter01-props.glb) with:
 * - True InstancedMesh distance-based LOD for high-poly boulders (rock_PROXY_5m)
 * - Distance & quality-tier culling for ground-cover ferns and periwinkles
 * - Zero KHR_materials_transmission double-scene pass
 */
export const Chapter01Props: React.FC<Chapter01PropsConfig> = ({ quality }) => {
  const propsScene = useStoryGlb('/story/models/chapter01-props.glb', true, true);
  const groupRef = useRef<THREE.Group>(null);
  const lod1Ref = useRef<THREE.InstancedMesh>(null);
  const groundCoverRefs = useRef<THREE.Object3D[]>([]);
  const boulderBatchRef = useRef<BoulderBatch | null>(null);

  // Lightweight LOD1 rock geometry (~160 tris) for distant boulders (> 32m)
  const boulderLod1Geom = useMemo(() => {
    const geom = new THREE.IcosahedronGeometry(0.95, 1);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = 1.0 + Math.sin(x * 3.2 + z * 2.5) * 0.14 + Math.cos(y * 4.1) * 0.10;
      pos.setXYZ(i, x * n, y * n * 0.78, z * n);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  const boulderLod1Mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#8C8175',
        roughness: 0.92,
        metalness: 0.02,
      }),
    []
  );

  useEffect(() => {
    return () => {
      boulderLod1Geom.dispose();
      boulderLod1Mat.dispose();
    };
  }, [boulderLod1Geom, boulderLod1Mat]);

  useEffect(() => {
    if (!propsScene) return;

    const groundMeshes: THREE.Object3D[] = [];
    let foundBoulder: BoulderBatch | null = null;

    propsScene.updateWorldMatrix(true, true);
    propsScene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const n = child.name || '';
      const isGroundCover = /^(Plane|tree)/.test(n);

      if (isGroundCover) {
        groundMeshes.push(child);
        child.visible = quality !== 'low';
        child.castShadow = false;
        child.receiveShadow = quality !== 'low';
      } else if (/^rock_PROXY_5m/.test(n)) {
        child.castShadow = false;
        child.receiveShadow = quality !== 'low';
        if (child instanceof THREE.InstancedMesh) {
          const matrices: THREE.Matrix4[] = [];
          const centers: THREE.Vector3[] = [];
          const m = new THREE.Matrix4();
          for (let i = 0; i < child.count; i++) {
            child.getMatrixAt(i, m);
            const fullMat = child.matrixWorld.clone().multiply(m);
            matrices.push(fullMat);
            const pos = new THREE.Vector3();
            pos.setFromMatrixPosition(fullMat);
            centers.push(pos);
          }
          foundBoulder = {
            lod0Mesh: child,
            matrices,
            centers,
            material: child.material,
          };
        }
      } else if (/^Lantern_01_glass|^Mesh\.002/.test(n)) {
        child.visible = !USE_COURTYARD_V2 || window.location.search.includes('courtyard=v1');
        child.castShadow = false;
        child.receiveShadow = false;
      } else {
        child.visible = !USE_COURTYARD_V2 || window.location.search.includes('courtyard=v1');
        child.castShadow = quality === 'high';
        child.receiveShadow = quality !== 'low';
      }
    });

    groundCoverRefs.current = groundMeshes;
    boulderBatchRef.current = foundBoulder;
  }, [propsScene, quality]);

  const tempMat = useMemo(() => new THREE.Matrix4(), []);
  const courtyardAnchor = useMemo(() => new THREE.Vector3(0, 2.35, 10), []);

  useFrame(({ camera }) => {
    const p = storyStore.getProgress();
    const distToCourtyard = camera.position.distanceTo(courtyardAnchor);

    // Distance-cull dense ground cover when camera leaves Chapter 01
    const showGround = quality !== 'low' && p <= 0.14 && distToCourtyard < 46;
    const gc = groundCoverRefs.current;
    for (let i = 0; i < gc.length; i++) {
      gc[i].visible = showGround;
    }

    // Distance-based 2-tier LOD for high-poly courtyard boulders
    const batch = boulderBatchRef.current;
    const lod1 = lod1Ref.current;
    if (batch && lod1) {
      if (p > 0.16 || distToCourtyard > 72) {
        batch.lod0Mesh.count = 0;
        lod1.count = 0;
        return;
      }
      let lod0Count = 0;
      let lod1Count = 0;
      const lodSwitchDist = quality === 'high' ? 28 : 22;
      for (let i = 0; i < batch.matrices.length; i++) {
        const d = camera.position.distanceTo(batch.centers[i]);
        if (d < lodSwitchDist) {
          tempMat.copy(batch.lod0Mesh.matrixWorld).invert().multiply(batch.matrices[i]);
          batch.lod0Mesh.setMatrixAt(lod0Count++, tempMat);
        } else if (d < 64) {
          lod1.setMatrixAt(lod1Count++, batch.matrices[i]);
        }
      }
      batch.lod0Mesh.count = lod0Count;
      batch.lod0Mesh.instanceMatrix.needsUpdate = true;
      lod1.count = lod1Count;
      lod1.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} name="chapter-01-props-lod">
      {propsScene && <primitive object={propsScene} position={[0, 0, 0]} />}
      <instancedMesh
        ref={lod1Ref}
        args={[boulderLod1Geom, boulderLod1Mat, 12]}
        count={0}
        receiveShadow={quality !== 'low'}
        frustumCulled={false}
      />
    </group>
  );
};

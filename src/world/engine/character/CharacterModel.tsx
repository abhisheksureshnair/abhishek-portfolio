'use client';

import React, { useEffect, useMemo } from 'react';
import { useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  CHARACTER_ASSET_MANIFEST,
  CharacterClipSet,
  resolveCharacterClips,
} from './CharacterAnimationRegistry';
import { CharacterLODTier } from './CharacterTypes';
import { attachMeshoptToLoader, ensureMeshoptDecoder } from '../assets/MeshoptConfig';

ensureMeshoptDecoder();
useGLTF.preload(CHARACTER_ASSET_MANIFEST.playerModelPath, false, true, attachMeshoptToLoader);
useTexture.preload(CHARACTER_ASSET_MANIFEST.playerDiffusePath);

let cachedDeveloperMaterial: THREE.MeshStandardMaterial | null = null;
let cachedPedestrianMaterials: THREE.MeshStandardMaterial[] | null = null;

function getSharedDeveloperMaterial(diffuseMap: THREE.Texture): THREE.MeshStandardMaterial {
  if (!cachedDeveloperMaterial) {
    diffuseMap.flipY = false;
    diffuseMap.colorSpace = THREE.SRGBColorSpace;
    cachedDeveloperMaterial = new THREE.MeshStandardMaterial({
      map: diffuseMap,
      roughness: 0.62,
      metalness: 0.12,
    });
  }
  return cachedDeveloperMaterial;
}

function getSharedPedestrianMaterial(
  diffuseMap: THREE.Texture,
  variantIndex: number
): THREE.MeshStandardMaterial {
  if (!cachedPedestrianMaterials) {
    diffuseMap.flipY = false;
    diffuseMap.colorSpace = THREE.SRGBColorSpace;
    const tints = ['#e2e8f0', '#cbd5e1', '#bae6fd', '#fde68a', '#d8b4fe', '#bbf7d0'];
    cachedPedestrianMaterials = tints.map(
      (color) =>
        new THREE.MeshStandardMaterial({
          map: diffuseMap,
          color,
          roughness: 0.68,
          metalness: 0.08,
        })
    );
  }
  return cachedPedestrianMaterials[variantIndex % cachedPedestrianMaterials.length];
}

export interface LoadedCharacterInstance {
  object: THREE.Object3D;
  clips: CharacterClipSet;
}

/**
 * Hook that clones the shared Soldier.glb rig via SkeletonUtils and applies
 * shared PBR material without duplicating textures/geometries per instance.
 */
export function useSharedCharacterRig(options: {
  variantIndex?: number;
  isPlayer?: boolean;
  lodTier?: CharacterLODTier;
  onReady?: () => void;
}): LoadedCharacterInstance {
  const { variantIndex = 0, isPlayer = true, lodTier = 'full', onReady } = options;
  const { scene, animations } = useGLTF(
    CHARACTER_ASSET_MANIFEST.playerModelPath,
    false,
    true,
    attachMeshoptToLoader
  );
  const diffuseMap = useTexture(CHARACTER_ASSET_MANIFEST.playerDiffusePath);

  const clips = useMemo(() => resolveCharacterClips(animations), [animations]);

  const cloned = useMemo(() => {
    const instance = clone(scene);
    // Soldier.glb rests facing -Z; rotate PI to align with +Z controller forward
    instance.rotation.y = Math.PI;
    // Normalize 1.832m native height to match 1.75m Jolt capsule
    instance.scale.setScalar(CHARACTER_ASSET_MANIFEST.scaleFactor);

    const mat = isPlayer
      ? getSharedDeveloperMaterial(diffuseMap)
      : getSharedPedestrianMaterial(diffuseMap, variantIndex);

    instance.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = lodTier === 'full';
        mesh.receiveShadow = lodTier === 'full';

        if (mesh.name === 'vanguard_visor') {
          mesh.visible = false;
        } else if (mesh.name === 'vanguard_Mesh') {
          mesh.material = mat;
        }
      }
    });

    return instance;
  }, [scene, diffuseMap, isPlayer, variantIndex, lodTier]);

  useEffect(() => {
    if (cloned && onReady) {
      onReady();
    }
  }, [cloned, onReady]);

  return { object: cloned, clips };
}

/**
 * Lightweight fallback capsule-humanoid rendered if GLB loading fails or suspends.
 */
export const FallbackCharacterCapsule: React.FC = () => (
  <group name="fallback-character-capsule">
    <mesh position={[0, 0.9, 0]} castShadow>
      <capsuleGeometry args={[0.28, 0.9, 6, 12]} />
      <meshStandardMaterial color="#38bdf8" roughness={0.5} />
    </mesh>
    <mesh position={[0, 1.58, 0]} castShadow>
      <sphereGeometry args={[0.18, 12, 12]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
    </mesh>
  </group>
);

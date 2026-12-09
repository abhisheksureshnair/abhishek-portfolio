'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { CivilianPreset } from './CivilianAppearance';
import { sharedAssetCache } from '../assets/AssetCache';

// Smooth shared humanoid unit geometries (no blocky cubes, zero per-NPC allocation)
const _capsuleGeo = new THREE.CapsuleGeometry(0.5, 0.7, 6, 12);
const _sphereGeo = new THREE.SphereGeometry(0.5, 12, 10);
const _cylGeo = new THREE.CylinderGeometry(0.45, 0.5, 1, 10);

function getCachedMat(key: string, color: string, roughness = 0.72, metalness = 0.04): THREE.MeshStandardMaterial {
  return sharedAssetCache.getOrCreateMaterial(`civ:${key}:${color}`, () =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  );
}

export interface CivilianRigRefs {
  torso: React.RefObject<THREE.Group | null>;
  head: React.RefObject<THREE.Group | null>;
  leftArm: React.RefObject<THREE.Group | null>;
  rightArm: React.RefObject<THREE.Group | null>;
  leftLeg: React.RefObject<THREE.Group | null>;
  rightLeg: React.RefObject<THREE.Group | null>;
}

interface CivilianModelProps {
  preset: CivilianPreset;
  rigRefs: CivilianRigRefs;
  simplified?: boolean;
}

/**
 * Smooth-proportioned project-owned procedural civilian character fallback.
 * Uses CapsuleGeometry/SphereGeometry humanoid silhouettes and 3-mesh distant LOD
 * while external CC0 Quaternius GLBs are pending manual download.
 */
export const CivilianModel: React.FC<CivilianModelProps> = ({
  preset,
  rigRefs,
  simplified = false,
}) => {
  const mats = useMemo(
    () => ({
      skin: getCachedMat('skin', preset.skinColor, 0.74, 0.02),
      hair: getCachedMat('hair', preset.hairColor, 0.84, 0.02),
      top: getCachedMat('top', preset.topColor, 0.66, 0.05),
      bottom: getCachedMat('bottom', preset.bottomColor, 0.78, 0.04),
      shoe: getCachedMat('shoe', preset.shoeColor, 0.58, 0.08),
      bag: getCachedMat('bag', preset.accessory === 'briefcase' ? '#451a03' : '#1e293b', 0.64, 0.14),
    }),
    [preset]
  );

  const wScale = preset.shoulderScale;

  if (simplified) {
    return (
      <group scale={[1, preset.heightScale, 1]}>
        <group ref={rigRefs.torso} position={[0, 0.88, 0]}>
          <mesh geometry={_capsuleGeo} material={mats.top} position={[0, 0.25, 0]} scale={[0.36 * wScale, 0.34, 0.21]} />
          <group ref={rigRefs.head} position={[0, 0.58, 0]}>
            <mesh geometry={_sphereGeo} material={mats.skin} position={[0, 0.11, 0]} scale={[0.2, 0.23, 0.21]} />
          </group>
        </group>
        <mesh geometry={_capsuleGeo} material={mats.bottom} position={[0, 0.44, 0]} scale={[0.28 * wScale, 0.5, 0.18]} />
      </group>
    );
  }

  return (
    <group scale={[1, preset.heightScale, 1]}>
      <group ref={rigRefs.torso} position={[0, 0.88, 0]}>
        {/* Sculpted Ribcage & Shoulders */}
        <mesh
          geometry={_capsuleGeo}
          material={mats.top}
          position={[0, 0.28, 0]}
          scale={[0.37 * wScale, 0.34, 0.21]}
          castShadow
        />
        {/* Tapered Waist & Hips */}
        <mesh
          geometry={_capsuleGeo}
          material={mats.bottom}
          position={[0, 0.02, 0]}
          scale={[0.32 * wScale, 0.16, 0.2]}
        />
        {/* Neck */}
        <mesh geometry={_cylGeo} material={mats.skin} position={[0, 0.54, 0]} scale={[0.1, 0.1, 0.1]} />

        {/* Optional Backpack */}
        {preset.accessory === 'backpack' && (
          <mesh
            geometry={_capsuleGeo}
            material={mats.bag}
            position={[0, 0.27, -0.15]}
            scale={[0.24, 0.22, 0.12]}
            castShadow
          />
        )}

        {/* Head, Facial Silhouette & Hair */}
        <group ref={rigRefs.head} position={[0, 0.58, 0]}>
          <mesh geometry={_sphereGeo} material={mats.skin} position={[0, 0.12, 0]} scale={[0.19, 0.23, 0.21]} />
          <mesh geometry={_sphereGeo} material={mats.hair} position={[0, 0.16, -0.015]} scale={[0.205, 0.18, 0.22]} />
          {preset.hairStyle === 'bun' && (
            <mesh geometry={_sphereGeo} material={mats.hair} position={[0, 0.24, -0.11]} scale={[0.095, 0.095, 0.095]} />
          )}
          {(preset.hairStyle === 'bob' || preset.hairStyle === 'long') && (
            <mesh
              geometry={_capsuleGeo}
              material={mats.hair}
              position={[0, preset.hairStyle === 'long' ? 0.04 : 0.08, -0.07]}
              scale={[0.19, preset.hairStyle === 'long' ? 0.15 : 0.09, 0.09]}
            />
          )}
        </group>

        {/* Left Arm + Hand */}
        <group ref={rigRefs.leftArm} position={[0.23 * wScale, 0.45, 0]}>
          <mesh geometry={_capsuleGeo} material={mats.top} position={[0, -0.15, 0]} scale={[0.095, 0.2, 0.095]} />
          <mesh geometry={_capsuleGeo} material={mats.skin} position={[0, -0.36, 0]} scale={[0.075, 0.14, 0.075]} />
          <mesh geometry={_sphereGeo} material={mats.skin} position={[0, -0.49, 0.01]} scale={[0.075, 0.09, 0.07]} />
        </group>

        {/* Right Arm + Hand (+ Optional Briefcase) */}
        <group ref={rigRefs.rightArm} position={[-0.23 * wScale, 0.45, 0]}>
          <mesh geometry={_capsuleGeo} material={mats.top} position={[0, -0.15, 0]} scale={[0.095, 0.2, 0.095]} />
          <mesh geometry={_capsuleGeo} material={mats.skin} position={[0, -0.36, 0]} scale={[0.075, 0.14, 0.075]} />
          <mesh geometry={_sphereGeo} material={mats.skin} position={[0, -0.49, 0.01]} scale={[0.075, 0.09, 0.07]} />
          {preset.accessory === 'briefcase' && (
            <mesh
              geometry={_capsuleGeo}
              material={mats.bag}
              position={[-0.03, -0.56, 0.02]}
              scale={[0.08, 0.15, 0.26]}
            />
          )}
        </group>
      </group>

      {/* Left Leg + Sculpted Shoe */}
      <group ref={rigRefs.leftLeg} position={[0.095 * wScale, 0.82, 0]}>
        <mesh geometry={_capsuleGeo} material={mats.bottom} position={[0, -0.37, 0]} scale={[0.125, 0.44, 0.125]} castShadow />
        <mesh
          geometry={_capsuleGeo}
          material={mats.shoe}
          position={[0, -0.78, 0.04]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[0.105, 0.14, 0.075]}
        />
      </group>

      {/* Right Leg + Sculpted Shoe */}
      <group ref={rigRefs.rightLeg} position={[-0.095 * wScale, 0.82, 0]}>
        <mesh geometry={_capsuleGeo} material={mats.bottom} position={[0, -0.37, 0]} scale={[0.125, 0.44, 0.125]} castShadow />
        <mesh
          geometry={_capsuleGeo}
          material={mats.shoe}
          position={[0, -0.78, 0.04]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[0.105, 0.14, 0.075]}
        />
      </group>
    </group>
  );
};

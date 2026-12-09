'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { CivilianPreset } from './CivilianAppearance';
import { sharedAssetCache } from '../assets/AssetCache';

// Shared unit geometries across all civilian NPCs (0 per-NPC geometry allocations)
const _boxGeo = new THREE.BoxGeometry(1, 1, 1);
const _sphereGeo = new THREE.SphereGeometry(0.5, 10, 8);
const _cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);

function getCachedMat(key: string, color: string, roughness = 0.72, metalness = 0.05): THREE.MeshStandardMaterial {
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
 * Project-owned articulated procedural civilian character (~350-450 triangles).
 * Uses shared unit geometries and cached PBR materials; zero Soldier.glb cloning.
 */
export const CivilianModel: React.FC<CivilianModelProps> = ({
  preset,
  rigRefs,
  simplified = false,
}) => {
  const mats = useMemo(
    () => ({
      skin: getCachedMat('skin', preset.skinColor, 0.75, 0.02),
      hair: getCachedMat('hair', preset.hairColor, 0.85, 0.02),
      top: getCachedMat('top', preset.topColor, 0.68, 0.06),
      bottom: getCachedMat('bottom', preset.bottomColor, 0.78, 0.04),
      shoe: getCachedMat('shoe', preset.shoeColor, 0.6, 0.1),
      bag: getCachedMat('bag', preset.accessory === 'briefcase' ? '#451a03' : '#1e293b', 0.65, 0.15),
    }),
    [preset]
  );

  const wScale = preset.shoulderScale;

  return (
    <group scale={[1, preset.heightScale, 1]}>
      {/* Torso + Head + Arms */}
      <group ref={rigRefs.torso} position={[0, 0.88, 0]}>
        {/* Upper Torso */}
        <mesh
          geometry={_boxGeo}
          material={mats.top}
          position={[0, 0.25, 0]}
          scale={[0.38 * wScale, 0.5, 0.22]}
          castShadow={!simplified}
        />
        {/* Pelvis / Belt */}
        <mesh
          geometry={_boxGeo}
          material={mats.bottom}
          position={[0, -0.04, 0]}
          scale={[0.34 * wScale, 0.12, 0.21]}
        />

        {/* Optional Backpack */}
        {!simplified && preset.accessory === 'backpack' && (
          <mesh
            geometry={_boxGeo}
            material={mats.bag}
            position={[0, 0.26, -0.17]}
            scale={[0.26, 0.34, 0.13]}
            castShadow
          />
        )}

        {/* Head & Hair */}
        <group ref={rigRefs.head} position={[0, 0.56, 0]}>
          <mesh geometry={_sphereGeo} material={mats.skin} position={[0, 0.12, 0]} scale={[0.21, 0.23, 0.22]} />
          {/* Hair Cap */}
          <mesh geometry={_sphereGeo} material={mats.hair} position={[0, 0.16, -0.01]} scale={[0.225, 0.19, 0.23]} />
          {preset.hairStyle === 'bun' && (
            <mesh geometry={_sphereGeo} material={mats.hair} position={[0, 0.24, -0.11]} scale={[0.1, 0.1, 0.1]} />
          )}
          {(preset.hairStyle === 'bob' || preset.hairStyle === 'long') && (
            <mesh
              geometry={_boxGeo}
              material={mats.hair}
              position={[0, preset.hairStyle === 'long' ? 0.03 : 0.08, -0.07]}
              scale={[0.22, preset.hairStyle === 'long' ? 0.24 : 0.14, 0.1]}
            />
          )}
        </group>

        {/* Left Arm */}
        <group ref={rigRefs.leftArm} position={[0.24 * wScale, 0.45, 0]}>
          <mesh geometry={_cylGeo} material={mats.top} position={[0, -0.16, 0]} scale={[0.09, 0.32, 0.09]} />
          <mesh geometry={_cylGeo} material={mats.skin} position={[0, -0.39, 0]} scale={[0.075, 0.18, 0.075]} />
        </group>

        {/* Right Arm (+ Optional Briefcase) */}
        <group ref={rigRefs.rightArm} position={[-0.24 * wScale, 0.45, 0]}>
          <mesh geometry={_cylGeo} material={mats.top} position={[0, -0.16, 0]} scale={[0.09, 0.32, 0.09]} />
          <mesh geometry={_cylGeo} material={mats.skin} position={[0, -0.39, 0]} scale={[0.075, 0.18, 0.075]} />
          {!simplified && preset.accessory === 'briefcase' && (
            <mesh
              geometry={_boxGeo}
              material={mats.bag}
              position={[-0.02, -0.52, 0.02]}
              scale={[0.08, 0.22, 0.3]}
            />
          )}
        </group>
      </group>

      {/* Left Leg */}
      <group ref={rigRefs.leftLeg} position={[0.1 * wScale, 0.82, 0]}>
        <mesh geometry={_cylGeo} material={mats.bottom} position={[0, -0.37, 0]} scale={[0.12, 0.74, 0.12]} castShadow={!simplified} />
        <mesh geometry={_boxGeo} material={mats.shoe} position={[0, -0.78, 0.03]} scale={[0.11, 0.08, 0.2]} />
      </group>

      {/* Right Leg */}
      <group ref={rigRefs.rightLeg} position={[-0.1 * wScale, 0.82, 0]}>
        <mesh geometry={_cylGeo} material={mats.bottom} position={[0, -0.37, 0]} scale={[0.12, 0.74, 0.12]} castShadow={!simplified} />
        <mesh geometry={_boxGeo} material={mats.shoe} position={[0, -0.78, 0.03]} scale={[0.11, 0.08, 0.2]} />
      </group>
    </group>
  );
};

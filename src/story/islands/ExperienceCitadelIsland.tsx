'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_CHAPTERS, KINGDOM_PALETTE } from '../config/kingdomConfig';
import { createCloudVeilMaterial, createWaterfallMaterial } from '../shaders/kingdomShaders';
import { useStoryGlb } from './useStoryGlb';
import { storyStore } from '../state/storyStore';

/**
 * Chapter 03 — Citadel of Experience (Phase 2.1 Bespoke Blender Fortress).
 * Loads Meshopt-compressed /story/models/experience-citadel.glb (107.2 KB)
 * and pairs it with a gentle rotating engineering astrolabe finial and
 * cascading cliff waterfall.
 */
export const ExperienceCitadelIsland: React.FC = () => {
  const citadelScene = useStoryGlb('/story/models/experience-citadel.glb', true, true);
  const citadel = KINGDOM_CHAPTERS[2];

  const waterfallMat = useMemo(() => createWaterfallMaterial(), []);
  const mistMat = useMemo(() => createCloudVeilMaterial(0.55), []);
  const waterfallMatRef = useRef<THREE.ShaderMaterial>(waterfallMat);
  const mistMatRef = useRef<THREE.ShaderMaterial>(mistMat);

  const goldMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.goldAccent,
        roughness: 0.26,
        metalness: 0.88,
      }),
    []
  );
  const ringRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useEffect(() => {
    waterfallMatRef.current = waterfallMat;
    mistMatRef.current = mistMat;
    return () => {
      waterfallMat.dispose();
      mistMat.dispose();
      goldMat.dispose();
    };
  }, [waterfallMat, mistMat, goldMat]);

  useFrame((_, rawDelta) => {
    const motion = storyStore.getReducedMotion() ? 0.15 : 1.0;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1) * motion;
    const t = timeRef.current;

    waterfallMatRef.current.uniforms.uTime.value = t;
    mistMatRef.current.uniforms.uTime.value = t;
    if (ringRef.current) {
      ringRef.current.rotation.y = t * 0.28;
    }
  });

  return (
    <group position={[...citadel.islandPosition]} name="chapter-03-citadel-blender">
      {/* Rotated 180° around Y so colonnaded gallery & astrolabe facade face +Z camera */}
      {citadelScene && (
        <primitive object={citadelScene} position={[0, 0, 0]} rotation={[0, Math.PI, 0]} />
      )}

      {/* Subtle rotating gilded engineering astrolabe ring crowning the citadel keep */}
      <group ref={ringRef} position={[0, 32.5, 1.0]}>
        <mesh material={goldMat}>
          <torusGeometry args={[2.3, 0.11, 10, 36]} />
        </mesh>
        <mesh rotation={[Math.PI / 3, 0.4, 0]} material={goldMat}>
          <torusGeometry args={[1.7, 0.08, 8, 32]} />
        </mesh>
      </group>

      {/* Cascading cliff waterfall dropping into mist */}
      <group position={[-12.5, 1.2, 16.5]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, -14.5, 0]}>
          <planeGeometry args={[3.4, 30.0, 6, 18]} />
          <primitive object={waterfallMat} attach="material" />
        </mesh>
        <mesh position={[0, -27.5, 1.8]}>
          <planeGeometry args={[16, 10]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
      </group>
    </group>
  );
};

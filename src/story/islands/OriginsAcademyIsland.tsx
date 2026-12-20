'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_CHAPTERS } from '../config/kingdomConfig';
import { useStoryGlb } from './useStoryGlb';
import { storyStore } from '../state/storyStore';

/**
 * Chapter 02 — Island of Origins (Phase 2.0 Bespoke Blender Build).
 * Loads Meshopt-compressed /story/models/origins-academy-village.glb (63.04 KB)
 * featuring a Kerala-inspired Nalukettu academy hall, Padippura entrance gatehouse,
 * scholar pavilions, stepped Kulam reflecting pond, Nilavilakku beacon, and coconut palms.
 */
export const OriginsAcademyIsland: React.FC = () => {
  const originsScene = useStoryGlb('/story/models/origins-academy-village.glb', true, true);
  const origins = KINGDOM_CHAPTERS[1];
  const beaconMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFE6A8',
        transparent: true,
        opacity: 0.42,
      }),
    []
  );
  const beaconRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  useFrame((_, rawDelta) => {
    if (!beaconRef.current || storyStore.getReducedMotion()) return;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1);
    const s = 0.92 + Math.sin(timeRef.current * 1.6) * 0.12;
    beaconRef.current.scale.setScalar(s);
  });

  return (
    <group position={[...origins.islandPosition]} name="chapter-02-origins-blender">
      {/* Rotated 180° around Y so Padippura gatehouse & Kulam pond greet the incoming camera */}
      {originsScene && (
        <primitive object={originsScene} position={[0, 0, 0]} rotation={[0, Math.PI, 0]} />
      )}
      {/* Subtle warm halo around the Nilavilakku golden courtyard beacon */}
      <mesh ref={beaconRef} position={[-4.6, 6.85, 4.4]} material={beaconMat}>
        <sphereGeometry args={[0.9, 12, 10]} />
      </mesh>
    </group>
  );
};

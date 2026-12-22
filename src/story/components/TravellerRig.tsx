'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadStoryGlb } from '../islands/useStoryGlb';
import { storyStore } from '../state/storyStore';

interface Waypoint {
  p: number;
  pos: [number, number, number];
  yaw: number;
}

// Authoritative timeline waypoints synchronized with Chapter 01 camera shots
const TRAVELLER_WAYPOINTS: readonly Waypoint[] = [
  { p: 0.0, pos: [0.85, 2.35, 21.5], yaw: Math.PI }, // Facing -Z (toward Gateway)
  { p: 0.035, pos: [0.65, 2.35, 11.0], yaw: Math.PI },
  { p: 0.07, pos: [0.0, 2.35, -1.5], yaw: Math.PI + 0.12 }, // Passing through Gateway arch
  { p: 0.105, pos: [-3.4, 2.35, -15.5], yaw: Math.PI + 0.35 }, // Standing at viaduct lookout
  { p: 0.145, pos: [-5.2, 2.35, -21.0], yaw: Math.PI + 0.48 },
];

function sampleTraveller(p: number, outPos: THREE.Vector3): number {
  const clamped = Math.max(0, Math.min(0.145, p));
  for (let i = 0; i < TRAVELLER_WAYPOINTS.length - 1; i++) {
    const a = TRAVELLER_WAYPOINTS[i];
    const b = TRAVELLER_WAYPOINTS[i + 1];
    if (clamped >= a.p && clamped <= b.p) {
      const t = (clamped - a.p) / Math.max(0.0001, b.p - a.p);
      const ease = t * t * (3 - 2 * t);
      outPos.set(
        a.pos[0] + (b.pos[0] - a.pos[0]) * ease,
        a.pos[1] + (b.pos[1] - a.pos[1]) * ease,
        a.pos[2] + (b.pos[2] - a.pos[2]) * ease
      );
      return a.yaw + (b.yaw - a.yaw) * ease;
    }
  }
  const last = TRAVELLER_WAYPOINTS[TRAVELLER_WAYPOINTS.length - 1];
  outPos.set(...last.pos);
  return last.yaw;
}

/**
 * Non-playable stylized fantasy traveller prototype (MIT-licensed Xbot rig
 * restyled in Blender 5.3.1). Driven exclusively by the authoritative scroll
 * timeline, crossfading smoothly between `idle` and `walk`.
 */
export const TravellerRig: React.FC = () => {
  const [rig, setRig] = useState<{
    scene: THREE.Object3D;
    mixer: THREE.AnimationMixer;
    idle: THREE.AnimationAction;
    walk: THREE.AnimationAction;
  } | null>(null);

  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(0.85, 2.35, 21.5));
  const lastPos = useRef(new THREE.Vector3(0.85, 2.35, 21.5));
  const currentMode = useRef<'idle' | 'walk'>('idle');

  useEffect(() => {
    let active = true;
    loadStoryGlb('/story/models/traveller.glb')
      .then((gltf) => {
        if (!active) return;
        const cloned = cloneSkinned(gltf.scene);
        cloned.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        const mixer = new THREE.AnimationMixer(cloned);
        const idleClip =
          gltf.animations.find((a) => a.name.toLowerCase().includes('idle')) ?? gltf.animations[0];
        const walkClip =
          gltf.animations.find((a) => a.name.toLowerCase().includes('walk')) ?? gltf.animations[1] ?? idleClip;

        const idle = mixer.clipAction(idleClip);
        const walk = mixer.clipAction(walkClip);
        idle.play();
        walk.play();
        walk.setEffectiveWeight(0);
        idle.setEffectiveWeight(1);

        setRig({ scene: cloned, mixer, idle, walk });
      })
      .catch((err: unknown) => {
        console.warn('TravellerRig failed to load:', err);
      });

    return () => {
      active = false;
    };
  }, []);

  useFrame((_, rawDelta) => {
    if (!rig || !groupRef.current) return;
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const reduced = storyStore.getReducedMotion();
    const p = storyStore.getProgress();

    // Hide traveller once camera leaves Chapter 01 -> 02 bridge
    groupRef.current.visible = p <= 0.17;
    if (!groupRef.current.visible) return;

    const targetYaw = sampleTraveller(p, targetPos.current);
    const smooth = 1 - Math.exp(-(reduced ? 18 : 6.0) * dt);
    groupRef.current.position.lerp(targetPos.current, smooth);

    // Smooth yaw turn
    const curYaw = groupRef.current.rotation.y;
    groupRef.current.rotation.y = curYaw + (targetYaw - curYaw) * smooth;

    // Detect motion speed to crossfade idle <-> walk
    const speed = groupRef.current.position.distanceTo(lastPos.current) / Math.max(0.001, dt);
    lastPos.current.copy(groupRef.current.position);

    const wantsWalk = !reduced && speed > 0.35;
    if (wantsWalk && currentMode.current !== 'walk') {
      currentMode.current = 'walk';
      rig.walk.reset().setEffectiveWeight(1).play();
      rig.idle.crossFadeTo(rig.walk, 0.25, false);
    } else if (!wantsWalk && currentMode.current !== 'idle') {
      currentMode.current = 'idle';
      rig.idle.reset().setEffectiveWeight(1).play();
      rig.walk.crossFadeTo(rig.idle, 0.3, false);
    }

    rig.mixer.update(reduced ? 0 : dt);
  });

  if (!rig) return null;

  return (
    <group ref={groupRef} position={[0.85, 2.35, 21.5]} rotation={[0, Math.PI, 0]} name="fantasy-traveller">
      <primitive object={rig.scene} scale={1.0} />
    </group>
  );
};

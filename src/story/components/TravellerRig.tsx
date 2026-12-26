'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { USE_TRAVELLER_V2 } from '../config/kingdomConfig';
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

// Walk cycle stride length (1.36m per 1.067s cycle = ~1.275 m/s) for footstep-displacement sync
const WALK_BASE_SPEED = 1.275;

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

function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * alpha;
}

/**
 * Custom stylized fantasy explorer (Phase 3.11) with `?traveller=v1` rollback.
 * Synchronizes stride timeScale with world displacement and supports smooth
 * forward/reverse scrolling, directional turns, and reduced-motion mode.
 */
export const TravellerRig: React.FC = () => {
  const [sceneObj, setSceneObj] = useState<THREE.Object3D | null>(null);
  const animRef = useRef<{
    mixer: THREE.AnimationMixer;
    idle: THREE.AnimationAction;
    walk: THREE.AnimationAction;
  } | null>(null);

  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(0.85, 2.35, 21.5));
  const lastPos = useRef(new THREE.Vector3(0.85, 2.35, 21.5));
  const currentMode = useRef<'idle' | 'walk'>('idle');
  const initializedRef = useRef(false);

  useEffect(() => {
    let active = true;
    let activeMixer: THREE.AnimationMixer | null = null;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const travellerUrl = search.includes('traveller=v1')
      ? '/story/models/traveller.glb'
      : USE_TRAVELLER_V2 || search.includes('traveller=v2')
        ? '/story/models/traveller-v2.glb'
        : '/story/models/traveller.glb';

    loadStoryGlb(travellerUrl)
      .then((gltf) => {
        if (!active) return;
        const cloned = cloneSkinned(gltf.scene);
        cloned.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = false;
          }
        });

        const mixer = new THREE.AnimationMixer(cloned);
        activeMixer = mixer;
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

        animRef.current = { mixer, idle, walk };
        setSceneObj(cloned);
      })
      .catch((err: unknown) => {
        console.warn('TravellerRig failed to load:', err);
      });

    return () => {
      active = false;
      activeMixer?.stopAllAction();
    };
  }, []);

  useFrame((_, rawDelta) => {
    const anim = animRef.current;
    if (!anim || !groupRef.current) return;
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const reduced = storyStore.getReducedMotion();
    const p = storyStore.getProgress();

    // Hide traveller once camera leaves Chapter 01 -> 02 bridge
    groupRef.current.visible = p <= 0.17;
    if (!groupRef.current.visible) return;

    const waypointYaw = sampleTraveller(p, targetPos.current);

    if (!initializedRef.current) {
      initializedRef.current = true;
      groupRef.current.position.copy(targetPos.current);
      groupRef.current.rotation.y = waypointYaw;
      lastPos.current.copy(targetPos.current);
      anim.mixer.update(0);
      return;
    }

    const smooth = 1 - Math.exp(-(reduced ? 18 : 6.5) * dt);
    groupRef.current.position.lerp(targetPos.current, smooth);

    const dx = groupRef.current.position.x - lastPos.current.x;
    const dz = groupRef.current.position.z - lastPos.current.z;
    const stepDist = Math.hypot(dx, dz);
    const speed = stepDist / Math.max(0.001, dt);
    lastPos.current.copy(groupRef.current.position);

    // Face movement direction during active walking (supports reverse scroll turns),
    // and settle smoothly back to the lookout/waypoint orientation when idle
    const desiredYaw = speed > 0.25 ? Math.atan2(dx, dz) : waypointYaw;
    const turnAlpha = 1 - Math.exp(-(reduced ? 18 : 7.5) * dt);
    groupRef.current.rotation.y = lerpAngle(groupRef.current.rotation.y, desiredYaw, turnAlpha);

    // Hysteresis between idle and walk + footstep speed synchronization
    const wantsWalk = !reduced && (currentMode.current === 'walk' ? speed > 0.12 : speed > 0.22);
    if (wantsWalk && currentMode.current !== 'walk') {
      currentMode.current = 'walk';
      anim.walk.reset().setEffectiveWeight(1).play();
      anim.idle.crossFadeTo(anim.walk, 0.22, false);
    } else if (!wantsWalk && currentMode.current !== 'idle') {
      currentMode.current = 'idle';
      anim.idle.reset().setEffectiveWeight(1).play();
      anim.walk.crossFadeTo(anim.idle, 0.28, false);
    }

    if (currentMode.current === 'walk') {
      anim.walk.timeScale = THREE.MathUtils.clamp(speed / WALK_BASE_SPEED, 0.55, 2.2);
    }

    anim.mixer.update(reduced ? 0 : dt);
  });

  if (!sceneObj) return null;

  return (
    <group ref={groupRef} position={[0.85, 2.35, 21.5]} rotation={[0, Math.PI, 0]} name="fantasy-traveller">
      <primitive object={sceneObj} scale={1.0} />
    </group>
  );
};

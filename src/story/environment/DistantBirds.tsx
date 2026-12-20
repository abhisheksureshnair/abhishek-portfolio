'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeededRng } from '../islands/proceduralNoise';
import { storyStore } from '../state/storyStore';

interface BirdSpec {
  centerX: number;
  centerY: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  scale: number;
  flapSpeed: number;
}

/**
 * Small instanced flock of distant gliding birds banking smoothly in thermal
 * circles around the floating kingdom. Single draw call, zero per-frame allocations.
 */
export const DistantBirds: React.FC<{ count?: number }> = ({ count = 24 }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Simple graceful swept-wing chevron geometry
  const birdGeom = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const verts = new Float32Array([
      // Left wing
      0, 0, 0.35, -1.0, 0.12, -0.25, 0, 0, -0.15,
      // Right wing
      0, 0, 0.35, 0, 0, -0.15, 1.0, 0.12, -0.25,
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geom.computeVertexNormals();
    return geom;
  }, []);

  const birdMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#2B3342',
        side: THREE.DoubleSide,
      }),
    []
  );

  const birds = useMemo<BirdSpec[]>(() => {
    const rng = createSeededRng(8842);
    const list: BirdSpec[] = [];
    for (let i = 0; i < count; i++) {
      const flock = i < count * 0.55 ? 0 : 1;
      list.push({
        centerX: flock === 0 ? -10 : 28,
        centerY: flock === 0 ? 18 + rng() * 10 : 32 + rng() * 12,
        centerZ: flock === 0 ? -16 : -140,
        radius: 14 + rng() * 18,
        speed: 0.14 + rng() * 0.08,
        phase: rng() * Math.PI * 2,
        scale: 0.42 + rng() * 0.28,
        flapSpeed: 4.5 + rng() * 2.5,
      });
    }
    return list;
  }, [count]);

  useEffect(() => {
    return () => {
      birdGeom.dispose();
      birdMat.dispose();
    };
  }, [birdGeom, birdMat]);

  const timeRef = useRef(0);
  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const speedMult = storyStore.getReducedMotion() ? 0.15 : 1.0;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1) * speedMult;
    const t = timeRef.current;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const ang = t * b.speed + b.phase;
      const x = b.centerX + Math.cos(ang) * b.radius;
      const z = b.centerZ + Math.sin(ang) * b.radius;
      const y = b.centerY + Math.sin(ang * 2.0 + b.phase) * 1.4;
      const wingScaleY = 0.6 + Math.abs(Math.sin(t * b.flapSpeed + b.phase)) * 1.1;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -ang, 0.22);
      dummy.scale.set(b.scale, b.scale * wingScaleY, b.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[birdGeom, birdMat, birds.length]} frustumCulled={false} name="distant-birds" />;
};

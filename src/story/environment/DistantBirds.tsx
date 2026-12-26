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
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  scale: number;
}

/**
 * Instanced flocks of gliding & flapping birds with curved figure-8 thermal
 * flight paths, natural banking, and GPU-articulated S-curve wingbeats.
 * Single draw call, zero per-frame allocations.
 */
export const DistantBirds: React.FC<{ count?: number }> = ({ count = 24 }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const timeUniformRef = useRef({ value: 0 });

  // Articulated 4-segment swept gull-wing geometry (inner wing + outer wingtip per side)
  const birdGeom = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const verts = new Float32Array([
      // Left inner wing
      0, 0, 0.34, -0.52, 0.06, 0.04, 0, 0, -0.16,
      // Left outer wingtip
      -0.52, 0.06, 0.04, -1.05, 0.02, -0.26, -0.45, 0.04, -0.16,
      // Left inner-trailing triangle
      0, 0, -0.16, -0.52, 0.06, 0.04, -0.45, 0.04, -0.16,

      // Right inner wing
      0, 0, 0.34, 0, 0, -0.16, 0.52, 0.06, 0.04,
      // Right outer wingtip
      0.52, 0.06, 0.04, 0.45, 0.04, -0.16, 1.05, 0.02, -0.26,
      // Right inner-trailing triangle
      0, 0, -0.16, 0.45, 0.04, -0.16, 0.52, 0.06, 0.04,
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geom.computeVertexNormals();
    return geom;
  }, []);

  const birdMat = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: '#2B3342',
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniformRef.current;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float birdSeed = instanceMatrix[3][0] * 0.27 + instanceMatrix[3][2] * 0.19;
          float glideMask = smoothstep(-0.15, 0.35, sin(uTime * 0.42 + birdSeed));
          float span = abs(position.x);
          float flap = sin(uTime * 7.2 + birdSeed * 3.1 - span * 1.45) * (0.38 + 0.18 * span);
          transformed.y += flap * pow(span, 1.15) * glideMask;
          `
        );
    };
    mat.customProgramCacheKey = () => 'distant-birds-wing-v2';
    return mat;
  }, []);

  const birds = useMemo<BirdSpec[]>(() => {
    const rng = createSeededRng(8842);
    const list: BirdSpec[] = [];
    for (let i = 0; i < count; i++) {
      const flock = i < count * 0.55 ? 0 : 1;
      list.push({
        centerX: flock === 0 ? -8 : 26,
        centerY: flock === 0 ? 17 + rng() * 10 : 31 + rng() * 12,
        centerZ: flock === 0 ? -18 : -138,
        radiusX: 16 + rng() * 18,
        radiusZ: 12 + rng() * 16,
        speed: 0.13 + rng() * 0.08,
        phase: rng() * Math.PI * 2,
        scale: 0.44 + rng() * 0.26,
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
    const speedMult = storyStore.getReducedMotion() ? 0.12 : 1.0;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1) * speedMult;
    const t = timeRef.current;
    timeUniformRef.current.value = t;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const ang = t * b.speed + b.phase;
      // Curved figure-8 / meandering thermal trajectory
      const x = b.centerX + Math.cos(ang) * b.radiusX + Math.sin(ang * 2.0) * b.radiusX * 0.22;
      const z = b.centerZ + Math.sin(ang) * b.radiusZ;
      const y = b.centerY + Math.sin(ang * 2.0 + b.phase) * 1.6;

      // Analytical velocity tangent for natural heading & banking
      const dx = (-Math.sin(ang) + 0.44 * Math.cos(ang * 2.0)) * b.radiusX;
      const dz = Math.cos(ang) * b.radiusZ;
      const heading = Math.atan2(dx, dz);
      const bank = 0.24 * Math.cos(ang * 2.0);

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, heading, bank);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[birdGeom, birdMat, birds.length]} frustumCulled={false} name="distant-birds" />;
};

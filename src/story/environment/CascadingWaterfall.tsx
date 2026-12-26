'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeededRng } from '../islands/proceduralNoise';
import {
  createCloudVeilMaterial,
  createStreamPoolMaterial,
  createWaterfallMaterial,
  createWaterfallSprayMaterial,
} from '../shaders/kingdomShaders';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

export interface CascadingWaterfallProps {
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  dropHeight?: number;
  quality: QualityTier;
  showPool?: boolean;
  name?: string;
}

/**
 * Realistic multi-layered cascading waterfall with rocky stream headwaters,
 * irregular flowing water curtains, GPU spray particles, and base mist dissolving
 * into the cloud sea below.
 */
export const CascadingWaterfall: React.FC<CascadingWaterfallProps> = ({
  position,
  rotationY = 0,
  width = 6.2,
  dropHeight = 38.0,
  quality,
  showPool = true,
  name = 'cascading-waterfall',
}) => {
  const waterMat = useMemo(() => createWaterfallMaterial(1.0), []);
  const outerWaterMat = useMemo(() => createWaterfallMaterial(1.18), []);
  const poolMat = useMemo(() => createStreamPoolMaterial(), []);
  const sprayMat = useMemo(() => createWaterfallSprayMaterial(), []);
  const mistMat = useMemo(() => createCloudVeilMaterial(0.66, 1.35, 0.35), []);

  const rockMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#6B6257',
        roughness: 0.9,
        metalness: 0.04,
      }),
    []
  );

  // Sculpted irregular cascade ribbon with parabolic drop, mid-ledge break & organic flare
  const cascadeGeom = useMemo(() => {
    const segX = quality === 'low' ? 8 : 14;
    const segY = quality === 'low' ? 18 : 30;
    const geom = new THREE.PlaneGeometry(width, dropHeight, segX, segY);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    const halfH = dropHeight * 0.5;
    const halfW = width * 0.5;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const vNorm = 1.0 - (y + halfH) / dropHeight; // 0 at crest -> 1 at base
      const uNorm = x / halfW; // -1 .. +1

      // Narrower at rocky crest, flaring organically as water breaks into spray
      const widthFlare = 0.72 + vNorm * 0.48 + Math.sin(vNorm * 7.5 + uNorm * 2.1) * 0.06;
      const archZ = (1.0 - uNorm * uNorm) * (0.45 + vNorm * 0.35);
      const dropCurveZ = Math.sin(Math.min(1.0, vNorm * 1.25) * Math.PI * 0.5) * 2.9;
      // Subtle outward kick around mid-ledge (~46% down)
      const ledgeKick = Math.exp(-Math.pow((vNorm - 0.46) * 8.0, 2.0)) * 0.55;

      pos.setX(i, x * widthFlare);
      pos.setZ(i, dropCurveZ + archZ + ledgeKick);
    }
    geom.computeVertexNormals();
    return geom;
  }, [width, dropHeight, quality]);

  // Low-poly mossy wet rocks framing the stream lip
  const rockGeom = useMemo(() => new THREE.DodecahedronGeometry(0.95, 0), []);

  // Fine GPU-animated spray & mist particles at crest, mid-ledge, and base
  const sprayCount = quality === 'low' ? 0 : quality === 'medium' ? 64 : 110;
  const sprayGeom = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    if (sprayCount === 0) return geom;
    const rng = createSeededRng(Math.round((position[0] + 100) * 31 + position[2] * 17));
    const positions = new Float32Array(sprayCount * 3);
    const scales = new Float32Array(sprayCount);
    const phases = new Float32Array(sprayCount);
    const lifeOffsets = new Float32Array(sprayCount);

    for (let i = 0; i < sprayCount; i++) {
      const zone = i % 3; // 0 = crest spray, 1 = mid-ledge spray, 2 = base cloud mist
      const edgeBias = (rng() - 0.5) * width * (zone === 2 ? 1.45 : 0.95);
      if (zone === 0) {
        positions[i * 3] = edgeBias;
        positions[i * 3 + 1] = -1.2 - rng() * 3.0;
        positions[i * 3 + 2] = 0.6 + rng() * 0.9;
        scales[i] = 0.55 + rng() * 0.6;
      } else if (zone === 1) {
        positions[i * 3] = edgeBias;
        positions[i * 3 + 1] = -dropHeight * (0.42 + rng() * 0.14);
        positions[i * 3 + 2] = 2.1 + rng() * 1.1;
        scales[i] = 0.75 + rng() * 0.85;
      } else {
        positions[i * 3] = edgeBias;
        positions[i * 3 + 1] = -dropHeight * (0.82 + rng() * 0.14);
        positions[i * 3 + 2] = 2.6 + rng() * 2.2;
        scales[i] = 1.1 + rng() * 1.4;
      }
      phases[i] = rng() * Math.PI * 2;
      lifeOffsets[i] = rng();
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aLifeOffset', new THREE.BufferAttribute(lifeOffsets, 1));
    return geom;
  }, [sprayCount, width, dropHeight, position]);

  const waterMatRef = useRef(waterMat);
  const outerMatRef = useRef(outerWaterMat);
  const poolMatRef = useRef(poolMat);
  const sprayMatRef = useRef(sprayMat);
  const mistMatRef = useRef(mistMat);

  useEffect(() => {
    waterMatRef.current = waterMat;
    outerMatRef.current = outerWaterMat;
    poolMatRef.current = poolMat;
    sprayMatRef.current = sprayMat;
    mistMatRef.current = mistMat;
    return () => {
      waterMat.dispose();
      outerWaterMat.dispose();
      poolMat.dispose();
      sprayMat.dispose();
      mistMat.dispose();
      rockMat.dispose();
      cascadeGeom.dispose();
      rockGeom.dispose();
      sprayGeom.dispose();
    };
  }, [waterMat, outerWaterMat, poolMat, sprayMat, mistMat, rockMat, cascadeGeom, rockGeom, sprayGeom]);

  const timeRef = useRef(0);
  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const speed = storyStore.getReducedMotion() ? 0.12 : 1.0;
    timeRef.current += dt * speed;
    const t = timeRef.current;

    waterMatRef.current.uniforms.uTime.value = t;
    outerMatRef.current.uniforms.uTime.value = t * 1.08 + 1.3;
    poolMatRef.current.uniforms.uTime.value = t;
    sprayMatRef.current.uniforms.uTime.value = t;
    mistMatRef.current.uniforms.uTime.value = t;
  });

  const halfDrop = dropHeight * 0.5;
  const lipOffset = width * 0.44;

  return (
    <group position={position} rotation={[0, rotationY, 0]} name={name}>
      {/* Animated stream basin / rocky channel origin */}
      {showPool && (
        <mesh position={[0, 0.22, -1.9]} rotation={[-Math.PI / 2, 0, 0]} material={poolMat}>
          <circleGeometry args={[width * 0.72, 24]} />
        </mesh>
      )}

      {/* Rocky cliff opening lips framing the cascade origin */}
      <mesh position={[-lipOffset, -0.25, -0.2]} scale={[1.15, 0.75, 1.1]} rotation={[0.2, 0.4, 0.1]} geometry={rockGeom} material={rockMat} />
      <mesh position={[lipOffset, -0.32, -0.15]} scale={[1.25, 0.82, 1.0]} rotation={[-0.1, -0.5, 0.2]} geometry={rockGeom} material={rockMat} />
      <mesh position={[-lipOffset * 0.72, -0.55, 0.35]} scale={[0.75, 0.55, 0.8]} geometry={rockGeom} material={rockMat} />
      <mesh position={[lipOffset * 0.68, -0.58, 0.3]} scale={[0.8, 0.55, 0.75]} geometry={rockGeom} material={rockMat} />

      {/* Main cascading curtain */}
      <mesh position={[0, -halfDrop + 0.4, 0.15]} geometry={cascadeGeom} material={waterMat} />

      {/* Offset secondary spray curtain for layered volumetric parallax */}
      {quality !== 'low' && (
        <mesh
          position={[0.25, -halfDrop - 0.3, 0.75]}
          scale={[1.1, 0.98, 1.06]}
          geometry={cascadeGeom}
          material={outerWaterMat}
        />
      )}

      {/* Fine GPU-animated spray droplets */}
      {sprayCount > 0 && <points geometry={sprayGeom} material={sprayMat} />}

      {/* Layered mist plumes dissolving the cascade into the cloud sea below */}
      <mesh position={[0, -dropHeight + 3.4, 3.2]} material={mistMat}>
        <planeGeometry args={[width * 4.4, 17]} />
      </mesh>
      {quality !== 'low' && (
        <>
          <mesh position={[width * 0.35, -dropHeight + 5.8, 4.8]} rotation={[0, -0.55, 0]} material={mistMat}>
            <planeGeometry args={[width * 3.8, 14]} />
          </mesh>
          <mesh position={[-width * 0.32, -dropHeight + 5.2, 4.1]} rotation={[0, 0.55, 0]} material={mistMat}>
            <planeGeometry args={[width * 3.4, 13]} />
          </mesh>
        </>
      )}
    </group>
  );
};

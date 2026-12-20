'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_PALETTE } from '../config/kingdomConfig';
import { createCloudVeilMaterial, createWaterfallMaterial } from '../shaders/kingdomShaders';
import type { ProceduralTextureSet } from '../materials/kingdomTextures';
import { useStoryGlb } from './useStoryGlb';
import { HeroFlora } from './HeroFlora';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

interface GatewayHeroIslandProps {
  quality: QualityTier;
  textures: ProceduralTextureSet;
}

/**
 * Chapter 01 — The Gateway of Awakening (Phase 1.5 Blender GLB Hero Build).
 * Combines Meshopt-compressed Blender 5.3.1 hero models:
 *  - /story/models/hero-floating-island.glb (52.78 KB)
 *  - /story/models/gateway-of-awakening.glb (117.46 KB)
 * with live Three.js atmospheric animation (swaying banners, rotating gold crest,
 * twin shader waterfalls + mist, ancient north bridge, and instanced Blender trees).
 */
export const GatewayHeroIsland: React.FC<GatewayHeroIslandProps> = ({ quality, textures }) => {
  const islandScene = useStoryGlb('/story/models/hero-floating-island.glb', true, true);
  const gatewayScene = useStoryGlb('/story/models/gateway-of-awakening.glb', true, true);

  const waterfallMat = useMemo(() => createWaterfallMaterial(), []);
  const mistMat = useMemo(() => createCloudVeilMaterial(0.68), []);
  const waterfallMatRef = useRef<THREE.ShaderMaterial>(waterfallMat);
  const mistMatRef = useRef<THREE.ShaderMaterial>(mistMat);

  const bannerLeftRef = useRef<THREE.Mesh>(null);
  const bannerRightRef = useRef<THREE.Mesh>(null);
  const crestRef = useRef<THREE.Group>(null);

  const limestoneLightMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.limestoneLight,
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.16,
        roughness: 0.78,
        metalness: 0.04,
      }),
    [textures]
  );
  const limestoneTrimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.limestoneMid,
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.14,
        roughness: 0.82,
        metalness: 0.05,
      }),
    [textures]
  );
  const sandstoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.sandstoneWarm,
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.18,
        roughness: 0.84,
        metalness: 0.04,
      }),
    [textures]
  );
  const goldMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.goldAccent,
        roughness: 0.28,
        metalness: 0.86,
      }),
    []
  );
  const bannerMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#9C4634',
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    []
  );
  const lanternGlowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFF0C2',
        emissive: '#FFB547',
        emissiveIntensity: 2.5,
        roughness: 0.18,
      }),
    []
  );

  useEffect(() => {
    waterfallMatRef.current = waterfallMat;
    mistMatRef.current = mistMat;
    return () => {
      waterfallMat.dispose();
      mistMat.dispose();
      limestoneLightMat.dispose();
      limestoneTrimMat.dispose();
      sandstoneMat.dispose();
      goldMat.dispose();
      bannerMat.dispose();
      lanternGlowMat.dispose();
    };
  }, [waterfallMat, mistMat, limestoneLightMat, limestoneTrimMat, sandstoneMat, goldMat, bannerMat, lanternGlowMat]);

  const timeRef = useRef(0);
  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const motion = storyStore.getReducedMotion() ? 0.15 : 1.0;
    timeRef.current += dt * motion;
    const t = timeRef.current;

    waterfallMatRef.current.uniforms.uTime.value = t;
    mistMatRef.current.uniforms.uTime.value = t;

    if (bannerLeftRef.current) {
      bannerLeftRef.current.rotation.x = 0.06 + Math.sin(t * 1.55) * 0.07 * motion;
    }
    if (bannerRightRef.current) {
      bannerRightRef.current.rotation.x = 0.06 + Math.sin(t * 1.55 + 0.9) * 0.07 * motion;
    }
    if (crestRef.current) {
      crestRef.current.rotation.y = t * 0.3 * motion;
    }
  });

  return (
    <group name="hero-gateway-island" position={[0, 0, 0]}>
      {/* Blender 5.3.1 sculpted multi-mass floating limestone island (glTF Y-up) */}
      {islandScene && <primitive object={islandScene} position={[0, -1.6, 0]} />}

      {/* Blender 5.3.1 monumental beveled Gateway of Awakening (rotated 180° so stairs/lanterns face +Z camera) */}
      {gatewayScene && (
        <primitive object={gatewayScene} position={[0, 2.35, -3.0]} rotation={[0, Math.PI, 0]} />
      )}

      {/* Subtle animated elements paired with the Blender Gateway */}
      <group position={[0, 2.35, -3.0]} name="gateway-dynamic-accents">
        {/* Rotating celestial bronze-gold finial crest */}
        <group ref={crestRef} position={[0, 20.6, 0]}>
          <mesh material={goldMat} castShadow>
            <torusGeometry args={[1.65, 0.14, 12, 32]} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} material={goldMat}>
            <torusGeometry args={[1.2, 0.1, 10, 28]} />
          </mesh>
          <mesh material={lanternGlowMat}>
            <octahedronGeometry args={[0.55, 0]} />
          </mesh>
        </group>

        {/* Gently swaying crimson-terracotta banners */}
        {[-7.2, 7.2].map((bx, i) => (
          <group key={`banner-${i}`} position={[bx, 6.2, 2.75]}>
            <mesh position={[0, 2.3, 0]} rotation={[0, 0, Math.PI / 2]} material={goldMat}>
              <cylinderGeometry args={[0.07, 0.07, 1.85, 8]} />
            </mesh>
            <mesh ref={i === 0 ? bannerLeftRef : bannerRightRef} material={bannerMat}>
              <planeGeometry args={[1.25, 4.6]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Ancient Stone Bridge leading northward toward Island of Origins */}
      <group position={[-5.4, 2.4, -21.5]} rotation={[0, 0.42, 0]} name="north-stone-bridge">
        <mesh material={limestoneLightMat} receiveShadow castShadow>
          <boxGeometry args={[4.8, 0.9, 20.0]} />
        </mesh>
        {[-2.2, 2.2].map((px, i) => (
          <mesh key={`bpar-${i}`} position={[px, 0.85, 0]} material={sandstoneMat} castShadow>
            <boxGeometry args={[0.42, 0.9, 20.0]} />
          </mesh>
        ))}
        {[-6.0, 0, 6.0].map((pz, i) => (
          <mesh key={`barch-${i}`} position={[0, -2.1, pz]} material={limestoneTrimMat} castShadow>
            <boxGeometry args={[4.4, 3.8, 1.25]} />
          </mesh>
        ))}
      </group>

      {/* Twin Cascading Waterfalls spilling naturally from mossy stone rim */}
      <group position={[16.2, 2.2, 9.6]} rotation={[0, 0.56, 0]} name="hero-waterfall-primary">
        <mesh position={[0, 0.32, -2.0]} scale={[1.35, 0.45, 1.1]} material={limestoneTrimMat} receiveShadow>
          <cylinderGeometry args={[2.8, 3.2, 1.2, 14]} />
        </mesh>
        <mesh position={[0, 0.62, -1.8]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3.2, 18]} />
          <meshStandardMaterial color="#8AD8EB" roughness={0.14} metalness={0.18} />
        </mesh>
        <mesh position={[0, -18.5, 0.5]}>
          <planeGeometry args={[5.6, 38.5, 8, 24]} />
          <primitive object={waterfallMat} attach="material" />
        </mesh>
        <mesh position={[0, -34.5, 2.6]}>
          <planeGeometry args={[24, 16]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
        <mesh position={[1.4, -32.2, 4.6]} rotation={[0, -0.45, 0]}>
          <planeGeometry args={[20, 13]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
      </group>

      <group position={[22.4, 1.6, 2.4]} rotation={[0, 1.12, 0]} name="hero-waterfall-secondary">
        <mesh position={[0, -15.5, 0.2]}>
          <planeGeometry args={[2.6, 32.0, 4, 16]} />
          <primitive object={waterfallMat} attach="material" />
        </mesh>
        <mesh position={[0, -29.5, 1.8]}>
          <planeGeometry args={[12, 9]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
      </group>

      {/* Instanced Blender-sculpted cypress & broadleaf trees + wildflowers */}
      <HeroFlora quality={quality} />
    </group>
  );
};

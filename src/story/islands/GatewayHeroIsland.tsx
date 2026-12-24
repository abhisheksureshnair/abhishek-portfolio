'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_PALETTE, USE_COURTYARD_V2, USE_GATEWAY_V2, USE_HERO_ISLAND_V2 } from '../config/kingdomConfig';
import { createCloudVeilMaterial, createWaterfallMaterial } from '../shaders/kingdomShaders';
import type { ProceduralTextureSet } from '../materials/kingdomTextures';
import { applyKingdomPbrToScene, type KingdomPbrSet } from '../materials/kingdomPbrMaterials';
import { useStoryGlb } from './useStoryGlb';
import { Chapter01Props } from './Chapter01Props';
import { HeroFlora } from './HeroFlora';
import { TravellerRig } from '../components/TravellerRig';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

interface GatewayHeroIslandProps {
  quality: QualityTier;
  textures: ProceduralTextureSet;
  pbr: KingdomPbrSet;
}

/**
 * Chapter 01 — The Gateway of Awakening (Phase 3.1 Production Vertical Slice).
 * Combines Meshopt-compressed Blender 5.3.1 hero models with CC0 Poly Haven
 * PBR textures, curved multi-layered waterfalls, flickering staircase lanterns,
 * stone viaduct bridge toward Chapter 02, and GPU-animated flora.
 */
export const GatewayHeroIsland: React.FC<GatewayHeroIslandProps> = ({ quality, textures, pbr }) => {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const gatewayModelUrl = search.includes('gateway=v1')
    ? '/story/models/gateway-of-awakening.glb'
    : USE_GATEWAY_V2
      ? '/story/models/gateway-of-awakening-v2.glb'
      : '/story/models/gateway-of-awakening.glb';
  const useCourtyardV2 = !search.includes('courtyard=v1') && USE_COURTYARD_V2;
  const heroIslandUrl = search.includes('island=v2')
    ? '/story/models/hero-floating-island-v2.glb'
    : search.includes('island=v1')
      ? '/story/models/hero-floating-island.glb'
      : USE_HERO_ISLAND_V2
        ? '/story/models/hero-floating-island-v2.glb'
        : '/story/models/hero-floating-island.glb';
  const hideProps = search.includes('noprops=1');
  const hideFlora = search.includes('noflora=1');
  const hideTraveller = search.includes('notraveller=1');

  const islandScene = useStoryGlb(heroIslandUrl, false, true);
  const gatewayScene = useStoryGlb(gatewayModelUrl, true, true);
  const courtyardScene = useStoryGlb('/story/models/chapter01-courtyard-v2.glb', true, true);
  const viaductScene = useStoryGlb('/story/models/viaduct-bridge.glb', true, true);

  const criticalArchitectureReady = Boolean(
    islandScene && gatewayScene && viaductScene && (!useCourtyardV2 || courtyardScene)
  );

  useEffect(() => {
    if (criticalArchitectureReady) {
      storyStore.setSceneReady(true);
    }
  }, [criticalArchitectureReady]);

  useEffect(() => {
    if (islandScene) applyKingdomPbrToScene(islandScene, pbr);
  }, [islandScene, pbr]);

  useEffect(() => {
    if (gatewayScene) applyKingdomPbrToScene(gatewayScene, pbr);
  }, [gatewayScene, pbr]);

  useEffect(() => {
    if (courtyardScene) applyKingdomPbrToScene(courtyardScene, pbr);
  }, [courtyardScene, pbr]);

  useEffect(() => {
    if (viaductScene) applyKingdomPbrToScene(viaductScene, pbr);
  }, [viaductScene, pbr]);

  // Curved 3D waterfall cascade geometry (no flat vertical strip!)
  const waterfallArcGeom = useMemo(() => {
    const geom = new THREE.PlaneGeometry(6.2, 40.0, 12, 28);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const vNorm = 1.0 - (y + 20.0) / 40.0; // 0 at top -> 1 at bottom
      const curveZ = Math.sin(Math.min(1, vNorm * 1.4) * Math.PI * 0.5) * 2.8;
      const archX = (1.0 - (x / 3.1) ** 2) * 0.55;
      pos.setZ(i, curveZ + archX);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  const lanternLightARef = useRef<THREE.PointLight>(null);
  const lanternLightBRef = useRef<THREE.PointLight>(null);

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
      waterfallArcGeom.dispose();
      waterfallMat.dispose();
      mistMat.dispose();
      limestoneLightMat.dispose();
      limestoneTrimMat.dispose();
      sandstoneMat.dispose();
      goldMat.dispose();
      bannerMat.dispose();
      lanternGlowMat.dispose();
    };
  }, [waterfallArcGeom, waterfallMat, mistMat, limestoneLightMat, limestoneTrimMat, sandstoneMat, goldMat, bannerMat, lanternGlowMat]);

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
    if (lanternLightARef.current) {
      lanternLightARef.current.intensity = 5.5 + Math.sin(t * 6.3) * 0.55 + Math.cos(t * 11.1) * 0.25;
    }
    if (lanternLightBRef.current) {
      lanternLightBRef.current.intensity = 5.5 + Math.sin(t * 5.8 + 1.4) * 0.55 + Math.cos(t * 9.7) * 0.25;
    }
  });

  return (
    <group name="hero-gateway-island" position={[0, 0, 0]}>
      {/* Blender 5.3.1 sculpted multi-mass floating limestone island */}
      {islandScene && <primitive object={islandScene} position={[0, 0, 0]} />}

      {/* Blender 5.3.1 monumental Gateway of Awakening + weathered staircase (facing +Z) */}
      {gatewayScene && (
        <primitive object={gatewayScene} position={[0, 2.35, -3.0]} />
      )}

      {/* Phase 3.6 Realistic Sandstone Courtyard & Balustrades (aligned to gateway & traveller) */}
      {useCourtyardV2 && courtyardScene && (
        <primitive object={courtyardScene} position={[0, 2.35, -3.0]} />
      )}

      {/* Downloaded CC0 Poly Haven Courtyard Props with InstancedMesh LOD & culling */}
      {criticalArchitectureReady && !hideProps && <Chapter01Props quality={quality} />}

      {/* Animated Fantasy Traveller Prototype (gated until supporting architecture is ready) */}
      {criticalArchitectureReady && !hideTraveller && <TravellerRig />}

      {/* Warm flickering staircase lantern lights */}
      {quality !== 'low' && (
        <>
          <pointLight ref={lanternLightARef} position={[-5.4, 5.2, 6.8]} color="#FFB95A" intensity={5.5} distance={18} decay={2} />
          <pointLight ref={lanternLightBRef} position={[5.4, 5.2, 6.8]} color="#FFB95A" intensity={5.5} distance={18} decay={2} />
        </>
      )}

      {/* Subtle animated elements paired with the Blender Gateway (gated on architecture load) */}
      {criticalArchitectureReady && (
        <group position={[0, 2.35, -3.0]} name="gateway-dynamic-accents">
        {/* Rotating celestial bronze-gold finial crest */}
        <group ref={crestRef} position={[0, 19.8, 0]}>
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
      )}

      {/* Blender Arched Stone Viaduct Bridge leading northward toward Island of Origins */}
      {viaductScene ? (
        <primitive object={viaductScene} position={[-13.5, 2.2, -38.0]} rotation={[0, 0.56, 0]} />
      ) : (
        <group position={[-13.5, 2.2, -38.0]} rotation={[0, 0.56, 0]} name="north-stone-bridge">
          <mesh material={limestoneLightMat} receiveShadow castShadow>
            <boxGeometry args={[5.2, 0.9, 32.0]} />
          </mesh>
        </group>
      )}

      {/* Curved Multi-Layered Cascading Waterfalls (gated on island load) */}
      {criticalArchitectureReady && (
        <>
          <group position={[27.5, 1.2, 11.0]} rotation={[0, 0.52, 0]} name="hero-waterfall-primary">
        <mesh position={[0, 0.2, -1.8]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[4.2, 22]} />
          <meshStandardMaterial color="#7BCDE0" roughness={0.12} metalness={0.22} />
        </mesh>
        <mesh position={[0, -19.2, 0.4]} geometry={waterfallArcGeom}>
          <primitive object={waterfallMat} attach="material" />
        </mesh>
        {/* Secondary spray curtain slightly offset for volumetric parallax */}
        {quality !== 'low' && (
          <mesh position={[0.4, -19.8, 1.1]} scale={[1.12, 1.0, 1.08]} geometry={waterfallArcGeom}>
            <primitive object={waterfallMat} attach="material" />
          </mesh>
        )}
        <mesh position={[0, -35.0, 3.2]}>
          <planeGeometry args={[28, 18]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
        <mesh position={[2.2, -32.5, 5.2]} rotation={[0, -0.55, 0]}>
          <planeGeometry args={[24, 15]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
        <mesh position={[-2.0, -33.2, 4.4]} rotation={[0, 0.55, 0]}>
          <planeGeometry args={[22, 14]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
      </group>

      <group position={[29.5, 0.8, 1.8]} rotation={[0, 1.18, 0]} name="hero-waterfall-secondary">
        <mesh position={[0, -16.0, 0.4]} scale={[0.52, 0.86, 0.7]} geometry={waterfallArcGeom}>
          <primitive object={waterfallMat} attach="material" />
        </mesh>
        <mesh position={[0, -30.5, 2.2]}>
          <planeGeometry args={[16, 11]} />
          <primitive object={mistMat} attach="material" />
        </mesh>
      </group>
        </>
      )}

      {/* Instanced Blender-sculpted cypress & broadleaf trees + wildflowers */}
      {criticalArchitectureReady && !hideFlora && <HeroFlora quality={quality} />}
    </group>
  );
};

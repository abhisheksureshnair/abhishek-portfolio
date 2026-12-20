'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_PALETTE, SUN_POSITION } from '../config/kingdomConfig';
import { createSeededRng } from '../islands/proceduralNoise';
import {
  createCloudSeaMaterial,
  createCloudVeilMaterial,
  createGoldenMotesMaterial,
  createSkyDomeMaterial,
} from '../shaders/kingdomShaders';
import { DistantBirds } from './DistantBirds';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

interface KingdomAtmosphereProps {
  quality: QualityTier;
}

export const KingdomAtmosphere: React.FC<KingdomAtmosphereProps> = ({ quality }) => {
  const skyMaterial = useMemo(() => createSkyDomeMaterial(), []);
  const cloudSeaMat = useMemo(() => createCloudSeaMaterial(), []);
  const openingVeilMat = useMemo(() => createCloudVeilMaterial(0.68), []);
  const bankVeilMat = useMemo(() => createCloudVeilMaterial(0.46), []);
  const motesMat = useMemo(() => createGoldenMotesMaterial(), []);

  const skyMatRef = useRef<THREE.ShaderMaterial>(skyMaterial);
  const cloudSeaMatRef = useRef<THREE.ShaderMaterial>(cloudSeaMat);
  const openingVeilRef = useRef<THREE.Group>(null);
  const openingVeilMatRef = useRef<THREE.ShaderMaterial>(openingVeilMat);
  const bankVeilMatRef = useRef<THREE.ShaderMaterial>(bankVeilMat);
  const motesMatRef = useRef<THREE.ShaderMaterial>(motesMat);

  // Soft painterly flanking cloud bank cards (replaces flat geometric puffs)
  const cloudBanks = useMemo(() => {
    const rng = createSeededRng(4207);
    const count = quality === 'low' ? 18 : quality === 'medium' ? 28 : 38;
    const list: { x: number; y: number; z: number; w: number; h: number; ry: number }[] = [];
    for (let i = 0; i < count; i++) {
      const z = 72 - (i / count) * 560 + (rng() - 0.5) * 28;
      const side = i % 2 === 0 ? -1 : 1;
      const climb = z < -120 ? Math.min(1, (-120 - z) / 340) * 34 : 0;
      list.push({
        x: side * (48 + rng() * 115),
        y: -18 + climb + (rng() - 0.35) * 28,
        z,
        w: 75 + rng() * 75,
        h: 34 + rng() * 28,
        ry: (rng() - 0.5) * 0.45,
      });
    }
    return list;
  }, [quality]);

  // Sunlit golden dust motes floating along the opening & kingdom corridor
  const moteCount = quality === 'low' ? 120 : quality === 'medium' ? 240 : 360;
  const moteGeometry = useMemo(() => {
    const rng = createSeededRng(9091);
    const positions = new Float32Array(moteCount * 3);
    const scales = new Float32Array(moteCount);
    const phases = new Float32Array(moteCount);

    for (let i = 0; i < moteCount; i++) {
      const heroBias = i < moteCount * 0.45;
      if (heroBias) {
        positions[i * 3] = (rng() - 0.5) * 62;
        positions[i * 3 + 1] = -2 + rng() * 28;
        positions[i * 3 + 2] = 48 - rng() * 88;
      } else {
        positions[i * 3] = (rng() - 0.5) * 140;
        positions[i * 3 + 1] = 2 + rng() * 58;
        positions[i * 3 + 2] = -30 - rng() * 410;
      }
      scales[i] = 0.55 + rng() * 1.15;
      phases[i] = rng() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    return geom;
  }, [moteCount]);

  useEffect(() => {
    skyMatRef.current = skyMaterial;
    cloudSeaMatRef.current = cloudSeaMat;
    openingVeilMatRef.current = openingVeilMat;
    bankVeilMatRef.current = bankVeilMat;
    motesMatRef.current = motesMat;
    return () => {
      skyMaterial.dispose();
      cloudSeaMat.dispose();
      openingVeilMat.dispose();
      bankVeilMat.dispose();
      motesMat.dispose();
      moteGeometry.dispose();
    };
  }, [skyMaterial, cloudSeaMat, openingVeilMat, bankVeilMat, motesMat, moteGeometry]);

  const timeRef = useRef(0);
  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const speed = storyStore.getReducedMotion() ? 0.15 : 1.0;
    timeRef.current += dt * speed;
    const t = timeRef.current;

    skyMatRef.current.uniforms.uTime.value = t;
    cloudSeaMatRef.current.uniforms.uTime.value = t;
    openingVeilMatRef.current.uniforms.uTime.value = t;
    bankVeilMatRef.current.uniforms.uTime.value = t;
    motesMatRef.current.uniforms.uTime.value = t;

    // Faster opening cloud-parting choreography [0.00 -> 0.045] so hero stone stays crisp
    const p = storyStore.getProgress();
    const part = Math.max(0, Math.min(1, p / 0.045));
    const smoothPart = part * part * (3 - 2 * part);
    openingVeilMatRef.current.uniforms.uOpacity.value = 0.56 * (1 - smoothPart);
    if (openingVeilRef.current) {
      openingVeilRef.current.position.y = 6.6 + smoothPart * 2.4;
      const children = openingVeilRef.current.children;
      if (children[0]) children[0].position.x = -6.0 - smoothPart * 24;
      if (children[1]) children[1].position.x = 6.0 + smoothPart * 24;
      if (children[2]) children[2].position.y = -1.6 - smoothPart * 6.5;
    }
  });

  const shadowMapSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;

  return (
    <group name="kingdom-atmosphere">
      {/* Distance atmospheric fog blending distant spires softly into golden horizon */}
      <fogExp2 attach="fog" args={[KINGDOM_PALETTE.fogColor, 0.0023]} />

      {/* Seamless golden-hour sky dome with high-altitude cirrus clouds */}
      <mesh name="sky-dome" scale={780} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 20]} />
        <primitive object={skyMaterial} attach="material" />
      </mesh>

      {/* Primary lighting rig: warm golden directional key + balanced hemisphere fill */}
      <hemisphereLight args={['#9EC4EC', '#8B7456', 0.92]} />
      <directionalLight
        position={[SUN_POSITION[0], SUN_POSITION[1], SUN_POSITION[2]]}
        intensity={3.25}
        color="#FFD896"
        castShadow={quality !== 'low'}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={80}
        shadow-camera-far={440}
        shadow-camera-left={-68}
        shadow-camera-right={68}
        shadow-camera-top={58}
        shadow-camera-bottom={-58}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {/* Cool azure opposite rim light to carve dramatic cliff undersides */}
      <directionalLight position={[-110, 38, 120]} intensity={0.85} color="#9AC2EE" />

      {/* Swirling luminous cloud sea beneath the floating kingdom */}
      <mesh
        position={[0, -36, -210]}
        rotation={[-Math.PI / 2, 0, 0]}
        frustumCulled={false}
        name="swirling-cloud-sea"
      >
        <planeGeometry args={[920, 920, 48, 48]} />
        <primitive object={cloudSeaMat} attach="material" />
      </mesh>

      {/* Soft painted flanking cloud banks for rich depth & golden-hour volume */}
      <group name="layered-cloud-banks">
        {cloudBanks.map((b, i) => (
          <mesh key={`cbank-${i}`} position={[b.x, b.y, b.z]} rotation={[0, b.ry, 0]}>
            <planeGeometry args={[b.w, b.h]} />
            <primitive object={bankVeilMat} attach="material" />
          </mesh>
        ))}
      </group>

      {/* Opening cloud-parting veil directly framing the 0% -> 5% reveal */}
      <group ref={openingVeilRef} position={[0, 6.6, 44]} name="opening-cloud-veil">
        <mesh position={[-6.0, 0.4, 0]}>
          <planeGeometry args={[30, 18]} />
          <primitive object={openingVeilMat} attach="material" />
        </mesh>
        <mesh position={[6.0, -0.3, -1.6]}>
          <planeGeometry args={[30, 18]} />
          <primitive object={openingVeilMat} attach="material" />
        </mesh>
        <mesh position={[0, -1.6, -3.6]}>
          <planeGeometry args={[38, 15]} />
          <primitive object={openingVeilMat} attach="material" />
        </mesh>
      </group>

      {/* Living world: gliding distant bird flocks */}
      <DistantBirds count={quality === 'low' ? 12 : 24} />

      {/* Sunlit drifting pollen / dust motes */}
      <points geometry={moteGeometry} material={motesMat} frustumCulled={false} name="golden-motes" />
    </group>
  );
};

'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { SUN_POSITION } from '../config/kingdomConfig';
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

  const fogRef = useRef<THREE.FogExp2>(null);
  const fillRef = useRef<THREE.HemisphereLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const skyMatRef = useRef<THREE.ShaderMaterial>(skyMaterial);
  const cloudSeaMatRef = useRef<THREE.ShaderMaterial>(cloudSeaMat);
  const openingVeilRef = useRef<THREE.Group>(null);
  const openingVeilMatRef = useRef<THREE.ShaderMaterial>(openingVeilMat);
  const bankVeilMatRef = useRef<THREE.ShaderMaterial>(bankVeilMat);
  const motesMatRef = useRef<THREE.ShaderMaterial>(motesMat);

    // Multi-elevation flanking & high-altitude cloud banks
  const { cloudBanks, highClouds } = useMemo(() => {
    const rng = createSeededRng(4207);
    const count = quality === 'low' ? 18 : quality === 'medium' ? 30 : 42;
    const list: { x: number; y: number; z: number; w: number; h: number; ry: number }[] = [];
    for (let i = 0; i < count; i++) {
      const z = 72 - (i / count) * 560 + (rng() - 0.5) * 28;
      const side = i % 2 === 0 ? -1 : 1;
      const climb = z < -120 ? Math.min(1, (-120 - z) / 340) * 34 : 0;
      list.push({
        x: side * (46 + rng() * 115),
        y: -18 + climb + (rng() - 0.35) * 28,
        z,
        w: 80 + rng() * 75,
        h: 36 + rng() * 28,
        ry: (rng() - 0.5) * 0.45,
      });
    }
    const highCount = quality === 'low' ? 6 : 14;
    const highList: { x: number; y: number; z: number; w: number; h: number; ry: number }[] = [];
    for (let i = 0; i < highCount; i++) {
      highList.push({
        x: (rng() - 0.5) * 240,
        y: 38 + rng() * 28,
        z: 10 - (i / highCount) * 480,
        w: 95 + rng() * 80,
        h: 24 + rng() * 18,
        ry: (rng() - 0.5) * 0.3,
      });
    }
    return { cloudBanks: list, highClouds: highList };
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

    // Opening mist-parting choreography driven by introProgress [0 -> 1] and scroll progress
    const introP = storyStore.getIntroProgress();
    const scrollP = storyStore.getProgress();
    // Stronger atmospheric perspective while the near courtyard and distant
    // kingdoms share the frame; fade to the original density for Chapter 02.
    const chapterTransition = THREE.MathUtils.smoothstep(scrollP, 0.10, 0.17);
    if (fogRef.current) {
      fogRef.current.density = THREE.MathUtils.lerp(0.0055, 0.0028, chapterTransition);
    }
    if (fillRef.current) {
      fillRef.current.intensity = THREE.MathUtils.lerp(0.63, 0.92, chapterTransition);
    }
    if (rimRef.current) {
      rimRef.current.intensity = THREE.MathUtils.lerp(0.60, 0.85, chapterTransition);
    }
    const part = Math.max(0, Math.min(1, Math.max(introP * 1.15, scrollP / 0.045)));
    const smoothPart = part * part * (3 - 2 * part);
    openingVeilMatRef.current.uniforms.uOpacity.value = 0.78 * (1 - smoothPart);
    if (openingVeilRef.current) {
      openingVeilRef.current.position.y = 7.4 + smoothPart * 3.5;
      openingVeilRef.current.visible = smoothPart < 0.995;
      const children = openingVeilRef.current.children;
      if (children[0]) children[0].position.x = -5.0 - smoothPart * 28;
      if (children[1]) children[1].position.x = 5.0 + smoothPart * 28;
      if (children[2]) children[2].position.y = -1.2 - smoothPart * 8.0;
    }
  });

  const shadowMapSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;

  return (
    <group name="kingdom-atmosphere">
      {/* Distance atmospheric fog blending distant islands softly into golden-apricot horizon */}
      <fogExp2 ref={fogRef} attach="fog" args={['#E2C9AE', 0.0055]} />

      {/* Lightweight procedural golden-hour IBL Environment (zero HDRI stall/VRAM spike) */}
      {quality !== 'low' && (
        <Environment resolution={128} frames={1} environmentIntensity={0.65}>
          <Lightformer form="circle" intensity={3.2} color="#FFF2CE" scale={18} position={[30, 18, -60]} />
          <Lightformer form="rect" intensity={1.4} color="#5B8EC9" scale={[60, 30, 1]} position={[0, 40, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <Lightformer form="rect" intensity={1.1} color="#D6B78D" scale={[60, 60, 1]} position={[0, -30, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </Environment>
      )}

      {/* Seamless golden-hour sky dome with high-altitude cirrus clouds */}
      <mesh name="sky-dome" scale={780} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 20]} />
        <primitive object={skyMaterial} attach="material" />
      </mesh>

      {/* Warm directional key + cool fill. Sun distance is ~277m: shadow far must cover the gateway. */}
      <hemisphereLight ref={fillRef} args={['#9EC4EC', '#8B7456', 0.63]} />
      <directionalLight
        position={[SUN_POSITION[0], SUN_POSITION[1], SUN_POSITION[2]]}
        intensity={3.1}
        color="#FFE0A3"
        castShadow={quality !== 'low'}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={135}
        shadow-camera-far={365}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.00025}
        shadow-normalBias={0.045}
        shadow-radius={2.5}
      />
      {/* Cool azure opposite rim light to carve dramatic cliff undersides */}
      <directionalLight ref={rimRef} position={[-110, 38, 120]} intensity={0.60} color="#9AC2EE" />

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

      {/* Soft painted flanking & high-altitude cloud banks for rich depth */}
      <group name="layered-cloud-banks">
        {cloudBanks.map((b, i) => (
          <mesh key={`cbank-${i}`} position={[b.x, b.y, b.z]} rotation={[0, b.ry, 0]}>
            <planeGeometry args={[b.w, b.h]} />
            <primitive object={bankVeilMat} attach="material" />
          </mesh>
        ))}
        {highClouds.map((b, i) => (
          <mesh key={`chigh-${i}`} position={[b.x, b.y, b.z]} rotation={[0, b.ry, 0]}>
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

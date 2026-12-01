'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { worldStore } from '../../stores/worldStore';

const _chassisGeo = new THREE.BoxGeometry(0.34, 0.70, 0.026);
const _bezelGeo = new THREE.BoxGeometry(0.315, 0.67, 0.004);
const _screenGeo = new THREE.PlaneGeometry(0.295, 0.63);
const _cameraCutoutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.006, 12);
const _standPostGeo = new THREE.CylinderGeometry(0.025, 0.04, 0.24, 12);
const _standBaseGeo = new THREE.BoxGeometry(0.42, 0.03, 0.28);
const _totemGeo = new THREE.BoxGeometry(0.26, 0.14, 0.035);
const _stageNodeGeo = new THREE.SphereGeometry(0.032, 10, 10);
const _packetGeo = new THREE.SphereGeometry(0.042, 12, 12);

function makeMobileScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070c18';
  ctx.fillRect(0, 0, 256, 512);

  // Header bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 78);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('TraqInn SchoolBus', 18, 42);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 13px ui-monospace, monospace';
  ctx.fillText('SIMULATED ROUTE VIEW', 18, 64);

  // Map card
  ctx.fillStyle = '#0c192c';
  ctx.fillRect(16, 94, 224, 210);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 94, 224, 210);

  // Route polyline
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(42, 260);
  ctx.lineTo(105, 195);
  ctx.lineTo(175, 170);
  ctx.lineTo(214, 130);
  ctx.stroke();

  // Bus marker
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(140, 182, 9, 0, Math.PI * 2);
  ctx.fill();

  // Status cards
  ctx.fillStyle = '#111c33';
  ctx.fillRect(16, 320, 224, 72);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Next Stop: Central Ave', 28, 352);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '500 13px ui-monospace, monospace';
  ctx.fillText('Pickup Workflow • Simulated', 28, 376);

  ctx.fillStyle = '#111c33';
  ctx.fillRect(16, 406, 224, 72);
  ctx.fillStyle = '#a855f7';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.fillText('PRESS [E] TO EXPLORE APP', 26, 448);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlatformBadge(title: string, sub: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(title, 128, 54);
  ctx.fillStyle = accent;
  ctx.font = '600 16px ui-monospace, monospace';
  ctx.fillText(sub, 128, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * PHASE 3.7.3 — 3D Interactive Mobile Development Lab Installation
 * - Brushed-aluminum & matte-black smartphone simulator on illuminated stand
 * - React Native (blue) & Flutter (purple) platform architecture totems
 * - Lightweight 5-node mobile API architecture data packet conduit
 */
export const SkillsMobileLab3D: React.FC = () => {
  const packetRef = useRef<THREE.Mesh>(null);
  const phoneGroupRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef<number>(0);

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const mats = useMemo(
    () => ({
      aluminum: new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.28,
        metalness: 0.86,
      }),
      matteBlack: new THREE.MeshStandardMaterial({
        color: '#0b0f17',
        roughness: 0.65,
        metalness: 0.2,
      }),
      frostedBlue: new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.3,
      }),
      purpleNode: new THREE.MeshStandardMaterial({
        color: '#a855f7',
        emissive: '#7e22ce',
        emissiveIntensity: 0.4,
        roughness: 0.25,
        metalness: 0.3,
      }),
      packetOrb: new THREE.MeshBasicMaterial({
        color: '#38bdf8',
      }),
    }),
    []
  );

  const textures = useMemo(
    () => ({
      screen: makeMobileScreenTexture(),
      rn: makePlatformBadge('React Native', 'Android • iOS', '#38bdf8'),
      flutter: makePlatformBadge('Flutter', 'Dart • Widgets', '#a855f7'),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [textures, mats]);

  useFrame((_, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const { activeInteriorBuilding, hqInteriorPhase } = worldStore.getState();
    if (activeInteriorBuilding !== 'skills' || hqInteriorPhase === 'outside') return;
    if (prefersReducedMotion) return;

    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;

    if (phoneGroupRef.current) {
      phoneGroupRef.current.position.y = 1.36 + Math.sin(elapsedRef.current * 1.4) * 0.015;
    }
    if (packetRef.current) {
      const t = (elapsedRef.current * 0.6) % 1;
      packetRef.current.position.x = THREE.MathUtils.lerp(-0.46, 0.46, t);
    }
  });

  return (
    <group name="skills_mobile_lab_3d">
      {/* Illuminated Stand Base & Post */}
      <mesh position={[0, 0.915, 0]} geometry={_standBaseGeo} material={mats.matteBlack} />
      <mesh position={[0, 1.03, -0.02]} geometry={_standPostGeo} material={mats.aluminum} />

      {/* Central Realistic 3D Smartphone Simulator */}
      <group ref={phoneGroupRef} position={[0, 1.36, 0.02]} rotation={[-0.14, 0, 0]}>
        {/* Rounded-proportion Brushed Aluminum Chassis */}
        <mesh geometry={_chassisGeo} material={mats.aluminum} />
        {/* Matte Black Front Bezel */}
        <mesh position={[0, 0, 0.013]} geometry={_bezelGeo} material={mats.matteBlack} />
        {/* Glass Screen Display */}
        <mesh position={[0, -0.008, 0.016]} geometry={_screenGeo}>
          <meshBasicMaterial map={textures.screen} />
        </mesh>
        {/* Top Front Camera Cutout */}
        <mesh
          position={[0, 0.32, 0.016]}
          rotation={[Math.PI / 2, 0, 0]}
          geometry={_cameraCutoutGeo}
          material={mats.matteBlack}
        />
      </group>

      {/* React Native Station (Left) */}
      <group position={[-0.44, 1.15, 0.14]} rotation={[-0.15, 0.25, 0]}>
        <mesh geometry={_totemGeo} material={mats.matteBlack} />
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.24, 0.12]} />
          <meshBasicMaterial map={textures.rn} />
        </mesh>
      </group>

      {/* Flutter Station (Right) */}
      <group position={[0.44, 1.15, 0.14]} rotation={[-0.15, -0.25, 0]}>
        <mesh geometry={_totemGeo} material={mats.matteBlack} />
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.24, 0.12]} />
          <meshBasicMaterial map={textures.flutter} />
        </mesh>
      </group>

      {/* Mobile Architecture Data Flow Conduit */}
      <group position={[0, 0.94, 0.32]}>
        <mesh material={mats.aluminum}>
          <boxGeometry args={[0.98, 0.018, 0.018]} />
        </mesh>
        {[-0.46, -0.23, 0, 0.23, 0.46].map((sx, idx) => (
          <mesh
            key={`mob-node-${idx}`}
            position={[sx, 0, 0]}
            geometry={_stageNodeGeo}
            material={idx % 2 === 0 ? mats.frostedBlue : mats.purpleNode}
          />
        ))}
        <mesh ref={packetRef} position={[-0.46, 0.032, 0]} geometry={_packetGeo} material={mats.packetOrb} />
      </group>
    </group>
  );
};

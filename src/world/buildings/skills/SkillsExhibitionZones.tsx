'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { worldStore, useWorldStore } from '../../stores/worldStore';
import { SkillsFrontendLab3D } from './SkillsFrontendLab3D';
import { SkillsMobileLab3D } from './SkillsMobileLab3D';
import { SkillsBackendLab3D } from './SkillsBackendLab3D';
import { SkillsAILab3D } from './SkillsAILab3D';

export type SkillsZoneId =
  | 'skills:frontend'
  | 'skills:mobile'
  | 'skills:backend'
  | 'skills:ai';

export interface SkillsZoneConfig {
  id: SkillsZoneId;
  label: string;
  worldPos: [number, number, number];
  focusTarget: [number, number, number];
}

export const SKILLS_EXHIBITION_ZONES: SkillsZoneConfig[] = [
  {
    id: 'skills:frontend',
    label: 'Frontend',
    worldPos: [-44.2, 0.255, -4.4],
    focusTarget: [-44.2, 1.45, -4.4],
  },
  {
    id: 'skills:mobile',
    label: 'Mobile',
    worldPos: [-44.2, 0.255, 4.4],
    focusTarget: [-44.2, 1.45, 4.4],
  },
  {
    id: 'skills:backend',
    label: 'Backend',
    worldPos: [-36.8, 0.255, -4.6],
    focusTarget: [-36.8, 1.45, -4.6],
  },
  {
    id: 'skills:ai',
    label: 'Python & AI',
    worldPos: [-36.8, 0.255, 4.6],
    focusTarget: [-36.8, 1.45, 4.6],
  },
];

function makePlaqueTex(
  badge: string,
  title: string,
  line1: string,
  accent: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 640, 320);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 620, 300);

  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillStyle = accent;
  ctx.fillText(badge, 32, 58);

  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(title, 32, 112);

  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(line1, 32, 168);

  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillStyle = accent;
  ctx.fillText('PRESS [E] OR CLICK TO INSPECT →', 32, 264);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePhoneScreenTex(title: string, sub: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090f1d';
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.fillRect(16, 28, 224, 90);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 28, 224, 90);

  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(title, 28, 68);
  ctx.font = '500 15px ui-monospace, monospace';
  ctx.fillStyle = color;
  ctx.fillText(sub, 28, 98);

  // Clean UI preview blocks
  ctx.fillStyle = '#111c33';
  ctx.fillRect(16, 140, 224, 140);
  ctx.fillRect(16, 300, 224, 80);
  ctx.fillRect(16, 398, 224, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _baseGeo = new THREE.CylinderGeometry(0.75, 0.85, 0.85, 24);
const _capGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.05, 24);
const _ringGeo = new THREE.RingGeometry(0.84, 0.92, 32);
const _plaqueGeo = new THREE.PlaneGeometry(1.05, 0.52);
const _packetGeo = new THREE.SphereGeometry(0.06, 10, 10);
const _coreGeo = new THREE.OctahedronGeometry(0.2, 0);

const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _toZone = new THREE.Vector3();

export const SkillsExhibitionZones: React.FC = () => {
  const { camera } = useThree();
  const hqHighlightedPanel = useWorldStore((s) => s.hqHighlightedPanel);
  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const highlightedRef = useRef<string | null>(null);
  const elapsedRef = useRef<number>(0);

  const mats = useMemo(
    () => ({
      obsidian: new THREE.MeshStandardMaterial({
        color: '#0b101b',
        roughness: 0.42,
        metalness: 0.35,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: '#b45309',
        roughness: 0.3,
        metalness: 0.82,
      }),
      emeraldGlow: new THREE.MeshBasicMaterial({
        color: '#10b981',
        transparent: true,
        opacity: 0.82,
      }),
      cyanGlow: new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.82,
      }),
      amberGlow: new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.85,
      }),
      uiLayer: new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.25,
        metalness: 0.6,
      }),
    }),
    []
  );

  const textures = useMemo(() => {
    return {
      frontend: makePlaqueTex(
        'ZONE 01 // FRONTEND ENGINEERING',
        'React • JS • HTML5 • CSS3',
        'Component trees, hooks & responsive UI',
        '#38bdf8'
      ),
      mobile: makePlaqueTex(
        'ZONE 02 // MOBILE DEVELOPMENT',
        'React Native • Flutter',
        'Cross-platform Android & iOS systems',
        '#10b981'
      ),
      backend: makePlaqueTex(
        'ZONE 03 // BACKEND & REAL-TIME',
        'Node.js • REST • Socket.IO',
        'Client ↔ Server ↔ Database data flow',
        '#f59e0b'
      ),
      ai: makePlaqueTex(
        'ZONE 04 // PYTHON & AI',
        'Python • AI / LLM Integration',
        'Applied experiments & ongoing learning',
        '#a78bfa'
      ),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [textures, mats]);

  useEffect(() => {
    const handleInteract = () => {
      const { activeInteriorBuilding, hqInteriorPhase, hqNearExit, hqExpandedPanel } =
        worldStore.getState();
      if (activeInteriorBuilding !== 'skills' || hqInteriorPhase !== 'inside' || hqNearExit) {
        return;
      }
      if (hqExpandedPanel) {
        worldStore.getState().setHqExpandedPanel(null);
        return;
      }
      if (highlightedRef.current) {
        if (typeof document !== 'undefined' && document.pointerLockElement) {
          document.exitPointerLock();
        }
        worldStore.getState().setHqExpandedPanel(highlightedRef.current);
      }
    };

    const handleCollapse = () => {
      if (worldStore.getState().hqExpandedPanel !== null) {
        worldStore.getState().setHqExpandedPanel(null);
      }
    };

    window.addEventListener('hq-panel-interact', handleInteract);
    window.addEventListener('hq-panel-collapse', handleCollapse);
    return () => {
      window.removeEventListener('hq-panel-interact', handleInteract);
      window.removeEventListener('hq-panel-collapse', handleCollapse);
    };
  }, []);

  useFrame((_, delta) => {
    const { activeInteriorBuilding, hqInteriorPhase } = worldStore.getState();
    if (activeInteriorBuilding !== 'skills' || hqInteriorPhase === 'outside') return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;

    if (hqInteriorPhase === 'inside') {
      camera.getWorldPosition(_camPos);
      camera.getWorldDirection(_camDir);

      let bestId: string | null = null;
      let bestScore = 0.82;
      for (let i = 0; i < SKILLS_EXHIBITION_ZONES.length; i++) {
        const z = SKILLS_EXHIBITION_ZONES[i];
        _toZone.set(z.focusTarget[0], z.focusTarget[1], z.focusTarget[2]).sub(_camPos);
        const dist = _toZone.length();
        if (dist > 7.5 || dist < 0.4) continue;
        _toZone.divideScalar(dist);
        const dot = _camDir.dot(_toZone);
        if (dot > bestScore) {
          bestScore = dot;
          bestId = z.id;
        }
      }

      if (highlightedRef.current !== bestId) {
        highlightedRef.current = bestId;
        worldStore.getState().setHqHighlightedPanel(bestId);
      }
    }
  });

  const handleSelect = (id: SkillsZoneId, e: any) => {
    e.stopPropagation();
    const { activeInteriorBuilding, hqInteriorPhase, isPointerLocked, hqExpandedPanel } =
      worldStore.getState();
    if (activeInteriorBuilding !== 'skills' || hqInteriorPhase !== 'inside' || isPointerLocked) {
      return;
    }
    worldStore.getState().setHqExpandedPanel(hqExpandedPanel === id ? null : id);
  };

  return (
    <group name="skills_exhibition_zones">
      {/* 1. FRONTEND ENGINEERING ZONE (NW: [-4.2, 0.255, -4.4]) */}
      <group
        position={[-4.2, 0.255, -4.4]}
        rotation={[0, Math.PI * 0.25, 0]}
        onClick={(e) => handleSelect('skills:frontend', e)}
      >
        <mesh position={[0, 0.425, 0]} geometry={_baseGeo} material={mats.obsidian} />
        <mesh position={[0, 0.875, 0]} geometry={_capGeo} material={mats.bronze} />
        <mesh
          position={[0, 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={_ringGeo}
          material={hqHighlightedPanel === 'skills:frontend' ? mats.amberGlow : mats.cyanGlow}
        />
        <mesh position={[0, 0.96, 0.72]} rotation={[-0.42, 0, 0]} geometry={_plaqueGeo}>
          <meshBasicMaterial map={textures.frontend} />
        </mesh>
        {/* 3D Interactive Frontend Engineering Lab Installation */}
        <SkillsFrontendLab3D />
      </group>

      {/* 2. MOBILE DEVELOPMENT ZONE (SW: [-4.2, 0.255, 4.4]) */}
      <group
        position={[-4.2, 0.255, 4.4]}
        rotation={[0, Math.PI * 0.75, 0]}
        onClick={(e) => handleSelect('skills:mobile', e)}
      >
        <mesh position={[0, 0.425, 0]} geometry={_baseGeo} material={mats.obsidian} />
        <mesh position={[0, 0.875, 0]} geometry={_capGeo} material={mats.bronze} />
        <mesh
          position={[0, 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={_ringGeo}
          material={hqHighlightedPanel === 'skills:mobile' ? mats.amberGlow : mats.emeraldGlow}
        />
        <mesh position={[0, 0.96, 0.72]} rotation={[-0.42, 0, 0]} geometry={_plaqueGeo}>
          <meshBasicMaterial map={textures.mobile} />
        </mesh>
        {/* 3D Interactive Mobile Development Lab */}
        <SkillsMobileLab3D />
      </group>

      {/* 3. BACKEND & REAL-TIME SYSTEMS ZONE (NE: [3.2, 0.255, -4.6]) */}
      <group
        position={[3.2, 0.255, -4.6]}
        rotation={[0, -Math.PI * 0.25, 0]}
        onClick={(e) => handleSelect('skills:backend', e)}
      >
        <mesh position={[0, 0.425, 0]} geometry={_baseGeo} material={mats.obsidian} />
        <mesh position={[0, 0.875, 0]} geometry={_capGeo} material={mats.bronze} />
        <mesh
          position={[0, 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={_ringGeo}
          material={hqHighlightedPanel === 'skills:backend' ? mats.amberGlow : mats.cyanGlow}
        />
        <mesh position={[0, 0.96, 0.72]} rotation={[-0.42, 0, 0]} geometry={_plaqueGeo}>
          <meshBasicMaterial map={textures.backend} />
        </mesh>
        {/* 3D Backend & Real-Time Systems Infrastructure Lab */}
        <SkillsBackendLab3D />
      </group>

      {/* 4. PYTHON & AI ZONE (SE: [3.2, 0.255, 4.6]) */}
      <group
        position={[3.2, 0.255, 4.6]}
        rotation={[0, -Math.PI * 0.75, 0]}
        onClick={(e) => handleSelect('skills:ai', e)}
      >
        <mesh position={[0, 0.425, 0]} geometry={_baseGeo} material={mats.obsidian} />
        <mesh position={[0, 0.875, 0]} geometry={_capGeo} material={mats.bronze} />
        <mesh
          position={[0, 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={_ringGeo}
          material={hqHighlightedPanel === 'skills:ai' ? mats.amberGlow : mats.cyanGlow}
        />
        <mesh position={[0, 0.96, 0.72]} rotation={[-0.42, 0, 0]} geometry={_plaqueGeo}>
          <meshBasicMaterial map={textures.ai} />
        </mesh>
        {/* 3D Python & AI Research Lab Sculpture */}
        <SkillsAILab3D />
      </group>
    </group>
  );
};

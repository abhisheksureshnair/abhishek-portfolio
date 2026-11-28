'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import {
  PERSONAL_INFO,
  ALL_PROJECTS,
  INNSPARK_EMPLOYMENT,
} from '@/data/portfolioData';
import { worldStore, useWorldStore } from '../../stores/worldStore';

export type HQExhibitTargetId =
  | 'identity'
  | 'project:flowsync'
  | 'project:echo-desktop-ai'
  | 'project:vts-gps-tracking'
  | 'journey'
  | 'tech_lab';

interface ExhibitTarget {
  id: HQExhibitTargetId;
  label: string;
  position: THREE.Vector3;
}

const EXHIBIT_TARGETS: ExhibitTarget[] = [
  { id: 'identity', label: 'Developer Identity', position: new THREE.Vector3(0, 2.0, -0.35) },
  { id: 'project:flowsync', label: 'FlowSync', position: new THREE.Vector3(-5.6, 1.35, 1.8) },
  { id: 'project:echo-desktop-ai', label: 'Echo Desktop AI', position: new THREE.Vector3(-6.0, 1.35, 3.8) },
  { id: 'project:vts-gps-tracking', label: 'Vehicle Tracking System', position: new THREE.Vector3(-5.6, 1.35, 5.8) },
  { id: 'journey', label: 'Professional Journey', position: new THREE.Vector3(6.5, 1.75, 2.4) },
  { id: 'tech_lab', label: 'Technology Lab', position: new THREE.Vector3(5.0, 1.35, 5.7) },
];

function createCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Shared lightweight geometries
const _plinthBaseGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.9, 28);
const _plinthCapGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.05, 28);
const _plinthRingGeo = new THREE.RingGeometry(0.62, 0.68, 32);
const _plaqueGeo = new THREE.PlaneGeometry(0.95, 0.48);
const _sphereSmGeo = new THREE.SphereGeometry(0.08, 14, 14);
const _nodeGeo = new THREE.OctahedronGeometry(0.16, 0);
const _ringSmGeo = new THREE.TorusGeometry(0.28, 0.015, 8, 32);

const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _toExhibit = new THREE.Vector3();

export const HQMuseumExhibits: React.FC = () => {
  const { camera } = useThree();
  const hqHighlightedPanel = useWorldStore((s) => s.hqHighlightedPanel);
  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const identityEmblemRef = useRef<THREE.Group>(null);
  const flowSyncGroupRef = useRef<THREE.Group>(null);
  const echoCoreRef = useRef<THREE.Mesh>(null);
  const vtsVehicleRef = useRef<THREE.Mesh>(null);
  const techCoreRef = useRef<THREE.Mesh>(null);
  const timelineNodeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const highlightedRef = useRef<string | null>(null);
  const elapsedRef = useRef<number>(0);

  const mats = useMemo(() => {
    return {
      darkStone: new THREE.MeshStandardMaterial({
        color: '#0e1420',
        roughness: 0.45,
        metalness: 0.3,
      }),
      brushedMetal: new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.28,
        metalness: 0.85,
      }),
      warmAccent: new THREE.MeshBasicMaterial({
        color: '#fef3c7',
        transparent: true,
        opacity: 0.85,
      }),
      cyanAccent: new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.8,
      }),
      amberAccent: new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.85,
      }),
      glassScreen: new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.15,
        metalness: 0.65,
      }),
    };
  }, []);

  const textures = useMemo(() => {
    const flowSync = ALL_PROJECTS.find((p) => p.id === 'flowsync')!;
    const echoAi = ALL_PROJECTS.find((p) => p.id === 'echo-desktop-ai')!;
    const vts = ALL_PROJECTS.find((p) => p.id === 'vts-gps-tracking')!;

    const identityTex = createCanvasTexture(1280, 640, (ctx, w, h) => {
      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.25)';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      ctx.font = 'bold 24px ui-monospace, monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'center';
      ctx.fillText('ZONE 01 // DEVELOPER IDENTITY ATRIUM', w / 2, 84);

      ctx.font = 'bold 78px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(PERSONAL_INFO.name, w / 2, 198);

      ctx.font = '600 36px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`${PERSONAL_INFO.title}  •  ${PERSONAL_INFO.subtitle}`, w / 2, 264);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(220, 310);
      ctx.lineTo(w - 220, 310);
      ctx.stroke();

      ctx.font = '500 28px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(
        'Web, mobile, desktop & AI-powered applications built for real-time reliability.',
        w / 2,
        378
      );

      ctx.font = 'bold 24px ui-monospace, monospace';
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(
        '3+ Years Software Development Experience  •  Press [E] to Inspect',
        w / 2,
        520
      );
      ctx.textAlign = 'left';
    });

    const makePlaque = (title: string, sub: string, accent: string) =>
      createCanvasTexture(640, 320, (ctx, w, h) => {
        ctx.fillStyle = '#0b1120';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, w - 20, h - 20);

        ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(title, 34, 86);

        ctx.font = '500 22px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(sub.slice(0, 48), 34, 146);

        ctx.font = 'bold 20px ui-monospace, monospace';
        ctx.fillStyle = accent;
        ctx.fillText('PRESS [E] OR CLICK TO INSPECT →', 34, 262);
      });

    const journeyTex = createCanvasTexture(1024, 512, (ctx, w, h) => {
      ctx.fillStyle = '#0a101d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      ctx.font = 'bold 22px ui-monospace, monospace';
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('ZONE 03 // PROFESSIONAL JOURNEY', 48, 66);

      ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(INNSPARK_EMPLOYMENT.company, 48, 134);

      ctx.font = '600 28px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(
        `${INNSPARK_EMPLOYMENT.officialTitle}  •  ${INNSPARK_EMPLOYMENT.period}`,
        48,
        186
      );

      ctx.font = '500 23px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('• 2020 – 2023: BSc Computer Science (Mannam Memorial NSS College)', 48, 262);
      ctx.fillText(`• ${INNSPARK_EMPLOYMENT.shortPeriod}: ${INNSPARK_EMPLOYMENT.officialTitle} (${INNSPARK_EMPLOYMENT.status})`, 48, 312);
      ctx.fillText('• 2024 – 2026: MCA — AI Specialization (Manipal University Jaipur)', 48, 362);

      ctx.font = 'bold 21px ui-monospace, monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('PRESS [E] OR CLICK FOR RESPONSIBILITIES & CONTRIBUTIONS →', 48, 452);
    });

    const techTex = createCanvasTexture(640, 320, (ctx, w, h) => {
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      ctx.font = 'bold 20px ui-monospace, monospace';
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('ZONE 04 // TECHNOLOGY LAB', 32, 58);

      ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('Frontend • Mobile • Backend • AI', 32, 114);

      ctx.font = '500 20px ui-monospace, monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('React.js • React Native • Flutter • Node.js • Python', 32, 174);

      ctx.font = 'bold 20px ui-monospace, monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('PRESS [E] OR CLICK TO INSPECT TECH LAB →', 32, 264);
    });

    return {
      identityTex,
      flowSyncTex: makePlaque(flowSync.title, flowSync.subtitle, '#38bdf8'),
      echoAiTex: makePlaque(echoAi.title, echoAi.subtitle, '#818cf8'),
      vtsTex: makePlaque(vts.title, vts.subtitle, '#22d3ee'),
      journeyTex,
      techTex,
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
      const { hqInteriorPhase, hqNearExit, hqExpandedPanel } = worldStore.getState();
      if (hqInteriorPhase !== 'inside' || hqNearExit) return;
      if (hqExpandedPanel) {
        worldStore.getState().setHqExpandedPanel(null);
        return;
      }
      const targetId = highlightedRef.current;
      if (targetId) {
        worldStore.getState().setHqExpandedPanel(targetId);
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
    const { hqInteriorPhase } = worldStore.getState();
    if (hqInteriorPhase === 'outside') return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;

    if (hqInteriorPhase === 'inside') {
      camera.getWorldPosition(_camPos);
      camera.getWorldDirection(_camDir);

      let bestId: string | null = null;
      let bestScore = 0.82;

      for (let i = 0; i < EXHIBIT_TARGETS.length; i++) {
        const ex = EXHIBIT_TARGETS[i];
        _toExhibit.subVectors(ex.position, _camPos);
        const dist = _toExhibit.length();
        if (dist > 6.8 || dist < 0.4) continue;
        _toExhibit.divideScalar(dist);
        const dot = _camDir.dot(_toExhibit);
        if (dot > bestScore) {
          bestScore = dot;
          bestId = ex.id;
        }
      }

      if (highlightedRef.current !== bestId) {
        highlightedRef.current = bestId;
        worldStore.getState().setHqHighlightedPanel(bestId);
      }
    }

    if (!prefersReducedMotion) {
      if (identityEmblemRef.current) {
        identityEmblemRef.current.rotation.y += dt * 0.45;
      }
      if (flowSyncGroupRef.current) {
        flowSyncGroupRef.current.rotation.y += dt * 0.65;
      }
      if (echoCoreRef.current) {
        echoCoreRef.current.rotation.y -= dt * 0.75;
        echoCoreRef.current.rotation.x += dt * 0.25;
      }
      if (vtsVehicleRef.current) {
        const ang = elapsedRef.current * 1.4;
        vtsVehicleRef.current.position.set(Math.cos(ang) * 0.28, 0.05, Math.sin(ang) * 0.28);
        vtsVehicleRef.current.rotation.y = -ang;
      }
      if (techCoreRef.current) {
        techCoreRef.current.rotation.y += dt * 0.5;
      }
      for (let i = 0; i < timelineNodeRefs.current.length; i++) {
        const node = timelineNodeRefs.current[i];
        if (node) {
          const s = 1.0 + 0.12 * Math.sin(elapsedRef.current * 2.2 - i * 0.9);
          node.scale.setScalar(s);
        }
      }
    }
  });

  const handleSelect = (id: HQExhibitTargetId, e: any) => {
    e.stopPropagation();
    const { hqInteriorPhase, isPointerLocked, hqExpandedPanel } = worldStore.getState();
    if (hqInteriorPhase !== 'inside' || isPointerLocked) return;
    worldStore.getState().setHqExpandedPanel(hqExpandedPanel === id ? null : id);
  };

  return (
    <group name="hq_museum_exhibits">
      {/* ============================================================ */}
      {/* ZONE 1 — IDENTITY ATRIUM (Center-North Architectural Monolith) */}
      {/* ============================================================ */}
      <group position={[0, 0.22, -0.45]} onClick={(e) => handleSelect('identity', e)}>
        {/* Brushed Metal & Dark Stone Monolith Frame */}
        <mesh position={[0, 1.8, -0.18]}>
          <boxGeometry args={[5.4, 3.6, 0.36]} />
          <primitive object={mats.darkStone} attach="material" />
        </mesh>
        <mesh position={[-2.74, 1.8, -0.1]}>
          <boxGeometry args={[0.1, 3.65, 0.42]} />
          <primitive object={mats.brushedMetal} attach="material" />
        </mesh>
        <mesh position={[2.74, 1.8, -0.1]}>
          <boxGeometry args={[0.1, 3.65, 0.42]} />
          <primitive object={mats.brushedMetal} attach="material" />
        </mesh>
        {/* Integrated Architectural Identity Display */}
        <mesh position={[0, 1.88, 0.02]}>
          <planeGeometry args={[4.8, 2.4]} />
          <meshBasicMaterial map={textures.identityTex} />
        </mesh>
        {/* Highlight Border when Targeted */}
        {hqHighlightedPanel === 'identity' && (
          <mesh position={[0, 1.88, 0.03]}>
            <ringGeometry args={[2.35, 2.42, 4]} />
            <primitive object={mats.cyanAccent} attach="material" />
          </mesh>
        )}
        {/* Sculptural Rotating </> Code Emblem */}
        <group ref={identityEmblemRef} position={[0, 4.05, 0.1]}>
          <mesh geometry={_ringSmGeo} material={mats.cyanAccent} />
          <mesh geometry={_nodeGeo} material={mats.brushedMetal} />
        </group>
      </group>

      {/* ============================================================ */}
      {/* ZONE 2 — INTERACTIVE PROJECTS GALLERY (West Wing Plinths)    */}
      {/* ============================================================ */}
      {[
        {
          id: 'project:flowsync' as const,
          pos: [-5.6, 0.22, 1.8] as [number, number, number],
          tex: textures.flowSyncTex,
        },
        {
          id: 'project:echo-desktop-ai' as const,
          pos: [-6.0, 0.22, 3.8] as [number, number, number],
          tex: textures.echoAiTex,
        },
        {
          id: 'project:vts-gps-tracking' as const,
          pos: [-5.6, 0.22, 5.8] as [number, number, number],
          tex: textures.vtsTex,
        },
      ].map((proj) => {
        const isTargeted = hqHighlightedPanel === proj.id;
        return (
          <group
            key={proj.id}
            position={proj.pos}
            rotation={[0, Math.PI / 2, 0]}
            onClick={(e) => handleSelect(proj.id, e)}
          >
            {/* Dark Stone Pedestal & Brushed Metal Cap */}
            <mesh position={[0, 0.45, 0]} geometry={_plinthBaseGeo} material={mats.darkStone} />
            <mesh position={[0, 0.92, 0]} geometry={_plinthCapGeo} material={mats.brushedMetal} />
            <mesh
              position={[0, 0.01, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={_plinthRingGeo}
              material={isTargeted ? mats.warmAccent : mats.cyanAccent}
            />

            {/* Angled Museum Plaque */}
            <mesh position={[0, 0.98, 0.56]} rotation={[-0.45, 0, 0]} geometry={_plaqueGeo}>
              <meshBasicMaterial map={proj.tex} />
            </mesh>

            {/* Bespoke Lightweight 3D Project Sculpture */}
            {proj.id === 'project:flowsync' && (
              <group ref={flowSyncGroupRef} position={[0, 1.38, 0]}>
                <mesh geometry={_sphereSmGeo} material={mats.cyanAccent} />
                <mesh rotation={[Math.PI / 2, 0, 0]} geometry={_ringSmGeo} material={mats.cyanAccent} />
                {[0, 1, 2].map((idx) => {
                  const a = (idx * Math.PI * 2) / 3;
                  return (
                    <mesh
                      key={`fs-node-${idx}`}
                      position={[Math.cos(a) * 0.28, 0.08 * Math.sin(a * 2), Math.sin(a) * 0.28]}
                      scale={0.65}
                      geometry={_sphereSmGeo}
                      material={mats.warmAccent}
                    />
                  );
                })}
              </group>
            )}

            {proj.id === 'project:echo-desktop-ai' && (
              <group position={[0, 1.35, 0]}>
                {/* Desktop Display Frame */}
                <mesh position={[0, 0, -0.14]} rotation={[-0.15, 0, 0]}>
                  <boxGeometry args={[0.62, 0.4, 0.03]} />
                  <primitive object={mats.glassScreen} attach="material" />
                </mesh>
                {/* Floating AI Core */}
                <mesh ref={echoCoreRef} position={[0, 0.04, 0.06]} geometry={_nodeGeo} material={mats.cyanAccent} />
              </group>
            )}

            {proj.id === 'project:vts-gps-tracking' && (
              <group position={[0, 1.15, 0]}>
                {/* Miniature Road Network Disc */}
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.24, 0.32, 32]} />
                  <primitive object={mats.brushedMetal} attach="material" />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
                  <ringGeometry args={[0.27, 0.29, 32]} />
                  <primitive object={mats.cyanAccent} attach="material" />
                </mesh>
                {/* Moving Vehicle Marker */}
                <mesh ref={vtsVehicleRef} position={[0.28, 0.05, 0]}>
                  <boxGeometry args={[0.08, 0.05, 0.14]} />
                  <primitive object={mats.amberAccent} attach="material" />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* ============================================================ */}
      {/* ZONE 3 — PROFESSIONAL JOURNEY (East Wing Architectural Wall) */}
      {/* ============================================================ */}
      <group
        position={[6.7, 0.22, 2.4]}
        rotation={[0, -Math.PI / 2, 0]}
        onClick={(e) => handleSelect('journey', e)}
      >
        {/* Architectural Backing Panel */}
        <mesh position={[0, 1.75, -0.12]}>
          <boxGeometry args={[4.0, 2.4, 0.18]} />
          <primitive object={mats.darkStone} attach="material" />
        </mesh>
        {/* Integrated Career Timeline Display */}
        <mesh position={[0, 1.82, 0.0]}>
          <planeGeometry args={[3.6, 1.8]} />
          <meshBasicMaterial map={textures.journeyTex} />
        </mesh>
        {/* Illuminated Milestone Pylon Nodes */}
        {[-1.2, 0, 1.2].map((nx, idx) => (
          <mesh
            key={`journey-node-${idx}`}
            ref={(el) => {
              timelineNodeRefs.current[idx] = el;
            }}
            position={[nx, 0.65, 0.08]}
            geometry={_sphereSmGeo}
            material={idx === 1 ? mats.amberAccent : mats.cyanAccent}
          />
        ))}
      </group>

      {/* ============================================================ */}
      {/* ZONE 4 — TECHNOLOGY LAB (South-East Alcove)                  */}
      {/* ============================================================ */}
      <group
        position={[5.0, 0.22, 5.7]}
        rotation={[0, -Math.PI * 0.72, 0]}
        onClick={(e) => handleSelect('tech_lab', e)}
      >
        <mesh position={[0, 0.45, 0]} scale={[1.35, 1, 1.35]} geometry={_plinthBaseGeo} material={mats.darkStone} />
        <mesh position={[0, 0.92, 0]} scale={[1.35, 1, 1.35]} geometry={_plinthCapGeo} material={mats.brushedMetal} />
        <mesh
          position={[0, 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.35, 1.35, 1]}
          geometry={_plinthRingGeo}
          material={hqHighlightedPanel === 'tech_lab' ? mats.warmAccent : mats.cyanAccent}
        />

        {/* Lab Console Plaque */}
        <mesh position={[0, 1.0, 0.72]} rotation={[-0.45, 0, 0]} geometry={_plaqueGeo}>
          <meshBasicMaterial map={textures.techTex} />
        </mesh>

        {/* 4 Category Nodes + Central Tech Core */}
        <mesh ref={techCoreRef} position={[0, 1.4, 0]} geometry={_nodeGeo} material={mats.cyanAccent} />
        {[0, 1, 2, 3].map((idx) => {
          const a = (idx * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh
              key={`lab-node-${idx}`}
              position={[Math.cos(a) * 0.44, 1.24, Math.sin(a) * 0.44]}
              geometry={_sphereSmGeo}
              material={idx % 2 === 0 ? mats.warmAccent : mats.cyanAccent}
            />
          );
        })}
      </group>
    </group>
  );
};

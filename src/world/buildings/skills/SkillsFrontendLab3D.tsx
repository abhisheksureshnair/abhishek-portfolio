'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { worldStore } from '../../stores/worldStore';

export type FrontendTreeNodeId =
  | 'App'
  | 'Header'
  | 'Navigation'
  | 'Dashboard'
  | 'StatsCard'
  | 'ActivityChart'
  | 'Footer';

interface TreeNodeSpec {
  id: FrontendTreeNodeId;
  pos: [number, number, number];
  parent?: FrontendTreeNodeId;
  children: FrontendTreeNodeId[];
}

const TREE_NODES: TreeNodeSpec[] = [
  { id: 'App', pos: [0, 0.56, 0], children: ['Header', 'Navigation', 'Dashboard', 'Footer'] },
  { id: 'Header', pos: [-0.46, 0.24, 0.04], parent: 'App', children: [] },
  { id: 'Navigation', pos: [-0.16, 0.24, -0.06], parent: 'App', children: [] },
  { id: 'Dashboard', pos: [0.16, 0.24, 0.04], parent: 'App', children: ['StatsCard', 'ActivityChart'] },
  { id: 'Footer', pos: [0.46, 0.24, -0.04], parent: 'App', children: [] },
  { id: 'StatsCard', pos: [0.02, -0.08, 0.14], parent: 'Dashboard', children: [] },
  { id: 'ActivityChart', pos: [0.32, -0.08, 0.14], parent: 'Dashboard', children: [] },
];

const TECH_TOTEMS: { id: string; label: string; color: string; x: number }[] = [
  { id: 'react', label: 'REACT', color: '#38bdf8', x: -0.42 },
  { id: 'js', label: 'JS ES6+', color: '#facc15', x: -0.14 },
  { id: 'html', label: 'HTML5', color: '#fb923c', x: 0.14 },
  { id: 'css', label: 'CSS3', color: '#60a5fa', x: 0.42 },
];

const _nodeBoxGeo = new THREE.BoxGeometry(0.21, 0.11, 0.03);
const _rootBoxGeo = new THREE.BoxGeometry(0.28, 0.13, 0.036);
const _stageOrbGeo = new THREE.SphereGeometry(0.038, 10, 10);
const _pulseGeo = new THREE.SphereGeometry(0.046, 12, 12);
const _totemGeo = new THREE.BoxGeometry(0.18, 0.09, 0.035);

function makeBadgeTexture(text: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.font = 'bold 34px ui-monospace, monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * PHASE 3.7.2 — 3D Interactive Frontend Engineering Lab Installation
 * Mounted on the Frontend Zone pedestal:
 * - 3D React Component Tree with lightweight LineSegments hierarchy links
 * - 5-stage JavaScript Event Flow conduit with animated signal pulse
 * - 4 Technology Totems (React, JS, HTML5, CSS3)
 */
export const SkillsFrontendLab3D: React.FC = () => {
  const [selectedNode, setSelectedNode] = useState<FrontendTreeNodeId>('Dashboard');
  const treeGroupRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const elapsedRef = useRef<number>(0);

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  useEffect(() => {
    const onNodeSync = (e: Event) => {
      const detail = (e as CustomEvent<{ nodeId?: FrontendTreeNodeId }>).detail;
      if (detail?.nodeId) setSelectedNode(detail.nodeId);
    };
    window.addEventListener('frontend-lab-node-select', onNodeSync);
    return () => window.removeEventListener('frontend-lab-node-select', onNodeSync);
  }, []);

  const mats = useMemo(
    () => ({
      nodeDefault: new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.35,
        metalness: 0.55,
      }),
      nodeSelected: new THREE.MeshStandardMaterial({
        color: '#0284c7',
        emissive: '#38bdf8',
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.4,
      }),
      nodeRelated: new THREE.MeshStandardMaterial({
        color: '#0f766e',
        emissive: '#10b981',
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.45,
      }),
      lineBase: new THREE.LineBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.5,
      }),
      conduitRail: new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.4,
        metalness: 0.8,
      }),
      stageOrb: new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.5,
        roughness: 0.25,
      }),
      pulseOrb: new THREE.MeshBasicMaterial({
        color: '#facc15',
      }),
    }),
    []
  );

  const totemTextures = useMemo(() => {
    return TECH_TOTEMS.map((t) => makeBadgeTexture(t.label, t.color));
  }, []);

  // Lightweight single LineSegments geometry for all parent-child connections
  const treeLinesGeo = useMemo(() => {
    const pts: number[] = [];
    const byId = new Map(TREE_NODES.map((n) => [n.id, n]));
    TREE_NODES.forEach((n) => {
      if (!n.parent) return;
      const p = byId.get(n.parent);
      if (!p) return;
      pts.push(p.pos[0], p.pos[1], p.pos[2], n.pos[0], n.pos[1], n.pos[2]);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      treeLinesGeo.dispose();
      totemTextures.forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [treeLinesGeo, totemTextures, mats]);

  useFrame((_, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const { activeInteriorBuilding, hqInteriorPhase } = worldStore.getState();
    if (activeInteriorBuilding !== 'skills' || hqInteriorPhase === 'outside') return;
    if (prefersReducedMotion) return;

    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;

    if (treeGroupRef.current) {
      treeGroupRef.current.position.y = 1.38 + Math.sin(elapsedRef.current * 1.3) * 0.02;
    }
    if (pulseRef.current) {
      const t = (elapsedRef.current * 0.55) % 1;
      pulseRef.current.position.x = THREE.MathUtils.lerp(-0.48, 0.48, t);
    }
  });

  const activeSpec = TREE_NODES.find((n) => n.id === selectedNode);
  const relatedIds = new Set<FrontendTreeNodeId>();
  if (activeSpec) {
    if (activeSpec.parent) relatedIds.add(activeSpec.parent);
    activeSpec.children.forEach((c) => relatedIds.add(c));
  }

  return (
    <group name="skills_frontend_lab_3d">
      {/* 1. 3D React Component Hierarchy Sculpture */}
      <group ref={treeGroupRef} position={[0, 1.38, -0.08]}>
        <lineSegments geometry={treeLinesGeo} material={mats.lineBase} />
        {TREE_NODES.map((node) => {
          const isSelected = node.id === selectedNode;
          const isRelated = relatedIds.has(node.id);
          const mat = isSelected
            ? mats.nodeSelected
            : isRelated
            ? mats.nodeRelated
            : mats.nodeDefault;
          return (
            <mesh
              key={node.id}
              position={node.pos}
              geometry={node.id === 'App' ? _rootBoxGeo : _nodeBoxGeo}
              material={mat}
            />
          );
        })}
      </group>

      {/* 2. 5-Stage JavaScript Event Flow Conduit */}
      <group position={[0, 0.99, 0.24]}>
        <mesh material={mats.conduitRail}>
          <boxGeometry args={[1.02, 0.02, 0.02]} />
        </mesh>
        {[-0.48, -0.24, 0, 0.24, 0.48].map((sx, idx) => (
          <mesh key={`stage-${idx}`} position={[sx, 0, 0]} geometry={_stageOrbGeo} material={mats.stageOrb} />
        ))}
        <mesh ref={pulseRef} position={[-0.48, 0.035, 0]} geometry={_pulseGeo} material={mats.pulseOrb} />
      </group>

      {/* 3. Four Technology Totems (React, JS, HTML5, CSS3) */}
      <group position={[0, 0.94, 0.46]} rotation={[-0.25, 0, 0]}>
        {TECH_TOTEMS.map((tech, idx) => (
          <group key={tech.id} position={[tech.x, 0, 0]}>
            <mesh geometry={_totemGeo} material={mats.nodeDefault} />
            <mesh position={[0, 0, 0.02]}>
              <planeGeometry args={[0.16, 0.08]} />
              <meshBasicMaterial map={totemTextures[idx]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

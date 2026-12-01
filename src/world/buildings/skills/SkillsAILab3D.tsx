'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { worldStore } from '../../stores/worldStore';

const _nodeGeo = new THREE.SphereGeometry(0.042, 12, 12);
const _ragNodeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.08);
const _pulseGeo = new THREE.SphereGeometry(0.036, 10, 10);
const _glassFinGeo = new THREE.BoxGeometry(0.03, 0.72, 0.44);

const INPUT_POS: [number, number, number][] = [
  [-0.36, 0.24, -0.08],
  [-0.36, 0.0, 0.08],
  [-0.36, -0.24, -0.04],
];

const HIDDEN_POS: [number, number, number][] = [
  [0.0, 0.30, 0.06],
  [0.0, 0.10, -0.08],
  [0.0, -0.10, 0.08],
  [0.0, -0.30, -0.06],
];

const OUTPUT_POS: [number, number, number][] = [
  [0.36, 0.12, 0.0],
  [0.36, -0.12, 0.0],
];

/**
 * PHASE 3.7.5 — 3D Python & AI Research Lab Sculpture
 * - Suspended Neural Network (Input -> Hidden -> Output) with lightweight LineSegments
 * - Frosted glass research fin & brushed-aluminum workstation accents
 * - Signal propagation activates primarily on visitor interaction
 */
export const SkillsAILab3D: React.FC = () => {
  const pulseRef = useRef<THREE.Mesh>(null);
  const signalTimerRef = useRef<number>(0);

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
        roughness: 0.3,
        metalness: 0.85,
      }),
      frostedGlass: new THREE.MeshStandardMaterial({
        color: '#c4b5fd',
        roughness: 0.18,
        metalness: 0.1,
        transparent: true,
        opacity: 0.2,
      }),
      inputNode: new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#0891b2',
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
      hiddenNode: new THREE.MeshStandardMaterial({
        color: '#a78bfa',
        emissive: '#7c3aed',
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
      outputNode: new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.55,
        roughness: 0.25,
      }),
      lineMat: new THREE.LineBasicMaterial({
        color: '#a78bfa',
        transparent: true,
        opacity: 0.42,
      }),
      pulseMat: new THREE.MeshBasicMaterial({
        color: '#22d3ee',
      }),
    }),
    []
  );

  const connectionsGeo = useMemo(() => {
    const pts: number[] = [];
    INPUT_POS.forEach((inp) => {
      HIDDEN_POS.forEach((hid) => {
        pts.push(inp[0], inp[1], inp[2], hid[0], hid[1], hid[2]);
      });
    });
    HIDDEN_POS.forEach((hid) => {
      OUTPUT_POS.forEach((out) => {
        pts.push(hid[0], hid[1], hid[2], out[0], out[1], out[2]);
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, []);

  useEffect(() => {
    const onSignal = () => {
      signalTimerRef.current = 1.2;
    };
    window.addEventListener('ai-lab-signal', onSignal);
    return () => {
      window.removeEventListener('ai-lab-signal', onSignal);
      connectionsGeo.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [connectionsGeo, mats]);

  useFrame((_, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const { activeInteriorBuilding, hqInteriorPhase } = worldStore.getState();
    if (activeInteriorBuilding !== 'skills' || hqInteriorPhase === 'outside') return;

    if (!pulseRef.current) return;
    if (prefersReducedMotion || signalTimerRef.current <= 0) {
      pulseRef.current.visible = false;
      return;
    }

    const dt = Math.min(delta, 0.05);
    signalTimerRef.current = Math.max(0, signalTimerRef.current - dt);
    const t = 1 - signalTimerRef.current / 1.2;
    pulseRef.current.visible = true;
    pulseRef.current.position.x = THREE.MathUtils.lerp(-0.36, 0.36, t);
    pulseRef.current.position.y = Math.sin(t * Math.PI) * 0.12;
  });

  return (
    <group name="skills_ai_lab_3d">
      {/* Frosted Glass Research Partition Fin */}
      <mesh position={[-0.58, 1.24, -0.18]} geometry={_glassFinGeo} material={mats.frostedGlass} />

      {/* Suspended Neural Network Sculpture */}
      <group position={[0.04, 1.38, -0.02]}>
        <lineSegments geometry={connectionsGeo} material={mats.lineMat} />
        {INPUT_POS.map((p, i) => (
          <mesh key={`in-${i}`} position={p} geometry={_nodeGeo} material={mats.inputNode} />
        ))}
        {HIDDEN_POS.map((p, i) => (
          <mesh key={`hid-${i}`} position={p} geometry={_nodeGeo} material={mats.hiddenNode} />
        ))}
        {OUTPUT_POS.map((p, i) => (
          <mesh key={`out-${i}`} position={p} geometry={_nodeGeo} material={mats.outputNode} />
        ))}
        <mesh ref={pulseRef} position={[-0.36, 0, 0]} geometry={_pulseGeo} material={mats.pulseMat} visible={false} />
      </group>

      {/* RAG Processing Station Rail */}
      <group position={[0, 0.94, 0.34]}>
        {[-0.4, -0.2, 0, 0.2, 0.4].map((rx, idx) => (
          <mesh
            key={`rag-st-${idx}`}
            position={[rx, 0, 0]}
            geometry={_ragNodeGeo}
            material={idx % 2 === 0 ? mats.hiddenNode : mats.inputNode}
          />
        ))}
      </group>
    </group>
  );
};

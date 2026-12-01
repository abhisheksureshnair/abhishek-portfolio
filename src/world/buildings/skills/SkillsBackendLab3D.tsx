'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { worldStore } from '../../stores/worldStore';

const _rackGeo = new THREE.BoxGeometry(0.24, 0.56, 0.22);
const _nodeGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
const _dbGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.22, 16);
const _railGeo = new THREE.BoxGeometry(0.96, 0.02, 0.02);
const _packetGeo = new THREE.SphereGeometry(0.04, 10, 10);
const _ledGeo = new THREE.SphereGeometry(0.018, 8, 8);

/**
 * PHASE 3.7.4 — 3D Backend & Real-Time Systems Infrastructure Sculpture
 * - Brushed-steel server rack & dark graphite infrastructure enclosure
 * - 4-node architecture: CLIENT -> API GATEWAY -> NODE.JS SERVER -> DATABASE
 * - Request/response packet animates cleanly when an API or WS interaction is triggered
 * - Minimal idle animation to preserve city FPS
 */
export const SkillsBackendLab3D: React.FC = () => {
  const packetRef = useRef<THREE.Mesh>(null);
  const pulseTimerRef = useRef<number>(0);

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const mats = useMemo(
    () => ({
      steelFrame: new THREE.MeshStandardMaterial({
        color: '#64748b',
        roughness: 0.34,
        metalness: 0.85,
      }),
      graphiteRack: new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.55,
        metalness: 0.35,
      }),
      blueNode: new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.35,
        roughness: 0.28,
      }),
      amberNode: new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#b45309',
        emissiveIntensity: 0.35,
        roughness: 0.28,
      }),
      packetMat: new THREE.MeshBasicMaterial({
        color: '#38bdf8',
      }),
      ledBlue: new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
      ledAmber: new THREE.MeshBasicMaterial({ color: '#f59e0b' }),
    }),
    []
  );

  useEffect(() => {
    const onTrigger = () => {
      pulseTimerRef.current = 1.4;
    };
    window.addEventListener('backend-lab-lifecycle', onTrigger);
    return () => {
      window.removeEventListener('backend-lab-lifecycle', onTrigger);
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  useFrame((_, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const { activeInteriorBuilding, hqInteriorPhase } = worldStore.getState();
    if (activeInteriorBuilding !== 'skills' || hqInteriorPhase === 'outside') return;

    if (!packetRef.current) return;
    if (prefersReducedMotion || pulseTimerRef.current <= 0) {
      packetRef.current.visible = false;
      return;
    }

    const dt = Math.min(delta, 0.05);
    pulseTimerRef.current = Math.max(0, pulseTimerRef.current - dt);
    const progress = 1 - pulseTimerRef.current / 1.4; // 0 -> 1
    // Round-trip: Client(-0.45) -> DB(+0.45) -> Client(-0.45)
    const pingPong = progress <= 0.5 ? progress * 2 : (1 - progress) * 2;
    packetRef.current.visible = true;
    packetRef.current.position.x = THREE.MathUtils.lerp(-0.45, 0.45, pingPong);
    mats.packetMat.color.set(progress <= 0.5 ? '#38bdf8' : '#f59e0b');
  });

  return (
    <group name="skills_backend_lab_3d">
      {/* Brushed-Steel & Graphite Server Rack Enclosure */}
      <group position={[0, 1.18, -0.22]}>
        <mesh geometry={_rackGeo} material={mats.graphiteRack} />
        {[-0.08, 0, 0.08].map((ly, idx) => (
          <mesh
            key={`rack-led-${idx}`}
            position={[-0.06, ly, 0.115]}
            geometry={_ledGeo}
            material={idx === 1 ? mats.amberNode : mats.ledBlue}
          />
        ))}
      </group>

      {/* Central Topology: CLIENT -> API GATEWAY -> NODE SERVER -> DATABASE */}
      <group position={[0, 1.12, 0.12]}>
        <mesh geometry={_railGeo} material={mats.steelFrame} />
        <mesh position={[-0.45, 0.04, 0]} geometry={_nodeGeo} material={mats.blueNode} />
        <mesh position={[-0.15, 0.04, 0]} geometry={_nodeGeo} material={mats.steelFrame} />
        <mesh position={[0.15, 0.04, 0]} geometry={_nodeGeo} material={mats.blueNode} />
        <mesh position={[0.45, 0.05, 0]} geometry={_dbGeo} material={mats.amberNode} />

        <mesh
          ref={packetRef}
          position={[-0.45, 0.14, 0]}
          geometry={_packetGeo}
          material={mats.packetMat}
          visible={false}
        />
      </group>

      {/* 3 Virtual WebSocket Client Status Indicators */}
      <group position={[0, 0.94, 0.36]}>
        {[-0.28, 0, 0.28].map((cx, idx) => (
          <mesh
            key={`ws-ind-${idx}`}
            position={[cx, 0, 0]}
            geometry={_ledGeo}
            material={idx === 2 ? mats.ledAmber : mats.ledBlue}
          />
        ))}
      </group>
    </group>
  );
};

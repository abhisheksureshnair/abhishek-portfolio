'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { worldStore } from '../../stores/worldStore';

const _pedestalBaseGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.22, 32);
const _pedestalMidGeo = new THREE.CylinderGeometry(0.86, 1.02, 0.56, 32);
const _pedestalRingGeo = new THREE.RingGeometry(1.18, 1.26, 48);
const _coreInnerGeo = new THREE.OctahedronGeometry(0.38, 0);
const _coreCageGeo = new THREE.IcosahedronGeometry(0.56, 0);
const _ring1Geo = new THREE.TorusGeometry(0.88, 0.022, 12, 48);
const _ring2Geo = new THREE.TorusGeometry(1.12, 0.018, 12, 56);
const _ring3Geo = new THREE.TorusGeometry(1.36, 0.015, 12, 64);
const _nodeGeo = new THREE.SphereGeometry(0.085, 14, 14);
const _strutGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.05, 8);

/**
 * PHASE 3.7.1 — Central Technology Core
 * Suspended geometric installation in the middle of the Skills Tower atrium:
 * - Stepped dark graphite & brushed-metal architectural pedestal
 * - Suspended octahedral core with wireframe cage
 * - Three concentric gyroscopic rings
 * - Four connected technology nodes symbolizing Frontend, Mobile, Backend & AI
 * - Smooth illumination ramp on entry; pauses automatically when inactive
 */
export const SkillsTechnologyCore: React.FC = () => {
  const coreRef = useRef<THREE.Mesh>(null);
  const cageRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);
  const nodesGroupRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const activationRef = useRef<number>(0);

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const mats = useMemo(
    () => ({
      graphite: new THREE.MeshStandardMaterial({
        color: '#111827',
        roughness: 0.45,
        metalness: 0.4,
      }),
      brushedMetal: new THREE.MeshStandardMaterial({
        color: '#64748b',
        roughness: 0.32,
        metalness: 0.82,
      }),
      cyanCore: new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.3,
      }),
      cyanWire: new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      }),
      ringMat: new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0891b2',
        emissiveIntensity: 0.15,
        roughness: 0.25,
        metalness: 0.85,
      }),
      nodeMat: new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#22d3ee',
        emissiveIntensity: 0.3,
        roughness: 0.25,
        metalness: 0.4,
      }),
      pedestalRing: new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.45,
      }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  useFrame((_, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const { activeInteriorBuilding, hqInteriorPhase } = worldStore.getState();
    const isActive = activeInteriorBuilding === 'skills' && hqInteriorPhase !== 'outside';
    if (!isActive) {
      activationRef.current = 0;
      return;
    }

    const dt = Math.min(delta, 0.05);
    const targetActivation = hqInteriorPhase === 'inside' ? 1 : 0.45;
    if (prefersReducedMotion) {
      activationRef.current = targetActivation;
    } else {
      activationRef.current += (targetActivation - activationRef.current) * Math.min(1, dt * 2.4);
    }

    const act = activationRef.current;
    mats.cyanCore.emissiveIntensity = 0.2 + act * 1.15;
    mats.ringMat.emissiveIntensity = 0.1 + act * 0.55;
    mats.nodeMat.emissiveIntensity = 0.2 + act * 0.9;
    mats.pedestalRing.opacity = 0.2 + act * 0.45;
    if (lightRef.current) {
      lightRef.current.intensity = 0.4 + act * 2.0;
    }

    if (prefersReducedMotion) return;

    if (coreRef.current) {
      coreRef.current.rotation.y += dt * 0.55;
      coreRef.current.rotation.x += dt * 0.22;
    }
    if (cageRef.current) {
      cageRef.current.rotation.y -= dt * 0.35;
      cageRef.current.rotation.z += dt * 0.18;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.x += dt * 0.48;
      ring1Ref.current.rotation.y += dt * 0.24;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y -= dt * 0.38;
      ring2Ref.current.rotation.z += dt * 0.28;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x -= dt * 0.22;
      ring3Ref.current.rotation.z -= dt * 0.32;
    }
    if (nodesGroupRef.current) {
      nodesGroupRef.current.rotation.y += dt * 0.28;
    }
  });

  const nodeAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];

  return (
    <group name="skills_central_technology_core" position={[0, 0.255, 0]}>
      {/* Architectural Stepped Pedestal */}
      <mesh position={[0, 0.11, 0]} geometry={_pedestalBaseGeo} material={mats.graphite} receiveShadow />
      <mesh position={[0, 0.50, 0]} geometry={_pedestalMidGeo} material={mats.brushedMetal} receiveShadow />
      <mesh
        position={[0, 0.005, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={_pedestalRingGeo}
        material={mats.pedestalRing}
      />

      {/* Suspended Core & Concentric Rings */}
      <group position={[0, 1.98, 0]}>
        <mesh ref={coreRef} geometry={_coreInnerGeo} material={mats.cyanCore} />
        <mesh ref={cageRef} geometry={_coreCageGeo} material={mats.cyanWire} />
        <mesh ref={ring1Ref} geometry={_ring1Geo} material={mats.ringMat} rotation={[0.5, 0.2, 0]} />
        <mesh ref={ring2Ref} geometry={_ring2Geo} material={mats.ringMat} rotation={[-0.6, 0.4, 0.3]} />
        <mesh ref={ring3Ref} geometry={_ring3Geo} material={mats.ringMat} rotation={[0.3, -0.5, 0.8]} />

        {/* 4 Connected Technology Nodes */}
        <group ref={nodesGroupRef}>
          {nodeAngles.map((ang, idx) => {
            const r = 1.05;
            const nx = Math.cos(ang) * r;
            const nz = Math.sin(ang) * r;
            return (
              <group key={`tech-node-${idx}`}>
                <mesh position={[nx, 0, nz]} geometry={_nodeGeo} material={mats.nodeMat} />
                <mesh
                  position={[nx * 0.5, 0, nz * 0.5]}
                  rotation={[0, -ang, Math.PI / 2]}
                  geometry={_strutGeo}
                  material={mats.brushedMetal}
                />
              </group>
            );
          })}
        </group>

        <pointLight ref={lightRef} color="#22d3ee" intensity={2.0} distance={10.0} position={[0, 0, 0]} />
      </group>
    </group>
  );
};

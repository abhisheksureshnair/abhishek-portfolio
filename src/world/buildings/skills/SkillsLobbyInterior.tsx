'use client';

import React, { Suspense, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getSharedSkillsMaterials } from './SkillsMaterials';
import { useWorldStore } from '../../stores/worldStore';
import { SkillsTechnologyCore } from './SkillsTechnologyCore';

const LazySkillsExhibitionZones = React.lazy(() =>
  import('./SkillsExhibitionZones').then((m) => ({ default: m.SkillsExhibitionZones }))
);

interface SkillsLobbyInteriorProps {
  onSelectFloor?: (floorNumber: number) => void;
  onInteract?: () => void;
}

/**
 * PHASE 3.7.1 — Skill & Technology Tower Futuristic Exhibition Atrium
 * - Dark graphite architectural walls & brushed-metal detailing
 * - Polished slate floor with restrained cyan guidance pathways
 * - Sculptural recessed ceiling ring installation
 * - Glass architectural partition fins framing the 4 exhibition zones
 * - Central animated Technology Core + 4 lazy-loaded Exhibition Zones
 */
export const SkillsLobbyInterior: React.FC<SkillsLobbyInteriorProps> = () => {
  const materials = getSharedSkillsMaterials();
  const activeBuilding = useWorldStore((s) => s.activeInteriorBuilding);
  const hqInteriorPhase = useWorldStore((s) => s.hqInteriorPhase);

  const interiorMats = useMemo(
    () => ({
      polishedFloor: new THREE.MeshStandardMaterial({
        color: '#090e1a',
        roughness: 0.22,
        metalness: 0.45,
      }),
      graphiteWall: new THREE.MeshStandardMaterial({
        color: '#111827',
        roughness: 0.58,
        metalness: 0.28,
      }),
      brushedMetal: new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.32,
        metalness: 0.82,
      }),
      cyanAccent: new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.48,
      }),
      exitAccent: new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.55,
      }),
      glassPartition: new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        roughness: 0.12,
        metalness: 0.1,
        transparent: true,
        opacity: 0.18,
      }),
      ceilingDark: new THREE.MeshStandardMaterial({
        color: '#060a12',
        roughness: 0.55,
        metalness: 0.25,
      }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(interiorMats).forEach((m) => m.dispose());
    };
  }, [interiorMats]);

  // Diagonal pathway angles from Central Core [0,0] toward the 4 Exhibition Zones
  const zonePathways: [number, number, number, number][] = [
    [-2.1, -2.2, 4.4, Math.atan2(-4.4, -4.2)], // Frontend
    [-2.1, 2.2, 4.4, Math.atan2(4.4, -4.2)],   // Mobile
    [1.6, -2.3, 4.0, Math.atan2(-4.6, 3.2)],   // Backend
    [1.6, 2.3, 4.0, Math.atan2(4.6, 3.2)],     // Python & AI
  ];

  // Architectural glass partition fins framing zone bays without obstructing walkways
  const partitionFins: [number, number, number][] = [
    [0, -6.2, 0],
    [0, 6.2, 0],
    [-6.2, 0, Math.PI / 2],
  ];

  return (
    <group name="skills_lobby_interior" position={[0, 0, 0]}>
      {/* 1. Polished Dark Slate Exhibition Floor (Top at Y = 0.255m) */}
      <mesh position={[0, 0.245, 0]} receiveShadow>
        <boxGeometry args={[17.2, 0.02, 17.2]} />
        <primitive object={interiorMats.polishedFloor} attach="material" />
      </mesh>

      {/* 2. Restrained Cyan Illuminated Floor Pathways */}
      <mesh position={[0, 0.257, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.65, 1.75, 48]} />
        <primitive object={interiorMats.cyanAccent} attach="material" />
      </mesh>
      {/* East Entrance-to-Core Axis */}
      <mesh position={[4.5, 0.257, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.6, 0.055]} />
        <primitive object={interiorMats.cyanAccent} attach="material" />
      </mesh>
      {/* Radial Zone Guidance Strips */}
      {zonePathways.map(([px, pz, len, rotY], idx) => (
        <mesh
          key={`zone-path-${idx}`}
          position={[px, 0.257, pz]}
          rotation={[-Math.PI / 2, 0, -rotY]}
        >
          <planeGeometry args={[len, 0.04]} />
          <primitive object={interiorMats.cyanAccent} attach="material" />
        </mesh>
      ))}
      {/* East Exit Threshold Ring */}
      <mesh position={[7.4, 0.258, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.55, 24]} />
        <primitive object={interiorMats.exitAccent} attach="material" />
      </mesh>

      {/* 3. Dark Graphite West Wall & Technology Directory Display */}
      <mesh position={[-8.48, 2.2, 0]} receiveShadow>
        <boxGeometry args={[0.14, 3.9, 16.4]} />
        <primitive object={interiorMats.graphiteWall} attach="material" />
      </mesh>
      <group position={[-8.3, 2.35, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0, -0.08]} receiveShadow>
          <boxGeometry args={[12.4, 3.4, 0.14]} />
          <primitive object={interiorMats.brushedMetal} attach="material" />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[12.0, 3.1]} />
          <primitive object={materials.directoryScreen} attach="material" />
        </mesh>
      </group>

      {/* 4. Glass Architectural Partition Fins with Brushed-Metal Frames */}
      {partitionFins.map(([fx, fz, rotY], idx) => (
        <group key={`partition-${idx}`} position={[fx, 1.85, fz]} rotation={[0, rotY, 0]}>
          <mesh>
            <boxGeometry args={[0.06, 3.1, 2.2]} />
            <primitive object={interiorMats.glassPartition} attach="material" />
          </mesh>
          <mesh position={[0, 1.56, 0]}>
            <boxGeometry args={[0.1, 0.06, 2.26]} />
            <primitive object={interiorMats.brushedMetal} attach="material" />
          </mesh>
          <mesh position={[0, -1.56, 0]}>
            <boxGeometry args={[0.1, 0.06, 2.26]} />
            <primitive object={interiorMats.brushedMetal} attach="material" />
          </mesh>
        </group>
      ))}

      {/* 5. Sculptural Recessed Ceiling & Concentric Halo Ring */}
      <mesh position={[0, 4.18, 0]}>
        <boxGeometry args={[16.8, 0.12, 16.8]} />
        <primitive object={interiorMats.ceilingDark} attach="material" />
      </mesh>
      <mesh position={[0, 4.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.2, 0.08, 12, 48]} />
        <primitive object={interiorMats.brushedMetal} attach="material" />
      </mesh>
      <mesh position={[0, 4.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.05, 3.14, 48]} />
        <primitive object={interiorMats.cyanAccent} attach="material" />
      </mesh>

      {/* Perimeter Brushed-Metal & Bronze Columns */}
      {[-7.8, 7.8].map((cx) =>
        [-7.8, 7.8].map((cz) => (
          <mesh key={`column-${cx}-${cz}`} position={[cx, 2.2, cz]} receiveShadow>
            <cylinderGeometry args={[0.26, 0.26, 4.0, 14]} />
            <primitive object={materials.warmBronze} attach="material" />
          </mesh>
        ))
      )}

      {/* 6. Central Technology Core Installation */}
      <SkillsTechnologyCore />

      {/* 7. Lazy-Loaded 4 Interactive Technology Exhibition Zones */}
      {activeBuilding === 'skills' && hqInteriorPhase !== 'outside' && (
        <Suspense fallback={null}>
          <LazySkillsExhibitionZones />
        </Suspense>
      )}

      {/* 8. Balanced Neutral & Restrained Cyan Lighting (Zero shadow-casting lights) */}
      <pointLight color="#e2e8f0" intensity={1.6} distance={20.0} position={[3.2, 3.6, 0]} />
      <pointLight color="#38bdf8" intensity={1.4} distance={18.0} position={[-2.5, 3.6, 0]} />
    </group>
  );
};

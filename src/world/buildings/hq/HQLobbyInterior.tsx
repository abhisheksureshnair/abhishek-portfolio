import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getSharedHQMaterials } from './HQMaterials';
import { useWorldStore, worldStore } from '../../stores/worldStore';

const LazyHQSpatialPanels = React.lazy(() =>
  import('./HQMuseumExhibits').then((m) => ({ default: m.HQMuseumExhibits }))
);

interface HQLobbyInteriorProps {
  position?: [number, number, number];
}

/**
 * Phase 3.3 — Futuristic Developer HQ Technology Showroom Interior
 * Layered dark-graphite architectural surfaces, recessed indirect lighting,
 * radial cyan floor pathways, animated central presentation dais, and 5 distinct exhibits.
 */
export const HQLobbyInterior: React.FC<HQLobbyInteriorProps> = ({
  position = [0, 0, 0],
}) => {
  const materials = useMemo(() => getSharedHQMaterials(), []);
  const hqInteriorPhase = useWorldStore((s) => s.hqInteriorPhase);
  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const outerRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const midRingRef = useRef<THREE.Mesh>(null);
  const midRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const innerRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const floorGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const globeRef = useRef<THREE.Mesh>(null);
  const cyanLightRef = useRef<THREE.PointLight>(null);
  const blueLightRef = useRef<THREE.PointLight>(null);
  const activationRef = useRef<number>(0.25);
  const pulseTimeRef = useRef<number>(0);

  const interiorAccents = useMemo(() => {
    return {
      polishedFloor: new THREE.MeshStandardMaterial({
        color: '#070c18',
        roughness: 0.15,
        metalness: 0.5,
      }),
      navyWall: new THREE.MeshStandardMaterial({
        color: '#0b1222',
        roughness: 0.44,
        metalness: 0.35,
      }),
      graphitePanel: new THREE.MeshStandardMaterial({
        color: '#111a2e',
        roughness: 0.36,
        metalness: 0.52,
      }),
      ceilingCoffer: new THREE.MeshStandardMaterial({
        color: '#060b16',
        roughness: 0.5,
        metalness: 0.25,
      }),
      cyanStrip: new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.65,
      }),
      pathwayStrip: new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.35,
      }),
      softWhiteStrip: new THREE.MeshBasicMaterial({
        color: '#e2e8f0',
        transparent: true,
        opacity: 0.42,
      }),
      platformTop: new THREE.MeshStandardMaterial({
        color: '#091122',
        roughness: 0.2,
        metalness: 0.72,
      }),
      platformRim: new THREE.MeshStandardMaterial({
        color: '#162238',
        roughness: 0.3,
        metalness: 0.84,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(interiorAccents).forEach((mat) => mat.dispose());
    };
  }, [interiorAccents]);

  // Animate platform concentric rings and arrival lighting (paused when outside)
  useFrame((_, delta) => {
    const phase = worldStore.getState().hqInteriorPhase;
    const isActive = phase === 'entering' || phase === 'inside';
    const targetAct = isActive ? 1.0 : 0.25;

    if (!isActive && Math.abs(activationRef.current - targetAct) < 0.005) {
      return;
    }

    const dt = Math.min(delta, 0.05);
    activationRef.current += (targetAct - activationRef.current) * Math.min(1, dt * 3.2);
    const act = activationRef.current;

    if (isActive && !prefersReducedMotion) {
      pulseTimeRef.current += dt;
    }
    const pulse = prefersReducedMotion
      ? 0.5
      : 0.5 + 0.5 * Math.sin(pulseTimeRef.current * 2.0);

    if (outerRingMatRef.current) {
      outerRingMatRef.current.opacity = (0.32 + 0.48 * act) * (0.84 + 0.16 * pulse);
    }
    if (midRingRef.current && isActive && !prefersReducedMotion) {
      midRingRef.current.rotation.z += dt * 0.24;
    }
    if (globeRef.current && isActive && !prefersReducedMotion) {
      globeRef.current.rotation.y += dt * 0.35;
    }
    if (midRingMatRef.current) {
      midRingMatRef.current.opacity = (0.22 + 0.46 * act) * (0.8 + 0.2 * (1 - pulse));
    }
    if (innerRingMatRef.current) {
      innerRingMatRef.current.opacity = 0.2 + 0.52 * act;
    }
    if (floorGlowMatRef.current) {
      floorGlowMatRef.current.opacity = 0.04 + 0.11 * act * (0.85 + 0.15 * pulse);
    }
    if (cyanLightRef.current) {
      cyanLightRef.current.intensity = 1.6 + 2.8 * act;
    }
    if (blueLightRef.current) {
      blueLightRef.current.intensity = 0.9 + 1.6 * act;
    }
  });

  return (
    <group position={position}>
      {/* 1. Polished Dark Obsidian-Graphite Showroom Floor (Top at Y = 0.22m) */}
      <mesh position={[0, 0.21, 3.5]} receiveShadow>
        <boxGeometry args={[16.6, 0.02, 10.0]} />
        <primitive object={interiorAccents.polishedFloor} attach="material" />
      </mesh>

      {/* Subtle Radial Architectural Floor Pathways (Dais -> 4 Zones & Doorways) */}
      <mesh position={[-2.5, 0.222, 6.7]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.06, 2.6]} />
        <primitive object={interiorAccents.pathwayStrip} attach="material" />
      </mesh>
      <mesh position={[2.5, 0.222, 6.7]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.06, 2.6]} />
        <primitive object={interiorAccents.pathwayStrip} attach="material" />
      </mesh>
      <mesh position={[0, 0.222, 1.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.05, 1.2]} />
        <primitive object={interiorAccents.softWhiteStrip} attach="material" />
      </mesh>
      <mesh position={[-3.3, 0.222, 3.8]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.05, 2.2]} />
        <primitive object={interiorAccents.pathwayStrip} attach="material" />
      </mesh>
      <mesh position={[3.3, 0.222, 2.8]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.05, 2.2]} />
        <primitive object={interiorAccents.softWhiteStrip} attach="material" />
      </mesh>

      {/* 1B. Central Circular Presentation Platform (Center [0, 3.8], Top at Y = 0.28m) */}
      <group name="hq_central_platform" position={[0, 0.22, 3.8]}>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.38, 3.45, 48]} />
          <meshBasicMaterial
            ref={floorGlowMatRef}
            color="#0ea5e9"
            transparent
            opacity={0.08}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <cylinderGeometry args={[2.35, 2.45, 0.04, 48]} />
          <primitive object={interiorAccents.platformRim} attach="material" />
        </mesh>
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <cylinderGeometry args={[2.18, 2.22, 0.06, 48]} />
          <primitive object={interiorAccents.platformTop} attach="material" />
        </mesh>
        <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.04, 2.12, 48]} />
          <meshBasicMaterial ref={outerRingMatRef} color="#38bdf8" transparent opacity={0.65} />
        </mesh>
        <mesh ref={midRingRef} position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.38, 1.44, 16]} />
          <meshBasicMaterial ref={midRingMatRef} color="#3b82f6" transparent opacity={0.55} />
        </mesh>
        <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.68, 0.73, 40]} />
          <meshBasicMaterial ref={innerRingMatRef} color="#e2e8f0" transparent opacity={0.45} />
        </mesh>
        {/* Lightweight Holographic Wireframe Globe Accent on Central Dais */}
        {hqInteriorPhase !== 'outside' && (
          <mesh ref={globeRef} position={[0, 0.42, 0]}>
            <icosahedronGeometry args={[0.28, 2]} />
            <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.45} />
          </mesh>
        )}
      </group>

      {/* 2. Layered Dark Graphite North Feature Wall */}
      <group position={[0, 4.2, -1.4]}>
        <mesh receiveShadow>
          <boxGeometry args={[16.6, 8.0, 0.24]} />
          <primitive object={interiorAccents.navyWall} attach="material" />
        </mesh>
        {/* 3 Layered Architectural Bays */}
        {[-4.8, 0, 4.8].map((bx) => (
          <mesh key={`north-bay-${bx}`} position={[bx, 0, 0.14]} receiveShadow>
            <boxGeometry args={[4.2, 7.2, 0.06]} />
            <primitive object={interiorAccents.graphitePanel} attach="material" />
          </mesh>
        ))}
        {/* Recessed Cyan & Soft-White Horizontal Cove Strips */}
        <mesh position={[0, -0.5, 0.18]}>
          <boxGeometry args={[14.8, 0.035, 0.02]} />
          <primitive object={interiorAccents.cyanStrip} attach="material" />
        </mesh>
        <mesh position={[0, 2.4, 0.18]}>
          <boxGeometry args={[14.8, 0.025, 0.02]} />
          <primitive object={interiorAccents.softWhiteStrip} attach="material" />
        </mesh>
      </group>

      {/* 3. Architectural North Entry Plinth Border (Identity Atrium sits above at Z = -0.45) */}
      <mesh position={[0, 0.23, -0.45]}>
        <boxGeometry args={[5.8, 0.04, 0.9]} />
        <primitive object={interiorAccents.platformRim} attach="material" />
      </mesh>

      {/* 4. East Showroom Wall (Layered Dark Graphite Panels + Elevator Portal) */}
      <group position={[8.2, 4.2, 3.5]}>
        <mesh receiveShadow>
          <boxGeometry args={[0.3, 8.0, 9.6]} />
          <primitive object={interiorAccents.navyWall} attach="material" />
        </mesh>
        {[-3.0, 0, 3.0].map((bz) => (
          <mesh key={`east-bay-${bz}`} position={[-0.17, 0, bz]}>
            <boxGeometry args={[0.05, 7.2, 2.6]} />
            <primitive object={interiorAccents.graphitePanel} attach="material" />
          </mesh>
        ))}
        <mesh position={[-0.19, -2.4, 0]}>
          <boxGeometry args={[0.04, 2.8, 4.4]} />
          <primitive object={materials.structuralFraming} attach="material" />
        </mesh>
        <mesh position={[-0.21, -2.4, -1.0]}>
          <planeGeometry args={[1.6, 2.6]} />
          <primitive object={materials.stainlessSteel} attach="material" />
        </mesh>
        <mesh position={[-0.21, -2.4, 1.0]}>
          <planeGeometry args={[1.6, 2.6]} />
          <primitive object={materials.stainlessSteel} attach="material" />
        </mesh>
        <mesh position={[-0.21, 0, -4.3]}>
          <boxGeometry args={[0.02, 7.2, 0.05]} />
          <primitive object={interiorAccents.cyanStrip} attach="material" />
        </mesh>
        <mesh position={[-0.21, 0, 4.3]}>
          <boxGeometry args={[0.02, 7.2, 0.05]} />
          <primitive object={interiorAccents.cyanStrip} attach="material" />
        </mesh>
      </group>

      {/* 5. West Showroom Wall (Layered Dark Graphite Panels + Vertical Cove Lights) */}
      <group position={[-8.2, 4.2, 3.5]}>
        <mesh receiveShadow>
          <boxGeometry args={[0.3, 8.0, 9.6]} />
          <primitive object={interiorAccents.navyWall} attach="material" />
        </mesh>
        {[-3.0, 0, 3.0].map((bz) => (
          <mesh key={`west-bay-${bz}`} position={[0.17, 0, bz]}>
            <boxGeometry args={[0.05, 7.2, 2.6]} />
            <primitive object={interiorAccents.graphitePanel} attach="material" />
          </mesh>
        ))}
        <mesh position={[0.21, 0, -4.3]}>
          <boxGeometry args={[0.02, 7.2, 0.05]} />
          <primitive object={interiorAccents.cyanStrip} attach="material" />
        </mesh>
        <mesh position={[0.21, 0, 4.3]}>
          <boxGeometry args={[0.02, 7.2, 0.05]} />
          <primitive object={interiorAccents.cyanStrip} attach="material" />
        </mesh>
      </group>

      {/* 6. Perimeter Dark-Graphite Clad Pilasters */}
      <mesh position={[-7.6, 4.2, 4.5]} receiveShadow>
        <cylinderGeometry args={[0.28, 0.28, 8.0, 16]} />
        <primitive object={interiorAccents.platformRim} attach="material" />
      </mesh>
      <mesh position={[7.6, 4.2, 4.5]} receiveShadow>
        <cylinderGeometry args={[0.28, 0.28, 8.0, 16]} />
        <primitive object={interiorAccents.platformRim} attach="material" />
      </mesh>

      {/* 7. Modern Acoustic Ceiling Coffer, Baffles & Recessed Halo */}
      <mesh position={[0, 8.15, 3.5]}>
        <boxGeometry args={[16.6, 0.15, 10.0]} />
        <primitive object={interiorAccents.ceilingCoffer} attach="material" />
      </mesh>
      {[-2.2, 1.2, 4.6].map((rz) => (
        <mesh key={`baffle-${rz}`} position={[0, 7.98, rz]}>
          <boxGeometry args={[14.6, 0.12, 0.18]} />
          <primitive object={interiorAccents.graphitePanel} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, 8.06, 3.8]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.3, 2.45, 48]} />
        <primitive object={interiorAccents.cyanStrip} attach="material" />
      </mesh>
      <mesh position={[0, 8.06, 3.8]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.6, 3.68, 48]} />
        <primitive object={interiorAccents.softWhiteStrip} attach="material" />
      </mesh>
      {[-5.2, 5.2].map((lx) => (
        <mesh key={`ceil-bar-${lx}`} position={[lx, 8.06, 3.5]}>
          <boxGeometry args={[0.12, 0.02, 7.2]} />
          <primitive object={interiorAccents.softWhiteStrip} attach="material" />
        </mesh>
      ))}

      {/* 8. Lazy-Loaded Five Distinct Spatial Exhibits */}
      {hqInteriorPhase !== 'outside' && (
        <Suspense fallback={null}>
          <LazyHQSpatialPanels />
        </Suspense>
      )}

      {/* Subtle South Exit Threshold Markers */}
      <mesh position={[-2.5, 0.224, 7.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.55, 24]} />
        <primitive object={interiorAccents.cyanStrip} attach="material" />
      </mesh>
      <mesh position={[2.5, 0.224, 7.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.55, 24]} />
        <primitive object={interiorAccents.cyanStrip} attach="material" />
      </mesh>

      {/* 9. Warm-White & Restrained Cyan Architectural Illumination (Zero shadow-casting overhead) */}
      <pointLight
        ref={cyanLightRef}
        color="#e0f2fe"
        intensity={1.8}
        distance={20.0}
        position={[0, 6.4, 3.8]}
      />
      <pointLight
        ref={blueLightRef}
        color="#fef3c7"
        intensity={1.1}
        distance={16.0}
        position={[0, 4.2, 0.8]}
      />
    </group>
  );
};

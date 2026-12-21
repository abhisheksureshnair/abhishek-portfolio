'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_CHAPTERS, KINGDOM_PALETTE } from '../config/kingdomConfig';
import { useStoryGlb } from './useStoryGlb';
import { storyStore } from '../state/storyStore';

const PARTICLE_COUNT = 72;
const GARDEN_PLANTS: readonly [number, number, number][] = [
  [-15.2, 5.1, 7.6],
  [-13.4, 5.1, 8.6],
  [-11.8, 5.1, 6.9],
  [11.4, 5.0, -5.6],
  [13.1, 5.0, -4.4],
  [14.5, 5.0, -6.0],
  [-4.6, 5.0, 8.4],
  [4.1, 5.0, -8.2],
];

export const KnowledgeIsles: React.FC = () => {
  const scene = useStoryGlb('/story/models/knowledge-isles.glb', true, true);
  const chapter = KINGDOM_CHAPTERS[3];
  const armillaryRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const gardenRef = useRef<THREE.InstancedMesh>(null);
  const timeRef = useRef(0);

  const brassMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.goldAccent,
        roughness: 0.3,
        metalness: 0.82,
      }),
    []
  );
  const particleGeometry = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = i * 2.399963;
      const radius = 4 + ((i * 37) % 310) / 10;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 3 + ((i * 53) % 240) / 10;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.72;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);
  const particleMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#ffe5ae',
        size: 0.11,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    []
  );
  const gardenGeometry = useMemo(() => new THREE.ConeGeometry(0.16, 0.82, 5), []);
  const gardenMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.sageGrass,
        roughness: 0.84,
      }),
    []
  );
  const plantTransforms = useMemo(() => GARDEN_PLANTS.map(() => new THREE.Object3D()), []);

  useEffect(
    () => () => {
      brassMaterial.dispose();
      particleGeometry.dispose();
      particleMaterial.dispose();
      gardenGeometry.dispose();
      gardenMaterial.dispose();
    },
    [brassMaterial, particleGeometry, particleMaterial, gardenGeometry, gardenMaterial]
  );

  useFrame((_, rawDelta) => {
    const motion = storyStore.getReducedMotion() ? 0.15 : 1;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1) * motion;
    const time = timeRef.current;
    if (armillaryRef.current) {
      armillaryRef.current.rotation.y = time * 0.2;
      armillaryRef.current.rotation.z = Math.sin(time * 0.17) * 0.08;
    }
    if (particlesRef.current) particlesRef.current.rotation.y = time * 0.012;
    if (gardenRef.current) {
      plantTransforms.forEach((plant, index) => {
        const [x, y, z] = GARDEN_PLANTS[index];
        plant.position.set(x, y, z);
        plant.rotation.set(0, 0, Math.sin(time * 0.7 + index * 1.4) * 0.055);
        plant.updateMatrix();
        gardenRef.current?.setMatrixAt(index, plant.matrix);
      });
      gardenRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[...chapter.islandPosition]} rotation={[0, Math.PI, 0]} name="chapter-04-knowledge-isles">
      {scene && <primitive object={scene} />}

      <group ref={armillaryRef} position={[0, 21.8, 0]}>
        <mesh material={brassMaterial}>
          <torusGeometry args={[2.45, 0.1, 8, 40]} />
        </mesh>
        <mesh rotation={[Math.PI / 3, 0.4, 0]} material={brassMaterial}>
          <torusGeometry args={[1.85, 0.075, 8, 36]} />
        </mesh>
        <mesh rotation={[Math.PI / 2.2, 0.7, 0]} material={brassMaterial}>
          <torusGeometry args={[1.35, 0.06, 8, 32]} />
        </mesh>
        <mesh material={brassMaterial}>
          <icosahedronGeometry args={[0.24, 1]} />
        </mesh>
      </group>

      <pointLight position={[0, 30, 0]} color="#ffca78" intensity={7} distance={48} decay={2} />
      <points ref={particlesRef} geometry={particleGeometry} material={particleMaterial} />
      <instancedMesh
        ref={gardenRef}
        args={[gardenGeometry, gardenMaterial, GARDEN_PLANTS.length]}
        castShadow
        receiveShadow
      />
    </group>
  );
};

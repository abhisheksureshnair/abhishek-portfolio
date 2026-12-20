'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_PALETTE } from '../config/kingdomConfig';
import { createSeededRng } from './proceduralNoise';
import { useStoryTreeParts } from './useStoryGlb';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

interface HeroFloraProps {
  quality: QualityTier;
}

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  kind: 'cypress' | 'broadleaf';
}

interface BlossomPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  colorHex: string;
}

/**
 * Instanced vegetation for the Gateway of Awakening using Blender 5.3.1
 * Meshopt-compressed GLB tree assets (/story/models/cypress-tree.glb and
 * broadleaf-tree.glb) paired with painterly wildflower foreground clusters.
 */
export const HeroFlora: React.FC<HeroFloraProps> = ({ quality }) => {
  const cypressParts = useStoryTreeParts('/story/models/cypress-tree.glb', 'Trunk', 'Canopy');
  const broadleafParts = useStoryTreeParts('/story/models/broadleaf-tree.glb', 'Trunk', 'Canopy');

  const cyTrunkRef = useRef<THREE.InstancedMesh>(null);
  const cyCanopyRef = useRef<THREE.InstancedMesh>(null);
  const blTrunkRef = useRef<THREE.InstancedMesh>(null);
  const blCanopyRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const blossomRef = useRef<THREE.InstancedMesh>(null);
  const canopyGroupRef = useRef<THREE.Group>(null);

  const bushGeom = useMemo(() => new THREE.DodecahedronGeometry(0.75, 1), []);
  const blossomGeom = useMemo(() => new THREE.DodecahedronGeometry(0.32, 0), []);
  const bushMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: KINGDOM_PALETTE.mossDeep, roughness: 0.92 }),
    []
  );
  const blossomMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.78 }),
    []
  );

  const { cypressTrees, broadleafTrees, bushes, blossoms } = useMemo(() => {
    const rng = createSeededRng(5521);
    const maxTrees = quality === 'low' ? 28 : quality === 'medium' ? 46 : 62;
    const maxBushes = quality === 'low' ? 32 : quality === 'medium' ? 54 : 78;
    const maxBlossoms = quality === 'low' ? 24 : quality === 'medium' ? 42 : 66;

    const placed: TreePlacement[] = [];
    let attempts = 0;
    while (placed.length < maxTrees && attempts < maxTrees * 12) {
      attempts++;
      const angle = rng() * Math.PI * 2;
      const dist = 9.0 + Math.pow(rng(), 0.72) * 15.0;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      // Keep the camera approach, stairs, and archway corridor completely clear
      if (Math.abs(x) < 7.2 && z > -16 && z < 24) continue;
      if (Math.abs(x) < 13.5 && z > -8 && z < 3.5) continue;
      if (x > 9.5 && z > 2.0 && z < 15.0) continue;

      placed.push({
        x,
        y: 2.35 + (rng() - 0.5) * 0.35,
        z,
        scale: 0.85 + rng() * 0.75,
        rotY: rng() * Math.PI * 2,
        kind: rng() > 0.45 ? 'cypress' : 'broadleaf',
      });
    }

    const placedBushes: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];
    for (let i = 0; i < maxBushes; i++) {
      const isForegroundFrame = i < 18;
      let x = 0;
      let z = 0;
      if (isForegroundFrame) {
        const side = i % 2 === 0 ? -1 : 1;
        x = side * (6.4 + rng() * 3.8);
        z = 4.2 + rng() * 10.5;
      } else {
        const angle = rng() * Math.PI * 2;
        const dist = 7.4 + rng() * 15.5;
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
        if (Math.abs(x) < 6.0 && z > -14 && z < 20) continue;
        if (x > 9.5 && z > 3.0 && z < 13.5) continue;
      }
      const base = 0.72 + rng() * 0.82;
      placedBushes.push({
        x,
        y: 2.5,
        z,
        sx: base * (1.05 + rng() * 0.45),
        sy: base * (0.58 + rng() * 0.3),
        sz: base * (1.05 + rng() * 0.45),
        ry: rng() * Math.PI * 2,
      });
    }

    const palette = ['#D98B6A', '#D6B668', '#C997B3', '#6E9AC4', '#E5C67E'];
    const placedBlossoms: BlossomPlacement[] = [];
    for (let i = 0; i < maxBlossoms; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const nearStairs = i < maxBlossoms * 0.65;
      const x = nearStairs ? side * (5.6 + rng() * 4.2) : (rng() - 0.5) * 30;
      const z = nearStairs ? 2.4 + rng() * 11.4 : -8 + rng() * 22;
      if (!nearStairs && Math.abs(x) < 6.8 && z > -12 && z < 16) continue;
      placedBlossoms.push({
        x,
        y: 2.72 + rng() * 0.25,
        z,
        scale: 0.7 + rng() * 0.85,
        colorHex: palette[Math.floor(rng() * palette.length)],
      });
    }

    return {
      cypressTrees: placed.filter((t) => t.kind === 'cypress'),
      broadleafTrees: placed.filter((t) => t.kind === 'broadleaf'),
      bushes: placedBushes,
      blossoms: placedBlossoms,
    };
  }, [quality]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (cyTrunkRef.current && cyCanopyRef.current) {
      for (let i = 0; i < cypressTrees.length; i++) {
        const t = cypressTrees[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        cyTrunkRef.current.setMatrixAt(i, dummy.matrix);
        cyCanopyRef.current.setMatrixAt(i, dummy.matrix);
      }
      cyTrunkRef.current.instanceMatrix.needsUpdate = true;
      cyCanopyRef.current.instanceMatrix.needsUpdate = true;
    }

    if (blTrunkRef.current && blCanopyRef.current) {
      for (let i = 0; i < broadleafTrees.length; i++) {
        const t = broadleafTrees[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        blTrunkRef.current.setMatrixAt(i, dummy.matrix);
        blCanopyRef.current.setMatrixAt(i, dummy.matrix);
      }
      blTrunkRef.current.instanceMatrix.needsUpdate = true;
      blCanopyRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [cypressTrees, broadleafTrees, cypressParts, broadleafParts]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (bushRef.current) {
      bushes.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, b.ry, 0);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        bushRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bushRef.current.instanceMatrix.needsUpdate = true;
    }

    if (blossomRef.current) {
      blossoms.forEach((bl, i) => {
        dummy.position.set(bl.x, bl.y, bl.z);
        dummy.rotation.set(i * 0.4, i * 0.9, 0);
        dummy.scale.set(bl.scale * 1.15, bl.scale * 0.75, bl.scale * 1.15);
        dummy.updateMatrix();
        blossomRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(bl.colorHex);
        blossomRef.current!.setColorAt(i, color);
      });
      blossomRef.current.instanceMatrix.needsUpdate = true;
      if (blossomRef.current.instanceColor) {
        blossomRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [bushes, blossoms]);

  useEffect(() => {
    return () => {
      bushGeom.dispose();
      blossomGeom.dispose();
      bushMat.dispose();
      blossomMat.dispose();
    };
  }, [bushGeom, blossomGeom, bushMat, blossomMat]);

  const timeRef = useRef(0);
  useFrame((_, rawDelta) => {
    if (!canopyGroupRef.current || storyStore.getReducedMotion()) return;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1);
    canopyGroupRef.current.rotation.z = Math.sin(timeRef.current * 0.65) * 0.004;
  });

  return (
    <group name="hero-flora">
      <group ref={canopyGroupRef}>
        {cypressParts && (
          <>
            <instancedMesh
              ref={cyTrunkRef}
              args={[cypressParts.trunkGeom, cypressParts.trunkMat, cypressTrees.length]}
              castShadow
              receiveShadow
            />
            <instancedMesh
              ref={cyCanopyRef}
              args={[cypressParts.canopyGeom, cypressParts.canopyMat, cypressTrees.length]}
              castShadow
              receiveShadow
            />
          </>
        )}
        {broadleafParts && (
          <>
            <instancedMesh
              ref={blTrunkRef}
              args={[broadleafParts.trunkGeom, broadleafParts.trunkMat, broadleafTrees.length]}
              castShadow
              receiveShadow
            />
            <instancedMesh
              ref={blCanopyRef}
              args={[broadleafParts.canopyGeom, broadleafParts.canopyMat, broadleafTrees.length]}
              castShadow
              receiveShadow
            />
          </>
        )}
      </group>
      <instancedMesh ref={bushRef} args={[bushGeom, bushMat, bushes.length]} receiveShadow />
      <instancedMesh ref={blossomRef} args={[blossomGeom, blossomMat, blossoms.length]} />
    </group>
  );
};

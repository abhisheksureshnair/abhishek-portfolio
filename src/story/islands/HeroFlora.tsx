'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeededRng } from './proceduralNoise';
import { useStoryGlb, useStoryTreeParts } from './useStoryGlb';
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
  const shrubGlb = useStoryGlb('/story/models/stylized-shrub.glb', true, true);

  const shrubGeometry = useMemo(() => {
    let found: THREE.BufferGeometry | null = null;
    if (shrubGlb) {
      shrubGlb.traverse((c) => {
        if (!found && c instanceof THREE.Mesh) found = c.geometry;
      });
    }
    return found ?? new THREE.IcosahedronGeometry(0.65, 1);
  }, [shrubGlb]);

  const cyTrunkRef = useRef<THREE.InstancedMesh>(null);
  const cyCanopyRef = useRef<THREE.InstancedMesh>(null);
  const blTrunkRef = useRef<THREE.InstancedMesh>(null);
  const blCanopyRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const blossomRef = useRef<THREE.InstancedMesh>(null);
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const canopyGroupRef = useRef<THREE.Group>(null);
  const grassMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const windShaderRef = useRef<{ uniforms: { uWindTime: { value: number } } } | null>(null);

  const bushGeom = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.75, 1);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = 1.0 + Math.sin(x * 4.3 + z * 3.7) * 0.16 + Math.cos(y * 5.1) * 0.12;
      pos.setXYZ(i, x * n, y * n * 0.72, z * n);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const blossomGeom = useMemo(() => new THREE.IcosahedronGeometry(0.24, 0), []);
  const grassGeom = useMemo(() => {
    // Tapered 3-blade grass tuft (pointed blades, no rectangular cards!)
    const geom = new THREE.BufferGeometry();
    const verts: number[] = [];
    const uvs: number[] = [];
    const blades = [
      { ang: 0.0, lean: 0.18, h: 0.95, w: 0.09 },
      { ang: 2.1, lean: 0.22, h: 0.82, w: 0.08 },
      { ang: 4.2, lean: 0.16, h: 0.74, w: 0.08 },
    ];
    for (const b of blades) {
      const ca = Math.cos(b.ang);
      const sa = Math.sin(b.ang);
      const lx = -sa * b.w;
      const lz = ca * b.w;
      const rx = sa * b.w;
      const rz = -ca * b.w;
      const tx = ca * b.lean;
      const tz = sa * b.lean;
      verts.push(lx, 0, lz, rx, 0, rz, tx, b.h, tz);
      uvs.push(0, 0, 1, 0, 0.5, 1);
    }
    geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    return geom;
  }, []);
  const bushMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#587547', roughness: 0.88 }),
    []
  );
  const blossomMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.78 }),
    []
  );

  const handleGrassBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uWindTime = { value: 0 };
    windShaderRef.current = shader as unknown as { uniforms: { uWindTime: { value: number } } };
    shader.vertexShader =
      `uniform float uWindTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float tipMask = clamp(position.y / 0.95, 0.0, 1.0);
        float sway = sin(uWindTime * 1.8 + instanceMatrix[3][0] * 0.4 + instanceMatrix[3][2] * 0.35) * 0.14;
        transformed.x += sway * tipMask * tipMask;
        transformed.z += sway * 0.4 * tipMask * tipMask;`
      );
  };

  const { cypressTrees, broadleafTrees, bushes, blossoms, grassTufts } = useMemo(() => {
    const rng = createSeededRng(5521);
    const maxTrees = quality === 'low' ? 24 : quality === 'medium' ? 52 : 78;
    const maxBushes = quality === 'low' ? 28 : quality === 'medium' ? 60 : 96;
    const maxBlossoms = quality === 'low' ? 18 : quality === 'medium' ? 42 : 72;
    const maxGrass = quality === 'low' ? 140 : quality === 'medium' ? 380 : 680;

    const placed: TreePlacement[] = [];
    let attempts = 0;
    while (placed.length < maxTrees && attempts < maxTrees * 14) {
      attempts++;
      const angle = rng() * Math.PI * 2;
      const dist = 11.5 + Math.pow(rng(), 0.72) * 23.0;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      // Keep the camera approach, courtyard planting beds, viaduct causeway, and archway corridor clear
      if (Math.abs(x) < 10.6 && z > -22 && z < 34) continue;
      if (Math.abs(x) < 16.0 && z > -8 && z < 4.5) continue;
      if (x > 14.0 && z > 3.0 && z < 16.0) continue;

      placed.push({
        x,
        y: 2.35 + (rng() - 0.5) * 0.45,
        z,
        scale: 0.9 + rng() * 0.85,
        rotY: rng() * Math.PI * 2,
        kind: rng() > 0.45 ? 'cypress' : 'broadleaf',
      });
    }

    const placedBushes: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];
    for (let i = 0; i < maxBushes; i++) {
      const isForegroundFrame = i < 24;
      let x = 0;
      let z = 0;
      if (isForegroundFrame) {
        const side = i % 2 === 0 ? -1 : 1;
        x = side * (10.4 + rng() * 3.8);
        z = 3.0 + rng() * 18.0;
      } else {
        const angle = rng() * Math.PI * 2;
        const dist = 10.8 + rng() * 22.0;
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
        if (Math.abs(x) < 10.6 && z > -22 && z < 30) continue;
        if (x > 14.5 && z > 3.0 && z < 16.0) continue;
      }
      const base = 0.72 + rng() * 0.88;
      placedBushes.push({
        x,
        y: isForegroundFrame ? 1.85 + (1 - Math.min(1, z / 22)) * 0.65 : 2.5,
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
      const x = nearStairs ? side * (5.6 + rng() * 4.8) : (rng() - 0.5) * 44;
      const z = nearStairs ? 2.4 + rng() * 18.0 : -14 + rng() * 34;
      if (!nearStairs && Math.abs(x) < 7.0 && z > -14 && z < 22) continue;
      placedBlossoms.push({
        x,
        y: nearStairs ? 2.2 + (1 - Math.min(1, z / 22)) * 0.6 : 2.65 + rng() * 0.25,
        z,
        scale: 0.7 + rng() * 0.85,
        colorHex: palette[Math.floor(rng() * palette.length)],
      });
    }

    const placedGrass: { x: number; y: number; z: number; scale: number; ry: number; colorHex: string }[] = [];
    const grassPalette = ['#7C965E', '#8EA86B', '#6A8650', '#9BB373'];
    for (let i = 0; i < maxGrass; i++) {
      const nearStairs = i < maxGrass * 0.35;
      let x = 0;
      let z = 0;
      if (nearStairs) {
        const side = i % 2 === 0 ? -1 : 1;
        x = side * (7.6 + rng() * 6.5);
        z = 1.5 + rng() * 24.0;
      } else {
        const angle = rng() * Math.PI * 2;
        const dist = 9.0 + Math.pow(rng(), 0.75) * 32.0;
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
        if (Math.abs(x) < 7.6 && z > -16 && z < 34) continue;
        if (x > 18.0 && z > 3.0 && z < 18.0) continue;
      }
      placedGrass.push({
        x,
        y: nearStairs ? 1.85 + (1 - Math.min(1, z / 22)) * 0.65 : 2.38 + (rng() - 0.5) * 0.25,
        z,
        scale: 0.75 + rng() * 0.9,
        ry: rng() * Math.PI * 2,
        colorHex: grassPalette[Math.floor(rng() * grassPalette.length)],
      });
    }

    return {
      cypressTrees: placed.filter((t) => t.kind === 'cypress'),
      broadleafTrees: placed.filter((t) => t.kind === 'broadleaf'),
      bushes: placedBushes,
      blossoms: placedBlossoms,
      grassTufts: placedGrass,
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

    if (grassRef.current) {
      grassTufts.forEach((g, i) => {
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(0, g.ry, 0);
        dummy.scale.setScalar(g.scale);
        dummy.updateMatrix();
        grassRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(g.colorHex);
        grassRef.current!.setColorAt(i, color);
      });
      grassRef.current.instanceMatrix.needsUpdate = true;
      if (grassRef.current.instanceColor) {
        grassRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [bushes, blossoms, grassTufts]);

  useEffect(() => {
    return () => {
      bushGeom.dispose();
      blossomGeom.dispose();
      grassGeom.dispose();
      bushMat.dispose();
      blossomMat.dispose();
    };
  }, [bushGeom, blossomGeom, grassGeom, bushMat, blossomMat]);

  const timeRef = useRef(0);
  useFrame((_, rawDelta) => {
    if (storyStore.getReducedMotion()) return;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1);
    if (windShaderRef.current) {
      windShaderRef.current.uniforms.uWindTime.value = timeRef.current;
    }
    if (canopyGroupRef.current) {
      canopyGroupRef.current.rotation.z = Math.sin(timeRef.current * 0.65) * 0.004;
    }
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
      <instancedMesh ref={bushRef} args={[shrubGeometry, bushMat, bushes.length]} castShadow={quality === 'high'} receiveShadow={quality !== 'low'} />
      <instancedMesh ref={blossomRef} args={[blossomGeom, blossomMat, blossoms.length]} />
      <instancedMesh ref={grassRef} args={[grassGeom, undefined, grassTufts.length]}>
        <meshStandardMaterial
          ref={grassMatRef}
          color="#839E63"
          roughness={0.88}
          side={THREE.DoubleSide}
          onBeforeCompile={handleGrassBeforeCompile}
        />
      </instancedMesh>
    </group>
  );
};

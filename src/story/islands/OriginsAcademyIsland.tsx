'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KINGDOM_CHAPTERS } from '../config/kingdomConfig';
import { loadStoryGlb, useStoryGlb } from './useStoryGlb';
import { storyStore } from '../state/storyStore';

interface PalmAnchor {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
}

function bakeMeshGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  mesh.updateMatrix();
  const geom = mesh.geometry.clone();
  const pos = geom.getAttribute('position');
  if (pos && !(pos.array instanceof Float32Array)) {
    const f32 = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      f32[i * 3] = v.x;
      f32[i * 3 + 1] = v.y;
      f32[i * 3 + 2] = v.z;
    }
    geom.setAttribute('position', new THREE.BufferAttribute(f32, 3));
  }
  const norm = geom.getAttribute('normal');
  if (norm && !(norm.array instanceof Float32Array)) {
    const f32 = new Float32Array(norm.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < norm.count; i++) {
      v.fromBufferAttribute(norm, i);
      f32[i * 3] = v.x;
      f32[i * 3 + 1] = v.y;
      f32[i * 3 + 2] = v.z;
    }
    geom.setAttribute('normal', new THREE.BufferAttribute(f32, 3));
  }
  geom.applyMatrix4(mesh.matrix);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Removes only the 8 legacy low-poly triangular palm connected-components from
 * Origins_BrassGold (leaving 100% of Chapter 02 buildings intact) and returns
 * their exact positions so realistic Palm_A/B/C assets replace them.
 */
function extractAndStripLegacyPalms(root: THREE.Object3D): PalmAnchor[] {
  const anchors: PalmAnchor[] = [];

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.name.includes('Origins_BrassGold')) return;
    child.updateMatrix();
    const geom = child.geometry as THREE.BufferGeometry;
    const pos = geom.getAttribute('position');
    const idx = geom.getIndex();
    if (!pos || !idx) return;

    const nVerts = pos.count;
    const parent = new Int32Array(nVerts);
    for (let i = 0; i < nVerts; i++) parent[i] = i;
    const find = (x: number): number => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const unite = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    const arr = idx.array;
    for (let i = 0; i < arr.length; i += 3) {
      unite(arr[i], arr[i + 1]);
      unite(arr[i + 1], arr[i + 2]);
    }

    const comps = new Map<
      number,
      { tris: number; minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }
    >();
    const v = new THREE.Vector3();
    for (let i = 0; i < arr.length; i += 3) {
      const r = find(arr[i]);
      let c = comps.get(r);
      if (!c) {
        c = { tris: 0, minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, minZ: 1e9, maxZ: -1e9 };
        comps.set(r, c);
      }
      c.tris++;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(pos, arr[i + k]).applyMatrix4(child.matrix);
        c.minX = Math.min(c.minX, v.x);
        c.maxX = Math.max(c.maxX, v.x);
        c.minY = Math.min(c.minY, v.y);
        c.maxY = Math.max(c.maxY, v.y);
        c.minZ = Math.min(c.minZ, v.z);
        c.maxZ = Math.max(c.maxZ, v.z);
      }
    }

    const palmRoots = new Set<number>();
    const trunkCenters: Array<{ x: number; z: number }> = [];
    let idxSeed = 0;
    for (const [r, c] of comps) {
      const w = c.maxX - c.minX;
      const h = c.maxY - c.minY;
      const d = c.maxZ - c.minZ;
      if (c.tris >= 60 && c.tris <= 110 && h > 6.0 && Math.max(w, d) < 4.5) {
        palmRoots.add(r);
        const cx = (c.minX + c.maxX) * 0.5;
        const cz = (c.minZ + c.maxZ) * 0.5;
        trunkCenters.push({ x: cx, z: cz });
        anchors.push({
          x: cx,
          y: c.minY - 0.1,
          z: cz,
          scale: Math.max(0.85, Math.min(1.15, h / 9.2)),
          rotY: idxSeed++ * 1.37,
        });
      }
    }

    // Also strip the disconnected triangular frond components hovering at the trunk tops
    for (const [r, c] of comps) {
      if (palmRoots.has(r) || c.tris > 24 || c.minY <= 6.0) continue;
      const cx = (c.minX + c.maxX) * 0.5;
      const cz = (c.minZ + c.maxZ) * 0.5;
      if (trunkCenters.some((t) => Math.hypot(cx - t.x, cz - t.z) < 4.0)) {
        palmRoots.add(r);
      }
    }

    if (palmRoots.size > 0) {
      const filtered: number[] = [];
      for (let i = 0; i < arr.length; i += 3) {
        if (!palmRoots.has(find(arr[i]))) {
          filtered.push(arr[i], arr[i + 1], arr[i + 2]);
        }
      }
      const nextGeom = geom.clone();
      nextGeom.setIndex(filtered);
      child.geometry = nextGeom;
    }
  });

  return anchors;
}

/**
 * Chapter 02 — Island of Origins (Phase 2.0 Bespoke Blender Build).
 * Replaces legacy triangular placeholder palms with reusable CC0 Palm_A/B/C
 * assets while preserving 100% of Chapter 02 buildings.
 */
export const OriginsAcademyIsland: React.FC = () => {
  const originsScene = useStoryGlb('/story/models/origins-academy-village.glb', true, true);
  const origins = KINGDOM_CHAPTERS[1];
  const [palmAnchors, setPalmAnchors] = useState<PalmAnchor[]>([]);
  const [palmAsset, setPalmAsset] = useState<{
    trunkGeom: THREE.BufferGeometry;
    foliageGeom: THREE.BufferGeometry;
    atlasTex: THREE.Texture | null;
  } | null>(null);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);
  const beaconMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFE6A8',
        transparent: true,
        opacity: 0.42,
      }),
    []
  );
  const palmBarkMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#6E5844', roughness: 0.90 }),
    []
  );
  const palmFoliageMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: palmAsset?.atlasTex ?? null,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.80,
        emissive: '#223816',
        emissiveIntensity: 0.22,
      }),
    [palmAsset]
  );

  const beaconRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  useEffect(() => {
    if (!originsScene) return;
    const anchors = extractAndStripLegacyPalms(originsScene);
    const t = window.setTimeout(() => setPalmAnchors(anchors), 0);
    return () => window.clearTimeout(t);
  }, [originsScene]);

  useEffect(() => {
    let active = true;
    loadStoryGlb('/story/models/vegetation-library-v2.glb')
      .then((gltf) => {
        if (!active) return;
        let trunkGeom: THREE.BufferGeometry | null = null;
        let foliageGeom: THREE.BufferGeometry | null = null;
        let atlasTex: THREE.Texture | null = null;
        gltf.scene.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            if (c.name === 'Palm_B_Trunk') {
              trunkGeom = bakeMeshGeometry(c);
            }
            if (c.name === 'Palm_B_Foliage') {
              foliageGeom = bakeMeshGeometry(c);
              const m = c.material as THREE.MeshStandardMaterial;
              if (m?.map) {
                atlasTex = m.map;
                atlasTex.colorSpace = THREE.SRGBColorSpace;
              }
            }
          }
        });
        if (trunkGeom && foliageGeom) {
          setPalmAsset({ trunkGeom, foliageGeom, atlasTex });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!palmAsset || !palmAnchors.length || !trunkRef.current || !foliageRef.current) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < palmAnchors.length; i++) {
      const a = palmAnchors[i];
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0, a.rotY, 0);
      dummy.scale.setScalar(a.scale);
      dummy.updateMatrix();
      trunkRef.current.setMatrixAt(i, dummy.matrix);
      foliageRef.current.setMatrixAt(i, dummy.matrix);
    }
    trunkRef.current.count = palmAnchors.length;
    foliageRef.current.count = palmAnchors.length;
    trunkRef.current.instanceMatrix.needsUpdate = true;
    foliageRef.current.instanceMatrix.needsUpdate = true;
  }, [palmAsset, palmAnchors]);

  useEffect(() => {
    return () => {
      beaconMat.dispose();
      palmBarkMat.dispose();
      palmFoliageMat.dispose();
    };
  }, [beaconMat, palmBarkMat, palmFoliageMat]);

  useFrame((_, rawDelta) => {
    if (!beaconRef.current || storyStore.getReducedMotion()) return;
    timeRef.current += Math.min(Math.max(rawDelta, 0), 0.1);
    const s = 0.92 + Math.sin(timeRef.current * 1.6) * 0.12;
    beaconRef.current.scale.setScalar(s);
  });

  return (
    <group position={[...origins.islandPosition]} name="chapter-02-origins-blender">
      {/* Rotated 180° around Y so Padippura gatehouse & Kulam pond greet the incoming camera */}
      {originsScene && (
        <group rotation={[0, Math.PI, 0]}>
          <primitive object={originsScene} position={[0, 0, 0]} />
          {palmAsset && palmAnchors.length > 0 && (
            <>
              <instancedMesh
                ref={trunkRef}
                args={[palmAsset.trunkGeom, palmBarkMat, palmAnchors.length]}
                castShadow
                receiveShadow
                frustumCulled={false}
              />
              <instancedMesh
                ref={foliageRef}
                args={[palmAsset.foliageGeom, palmFoliageMat, palmAnchors.length]}
                castShadow
                receiveShadow
                frustumCulled={false}
              />
            </>
          )}
        </group>
      )}
      {/* Subtle warm halo around the Nilavilakku golden courtyard beacon */}
      <mesh ref={beaconRef} position={[-4.6, 6.85, 4.4]} material={beaconMat}>
        <sphereGeometry args={[0.9, 12, 10]} />
      </mesh>
    </group>
  );
};

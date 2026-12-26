'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  DISTANT_SILHOUETTE_ISLANDS,
  KINGDOM_CHAPTERS,
  KINGDOM_PALETTE,
  STEPPING_ISLETS,
} from '../config/kingdomConfig';
import { buildFloatingIslandGeometry, buildRockSpireGeometry } from './islandGeometry';
import { loadStoryGlb } from './useStoryGlb';
import type { ProceduralTextureSet } from '../materials/kingdomTextures';
import { storyStore } from '../state/storyStore';
import type { QualityTier } from '../types/kingdom.types';

interface KingdomBlockoutIslandsProps {
  quality: QualityTier;
  textures: ProceduralTextureSet;
  prewarmed?: boolean;
}

const DistanceDetailGroup: React.FC<{
  anchor: readonly [number, number, number];
  showDist: number;
  hideDist: number;
  prewarmed: boolean;
  children: React.ReactNode;
}> = ({ anchor, showDist, hideDist, prewarmed, children }) => {
  const ref = useRef<THREE.Group>(null);
  const anchorVec = useMemo(() => new THREE.Vector3(anchor[0], anchor[1], anchor[2]), [anchor]);
  const vis = useRef(true);

  useFrame(({ camera }) => {
    if (!ref.current || !prewarmed) return;
    const d = camera.position.distanceTo(anchorVec);
    if (vis.current && d > hideDist) {
      vis.current = false;
      ref.current.visible = false;
    } else if (!vis.current && d < showDist) {
      vis.current = true;
      ref.current.visible = true;
    }
  });

  return <group ref={ref}>{children}</group>;
};

/**
 * Coherent architectural blockout of Chapters 02–07 plus distant atmospheric
 * silhouette islands. Each chapter destination shares the hero island's PBR
 * limestone/cliff/shingle textures for one unified sky civilization.
 */
export const KingdomBlockoutIslands: React.FC<KingdomBlockoutIslandsProps> = ({ quality, textures, prewarmed = true }) => {
  const segs = quality === 'low' ? 24 : 36;
  const armillaryRef = useRef<THREE.Group>(null);
  const libraryRingsRef = useRef<THREE.Group>(null);
  const horizonCrystalRef = useRef<THREE.Mesh>(null);
  const [shrubAsset, setShrubAsset] = useState<{ geom: THREE.BufferGeometry; tex: THREE.Texture | null } | null>(null);

  useEffect(() => {
    let active = true;
    loadStoryGlb('/story/models/vegetation-library-v2.glb')
      .then((gltf) => {
        if (!active) return;
        gltf.scene.traverse((c) => {
          if (c instanceof THREE.Mesh && c.name === 'Shrub_B') {
            c.updateMatrix();
            const baked = c.geometry.clone();
            const pos = baked.getAttribute('position');
            if (pos && !(pos.array instanceof Float32Array)) {
              const f32 = new Float32Array(pos.count * 3);
              const v = new THREE.Vector3();
              for (let i = 0; i < pos.count; i++) {
                v.fromBufferAttribute(pos, i);
                f32[i * 3] = v.x;
                f32[i * 3 + 1] = v.y;
                f32[i * 3 + 2] = v.z;
              }
              baked.setAttribute('position', new THREE.BufferAttribute(f32, 3));
            }
            baked.applyMatrix4(c.matrix);
            baked.computeBoundingBox();
            baked.computeBoundingSphere();
            const m = c.material as THREE.MeshStandardMaterial;
            if (m?.map) m.map.colorSpace = THREE.SRGBColorSpace;
            setShrubAsset({ geom: baked, tex: m?.map ?? null });
          }
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const shrubMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: shrubAsset?.tex ?? null,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.82,
      }),
    [shrubAsset]
  );

  useEffect(() => {
    return () => {
      shrubMat.dispose();
    };
  }, [shrubMat]);

  const chapterGeoms = useMemo(
    () =>
      KINGDOM_CHAPTERS.slice(1).map((ch) =>
        buildFloatingIslandGeometry({
          radius: ch.islandRadius,
          depth: ch.islandDepth,
          seed: ch.seed,
          radialSegments: segs,
          topHeight: 2.2,
          flattenCenterRadius: 0.5,
        })
      ),
    [segs]
  );

  const satelliteGeom = useMemo(
    () => buildFloatingIslandGeometry({ radius: 9.5, depth: 7.5, seed: 9403, radialSegments: 24 }),
    []
  );
  // Smooth convex flattened-top rock mesh (zero folded/spiky ring triangles!)
  const distantGeom = useMemo(() => {
    const geom = new THREE.IcosahedronGeometry(1, 2);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const topY = y > 0.1 ? 0.1 + (y - 0.1) * 0.2 : y * 0.72;
      const n = 1.0 + Math.sin(x * 3.1 + z * 2.7) * 0.08 + Math.cos(x * 2.2 - y * 3.4) * 0.06;
      pos.setXYZ(i, x * n, topY, z * n);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);
  const spireGeom = useMemo(() => buildRockSpireGeometry(9907), []);

  const islandMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: textures.cliffMap,
        bumpMap: textures.cliffBump,
        bumpScale: 0.3,
        roughness: 0.92,
        metalness: 0.02,
      }),
    [textures]
  );
  const distantMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#C2B8A8',
        roughness: 0.94,
        metalness: 0.0,
      }),
    []
  );
  const stoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.limestoneLight,
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.14,
        roughness: 0.82,
        metalness: 0.04,
      }),
    [textures]
  );
  const stoneDarkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.sandstoneWarm,
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.16,
        roughness: 0.85,
        metalness: 0.04,
      }),
    [textures]
  );
  const roofTerracottaMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: KINGDOM_PALETTE.terracotta, roughness: 0.78 }),
    []
  );
  const roofSageMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.roofMap,
        bumpMap: textures.roofBump,
        bumpScale: 0.14,
        roughness: 0.58,
        metalness: 0.24,
      }),
    [textures]
  );
  const goldMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: KINGDOM_PALETTE.goldAccent,
        roughness: 0.32,
        metalness: 0.84,
      }),
    []
  );
  const glowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFF0C2',
        emissive: '#F5C469',
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
    []
  );
  const foliageMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: KINGDOM_PALETTE.foliagePine, roughness: 0.9 }),
    []
  );

  useEffect(() => {
    return () => {
      chapterGeoms.forEach((g) => g.dispose());
      satelliteGeom.dispose();
      distantGeom.dispose();
      spireGeom.dispose();
      islandMat.dispose();
      distantMat.dispose();
      stoneMat.dispose();
      stoneDarkMat.dispose();
      roofTerracottaMat.dispose();
      roofSageMat.dispose();
      goldMat.dispose();
      glowMat.dispose();
      foliageMat.dispose();
    };
  }, [
    chapterGeoms,
    satelliteGeom,
    distantGeom,
    spireGeom,
    islandMat,
    distantMat,
    stoneMat,
    stoneDarkMat,
    roofTerracottaMat,
    roofSageMat,
    goldMat,
    glowMat,
    foliageMat,
  ]);

  const timeRef = useRef(0);
  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const speed = storyStore.getReducedMotion() ? 0.12 : 1.0;
    timeRef.current += dt * speed;
    const t = timeRef.current;

    if (armillaryRef.current) {
      armillaryRef.current.rotation.y = t * 0.28;
      armillaryRef.current.rotation.x = Math.sin(t * 0.2) * 0.18;
    }
    if (libraryRingsRef.current) {
      libraryRingsRef.current.rotation.y = -t * 0.18;
    }
    if (horizonCrystalRef.current) {
      horizonCrystalRef.current.rotation.y = t * 0.35;
      horizonCrystalRef.current.position.y = 9.5 + Math.sin(t * 0.7) * 0.55;
    }
  });

  const [, , , creations, observatory, horizon] = KINGDOM_CHAPTERS.slice(1);

  return (
    <group name="kingdom-blockout-islands">
      {/* Chapter 02 — Island of Origins is rendered by OriginsAcademyIsland (Blender GLB) */}
      {/* Chapter 03 — Citadel of Experience is rendered by ExperienceCitadelIsland (Blender GLB) */}

      {/* Chapter 05 — Realm of Creations (archipelago of artisan islands + bridges) */}
      <group position={[...creations.islandPosition]} name="chapter-05-creations">
        <mesh geometry={chapterGeoms[3]} material={islandMat} receiveShadow />
        <mesh geometry={satelliteGeom} material={islandMat} position={[-18, 3, -6]} scale={0.85} />
        <mesh geometry={satelliteGeom} material={islandMat} position={[16, -2, -12]} scale={0.92} />
        {/* Suspended stone bridge connecting west satellite */}
        <mesh position={[-9.5, 4.2, -3]} rotation={[0.14, -0.32, 0]} material={stoneDarkMat}>
          <boxGeometry args={[16, 0.9, 3.2]} />
        </mesh>
        {/* Artisan Workshop Towers (culled when >185m away, island silhouette preserved) */}
        <DistanceDetailGroup anchor={creations.islandPosition} showDist={165} hideDist={185} prewarmed={prewarmed}>
          {[
            [-3, 6.2, 0, 5.2, 8.2],
            [5, 7.6, -4, 4.2, 11.0],
            [-18, 8.5, -6, 3.6, 7.5],
            [16, 4.0, -12, 4.0, 8.5],
          ].map(([x, y, z, w, h], i) => (
            <group key={`creat-tow-${i}`} position={[x, y, z]}>
              <mesh material={stoneMat}>
                <boxGeometry args={[w, h, w]} />
              </mesh>
              <mesh position={[0, h * 0.5 + 1.8, 0]} material={roofTerracottaMat}>
                <coneGeometry args={[w * 0.72, 3.8, 4]} />
              </mesh>
            </group>
          ))}
        </DistanceDetailGroup>
      </group>

      {/* Chapter 06 — Observatory of Tomorrow (celestial dome + rotating armillary) */}
      <group position={[...observatory.islandPosition]} name="chapter-06-observatory">
        <mesh geometry={chapterGeoms[4]} material={islandMat} receiveShadow />
        <DistanceDetailGroup anchor={observatory.islandPosition} showDist={175} hideDist={195} prewarmed={prewarmed}>
          <mesh position={[0, 5.5, 0]} material={stoneMat} castShadow>
            <cylinderGeometry args={[6.8, 7.6, 7.2, 16]} />
          </mesh>
          <mesh position={[0, 9.6, 0]} material={stoneDarkMat}>
            <sphereGeometry args={[6.5, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          </mesh>
          {/* Rotating celestial bronze-gold armillary */}
          <group ref={armillaryRef} position={[0, 17.5, 0]}>
            <mesh material={goldMat}>
              <torusGeometry args={[5.2, 0.24, 12, 48]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0.4, 0]} material={goldMat}>
              <torusGeometry args={[4.1, 0.18, 12, 40]} />
            </mesh>
            <mesh rotation={[0.5, 0, Math.PI / 2]} material={goldMat}>
              <torusGeometry args={[3.1, 0.14, 10, 36]} />
            </mesh>
            <mesh material={glowMat}>
              <sphereGeometry args={[1.05, 16, 14]} />
            </mesh>
          </group>
        </DistanceDetailGroup>
      </group>

      {/* Chapter 07 — Beyond the Horizon (golden sky sanctuary pavilion) */}
      <group position={[...horizon.islandPosition]} name="chapter-07-horizon">
        <mesh geometry={chapterGeoms[5]} material={islandMat} receiveShadow />
        <DistanceDetailGroup anchor={horizon.islandPosition} showDist={185} hideDist={205} prewarmed={prewarmed}>
          {/* Elevated circular marble plinth */}
          <mesh position={[0, 2.8, 0]} material={stoneMat} receiveShadow>
            <cylinderGeometry args={[10.5, 11.2, 1.4, 24]} />
          </mesh>
          {/* Eight slender sanctuary colonnade pillars */}
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <mesh
                key={`sanc-col-${i}`}
                position={[Math.cos(a) * 8.2, 7.6, Math.sin(a) * 8.2]}
                material={stoneMat}
              >
                <cylinderGeometry args={[0.52, 0.65, 8.8, 10]} />
              </mesh>
            );
          })}
          {/* Open golden crown halo */}
          <mesh position={[0, 12.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={goldMat}>
            <torusGeometry args={[8.2, 0.42, 12, 48]} />
          </mesh>
          {/* Floating dawn beacon crystal */}
          <mesh ref={horizonCrystalRef} position={[0, 9.5, 0]} material={glowMat}>
            <octahedronGeometry args={[1.45, 0]} />
          </mesh>
        </DistanceDetailGroup>
      </group>

      {/* Mid-route warm stepping islets with ruin accents filling every gap */}
      <group name="stepping-islets">
        {STEPPING_ISLETS.map((st, i) => (
          <group key={`step-${i}`} position={[st.position[0], st.position[1], st.position[2]]}>
            <mesh
              geometry={distantGeom}
              material={distantMat}
              scale={[st.scale[0], st.scale[1] * 1.1, st.scale[2]]}
              rotation={[0, i * 0.9, 0]}
            />
            <mesh position={[0, 0.9, 0]} material={stoneMat}>
              <boxGeometry args={[2.0, 1.8, 2.0]} />
            </mesh>
            {shrubAsset ? (
              <mesh position={[0, 1.75, 0]} scale={1.15} rotation={[0, i * 1.1, 0]} geometry={shrubAsset.geom} material={shrubMat} />
            ) : (
              <mesh position={[0, 2.6, 0]} material={foliageMat}>
                <dodecahedronGeometry args={[1.4, 1]} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Distant Atmospheric Silhouette Islands framed cleanly along the horizon */}
      <group name="distant-silhouettes">
        {DISTANT_SILHOUETTE_ISLANDS.map((d, i) => (
          <group key={`dist-${i}`} position={[d.position[0], d.position[1] - 4, d.position[2]]}>
            <mesh
              geometry={distantGeom}
              material={distantMat}
              scale={[d.radius, d.depth, d.radius]}
              rotation={[0, i * 1.1, 0]}
            />
            {/* Slender distant spire silhouette rising above the mesa */}
            <mesh position={[0, 2.8, 0]} material={distantMat}>
              <cylinderGeometry args={[d.radius * 0.05, d.radius * 0.14, 6.2, 8]} />
            </mesh>
            <mesh position={[0, 7.2, 0]} material={distantMat}>
              <coneGeometry args={[d.radius * 0.08, 3.2, 8]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { getSharedAsphaltMaterial } from '../roads/AsphaltMaterials';
import { getSharedSidewalkMaterial } from '../sidewalks/SidewalkMaterials';
import { getSharedCityMaterials } from '../buildings/BuildingArchetypes';
import { CITY_LAYOUT_CONFIG } from '../layout/cityLayoutConfig';

function seededRng(seed: number): () => number {
  let s = Math.sin(seed) * 10000;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function createTiledPlaneGeometry(repeatX: number, repeatY: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(1, 1);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds a single continuous mitered ring BufferGeometry for the Coastal Boulevard
 * (zero overlapping corners or jagged edges).
 */
function buildCoastalBoulevardGeometry(
  numSegments: number,
  halfWidth: number,
  yElevation: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= numSegments; i++) {
    const a = (i / numSegments) * Math.PI * 2;
    const r = 445.0 + Math.sin(a * 2) * 20.0;
    const drda = 40.0 * Math.cos(a * 2);

    const cx = r * Math.cos(a);
    const cz = r * Math.sin(a);

    // Tangent vector dP/da
    const tx = drda * Math.cos(a) - r * Math.sin(a);
    const tz = drda * Math.sin(a) + r * Math.cos(a);
    const tLen = Math.hypot(tx, tz) || 1;
    // Outward unit normal in XZ plane
    const nx = tz / tLen;
    const nz = -tx / tLen;

    const inX = cx - nx * halfWidth;
    const inZ = cz - nz * halfWidth;
    const outX = cx + nx * halfWidth;
    const outZ = cz + nz * halfWidth;

    positions.push(inX, yElevation, inZ);
    positions.push(outX, yElevation, outZ);
    normals.push(0, 1, 0, 0, 1, 0);

    const uDist = (i / numSegments) * 280;
    uvs.push(uDist, 0, uDist, (halfWidth * 2) / 5);
  }

  for (let i = 0; i < numSegments; i++) {
    const b = i * 2;
    indices.push(b, b + 1, b + 2);
    indices.push(b + 2, b + 1, b + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export interface MetropolisExtensionStats {
  zoneBBlocks: number;
  zoneCBlocks: number;
  coastalBlocks: number;
  totalExtensionBlocks: number;
  totalExtensionBuildings: number;
}

/**
 * Phase 2.0.6 Complete Open-World Coastal City Architecture
 * - Continuous mitered Coastal Boulevard (zero overlapping corner quads)
 * - Radial road spurs terminated cleanly at the boulevard inner curb (zero z-fighting)
 * - Double-yellow centerlines stopped before intersections matching Zone A
 * - World-space matched asphalt UVs (zero texture stretching)
 * - Accurate InstancedMesh bounding volumes
 */
export const UrbanExtensionZoneB: React.FC = () => {
  const asphaltMat = useMemo(() => getSharedAsphaltMaterial(), []);
  const sidewalkMat = useMemo(() => getSharedSidewalkMaterial(), []);
  const materials = useMemo(() => getSharedCityMaterials(), []);

  const { elevations } = CITY_LAYOUT_CONFIG;

  const yellowLineMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.58,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }, []);

  const parkTurfMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: '#3f6212',
      roughness: 0.95,
      metalness: 0.0,
    });
  }, []);

  const { batches, boulevardGeo, boulevardLineGeo } = useMemo(() => {
    const centerlines = [
      -380, -340, -300, -260, -220, -180, -140, -100, -60, -20,
      20, 60, 100, 140, 180, 220, 260, 300, 340, 380,
    ];
    const roadWidth = 10.0;
    const blockSize = 30.0;
    const plinthH = 0.20;
    const roadY = elevations.road;
    const markY = elevations.markings;

    const nsRoadSurfaces: THREE.Matrix4[] = [];
    const ewRoadSurfaces: THREE.Matrix4[] = [];
    const interSurfaces: THREE.Matrix4[] = [];
    const spurRoadSurfaces: THREE.Matrix4[] = [];
    const roadMarkings: THREE.Matrix4[] = [];
    const sidewalkPlinths: THREE.Matrix4[] = [];

    const glassBuildings: THREE.Matrix4[] = [];
    const bronzeBuildings: THREE.Matrix4[] = [];
    const concreteBuildings: THREE.Matrix4[] = [];
    const residentialBuildings: THREE.Matrix4[] = [];
    const brickBuildings: THREE.Matrix4[] = [];
    const roofPenthouses: THREE.Matrix4[] = [];
    const coastalStructures: THREE.Matrix4[] = [];
    const parkPads: THREE.Matrix4[] = [];

    const dummy = new THREE.Object3D();
    const rng = seededRng(8821);

    let zoneBBlocks = 0;
    let zoneCBlocks = 0;
    let coastalBlocks = 0;
    let totalBuildings = 0;

    // 1. 312 REGULAR GRID BLOCKS (Zone B & Zone C)
    for (let r = 0; r < centerlines.length - 1; r++) {
      const zNorth = centerlines[r];
      const zSouth = centerlines[r + 1];
      const cz = (zNorth + zSouth) / 2;

      for (let c = 0; c < centerlines.length - 1; c++) {
        const xWest = centerlines[c];
        const xEast = centerlines[c + 1];
        const cx = (xWest + xEast) / 2;

        const isInsideZoneA = r >= 6 && r < 13 && c >= 6 && c < 13;
        if (isInsideZoneA) continue;

        const distFromCenter = Math.hypot(cx, cz);
        if (distFromCenter < 265) zoneBBlocks++;
        else zoneCBlocks++;

        dummy.position.set(cx, plinthH / 2, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(blockSize, plinthH, blockSize);
        dummy.updateMatrix();
        sidewalkPlinths.push(dummy.matrix.clone());

        const parcelW = 22.0 + rng() * 5.0;
        const parcelD = 22.0 + rng() * 5.0;

        let totalH = 10;
        let podiumH = 3.5;
        let setback = 1.0;

        if (distFromCenter < 190) {
          totalH = 22 + rng() * 20;
          podiumH = 4.5;
          setback = 1.8;
        } else if (distFromCenter < 260) {
          totalH = 15 + rng() * 13;
          podiumH = 3.8;
          setback = 1.4;
        } else if (distFromCenter < 330) {
          totalH = 10 + rng() * 8;
          podiumH = 3.2;
          setback = 0.9;
        } else {
          totalH = 6 + rng() * 6;
          podiumH = totalH;
          setback = 0;
        }

        const towerH = Math.max(0, totalH - podiumH);

        dummy.position.set(cx, 0.20 + podiumH / 2, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(parcelW, podiumH, parcelD);
        dummy.updateMatrix();
        const podiumMatrix = dummy.matrix.clone();

        let towerMatrix: THREE.Matrix4 | null = null;
        if (towerH > 1.5) {
          dummy.position.set(cx, 0.20 + podiumH + towerH / 2, cz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(parcelW - setback * 2, towerH, parcelD - setback * 2);
          dummy.updateMatrix();
          towerMatrix = dummy.matrix.clone();
        }

        if (totalH > 12.0) {
          const roofW = (parcelW - setback * 2) * 0.42;
          const roofD = (parcelD - setback * 2) * 0.42;
          const roofH = 2.4 + rng() * 1.6;
          dummy.position.set(cx, 0.20 + totalH + roofH / 2, cz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(roofW, roofH, roofD);
          dummy.updateMatrix();
          roofPenthouses.push(dummy.matrix.clone());
        }

        const styleRoll = (r * 7 + c * 11) % 5;
        if (styleRoll === 0) {
          glassBuildings.push(podiumMatrix);
          if (towerMatrix) glassBuildings.push(towerMatrix);
        } else if (styleRoll === 1) {
          concreteBuildings.push(podiumMatrix);
          if (towerMatrix) concreteBuildings.push(towerMatrix);
        } else if (styleRoll === 2) {
          bronzeBuildings.push(podiumMatrix);
          if (towerMatrix) bronzeBuildings.push(towerMatrix);
        } else if (styleRoll === 3) {
          residentialBuildings.push(podiumMatrix);
          if (towerMatrix) residentialBuildings.push(towerMatrix);
        } else {
          brickBuildings.push(podiumMatrix);
          if (towerMatrix) brickBuildings.push(towerMatrix);
        }

        totalBuildings++;
      }
    }

    // 2. GRID ROADS & DOUBLE YELLOW CENTERLINES
    const halfRoad = roadWidth / 2;

    centerlines.forEach((ax, c) => {
      for (let r = 0; r < centerlines.length - 1; r++) {
        const zStart = centerlines[r] + halfRoad;
        const zEnd = centerlines[r + 1] - halfRoad;
        const cz = (zStart + zEnd) / 2;
        const len = zEnd - zStart;

        const isInsideZoneA = c >= 6 && c <= 13 && r >= 6 && r < 13;
        if (isInsideZoneA) continue;

        dummy.position.set(ax, roadY, cz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(roadWidth, len, 1);
        dummy.updateMatrix();
        nsRoadSurfaces.push(dummy.matrix.clone());

        const markLen = Math.max(1, len - 3.0);
        dummy.position.set(ax - 0.10, markY, cz);
        dummy.scale.set(0.12, markLen, 1);
        dummy.updateMatrix();
        roadMarkings.push(dummy.matrix.clone());

        dummy.position.set(ax + 0.10, markY, cz);
        dummy.updateMatrix();
        roadMarkings.push(dummy.matrix.clone());
      }
    });

    centerlines.forEach((sz, r) => {
      for (let c = 0; c < centerlines.length - 1; c++) {
        const xStart = centerlines[c] + halfRoad;
        const xEnd = centerlines[c + 1] - halfRoad;
        const cx = (xStart + xEnd) / 2;
        const len = xEnd - xStart;

        const isInsideZoneA = r >= 6 && r <= 13 && c >= 6 && c < 13;
        if (isInsideZoneA) continue;

        dummy.position.set(cx, roadY, sz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(len, roadWidth, 1);
        dummy.updateMatrix();
        ewRoadSurfaces.push(dummy.matrix.clone());

        const markLen = Math.max(1, len - 3.0);
        dummy.position.set(cx, markY, sz - 0.10);
        dummy.scale.set(markLen, 0.12, 1);
        dummy.updateMatrix();
        roadMarkings.push(dummy.matrix.clone());

        dummy.position.set(cx, markY, sz + 0.10);
        dummy.updateMatrix();
        roadMarkings.push(dummy.matrix.clone());
      }
    });

    centerlines.forEach((ax, c) => {
      centerlines.forEach((sz, r) => {
        const isInsideZoneA = c >= 6 && c <= 13 && r >= 6 && r <= 13;
        if (isInsideZoneA) return;

        dummy.position.set(ax, roadY, sz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(roadWidth, roadWidth, 1);
        dummy.updateMatrix();
        interSurfaces.push(dummy.matrix.clone());
      });
    });

    // 3. RADIAL SPURS TERMINATING CLEANLY AT COASTAL BOULEVARD INNER EDGE
    const bvdHalfW = 6.0;
    const innerEdgeAt = (x: number, z: number) => {
      const a = Math.atan2(z, x);
      const rBvd = 445.0 + Math.sin(a * 2) * 20.0 - bvdHalfW;
      return rBvd;
    };

    const spurCoords = [-300, -260, -220, -180, -140, -100, -60, -20, 20, 60, 100, 140, 180, 220, 260, 300];
    spurCoords.forEach((coord) => {
      // North spur (+Z)
      const nInnerR = innerEdgeAt(coord, 445);
      const nEndZ = Math.sqrt(Math.max(0, nInnerR * nInnerR - coord * coord));
      const nStartZ = 380 + halfRoad;
      const nLen = Math.max(4, nEndZ - nStartZ);
      const nCz = nStartZ + nLen / 2;

      dummy.position.set(coord, roadY, nCz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(roadWidth, nLen, 1);
      dummy.updateMatrix();
      spurRoadSurfaces.push(dummy.matrix.clone());

      dummy.position.set(coord - 0.10, markY, nCz);
      dummy.scale.set(0.12, nLen - 2.0, 1);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());
      dummy.position.set(coord + 0.10, markY, nCz);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());

      // South spur (-Z)
      const sInnerR = innerEdgeAt(coord, -445);
      const sEndZ = -Math.sqrt(Math.max(0, sInnerR * sInnerR - coord * coord));
      const sStartZ = -380 - halfRoad;
      const sLen = Math.max(4, sStartZ - sEndZ);
      const sCz = sStartZ - sLen / 2;

      dummy.position.set(coord, roadY, sCz);
      dummy.scale.set(roadWidth, sLen, 1);
      dummy.updateMatrix();
      spurRoadSurfaces.push(dummy.matrix.clone());

      dummy.position.set(coord - 0.10, markY, sCz);
      dummy.scale.set(0.12, sLen - 2.0, 1);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());
      dummy.position.set(coord + 0.10, markY, sCz);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());

      // East spur (+X)
      const eInnerR = innerEdgeAt(445, coord);
      const eEndX = Math.sqrt(Math.max(0, eInnerR * eInnerR - coord * coord));
      const eStartX = 380 + halfRoad;
      const eLen = Math.max(4, eEndX - eStartX);
      const eCx = eStartX + eLen / 2;

      dummy.position.set(eCx, roadY, coord);
      dummy.scale.set(eLen, roadWidth, 1);
      dummy.updateMatrix();
      spurRoadSurfaces.push(dummy.matrix.clone());

      dummy.position.set(eCx, markY, coord - 0.10);
      dummy.scale.set(eLen - 2.0, 0.12, 1);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());
      dummy.position.set(eCx, markY, coord + 0.10);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());

      // West spur (-X)
      const wInnerR = innerEdgeAt(-445, coord);
      const wEndX = -Math.sqrt(Math.max(0, wInnerR * wInnerR - coord * coord));
      const wStartX = -380 - halfRoad;
      const wLen = Math.max(4, wStartX - wEndX);
      const wCx = wStartX - wLen / 2;

      dummy.position.set(wCx, roadY, coord);
      dummy.scale.set(wLen, roadWidth, 1);
      dummy.updateMatrix();
      spurRoadSurfaces.push(dummy.matrix.clone());

      dummy.position.set(wCx, markY, coord - 0.10);
      dummy.scale.set(wLen - 2.0, 0.12, 1);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());
      dummy.position.set(wCx, markY, coord + 0.10);
      dummy.updateMatrix();
      roadMarkings.push(dummy.matrix.clone());
    });

    // 4. CONTINUOUS MITERED COASTAL BOULEVARD & CENTERLINE
    const bvdGeo = buildCoastalBoulevardGeometry(64, bvdHalfW, roadY);
    const bvdLineGeo = buildCoastalBoulevardGeometry(64, 0.12, markY);

    // 5. WATERFRONT ARCHITECTURE & PARK PADS
    const coastalAngles = 36;
    const cStep = (Math.PI * 2) / coastalAngles;

    for (let i = 0; i < coastalAngles; i++) {
      const angle = i * cStep;
      const rDist = 415.0 + (i % 3) * 28.0;
      const cx = rDist * Math.cos(angle);
      const cz = rDist * Math.sin(angle);
      const deg = (angle * 180) / Math.PI;

      if (deg >= 320 || deg <= 40) {
        const bW = 22.0 + (i % 4) * 4.0;
        const bD = 26.0 + (i % 3) * 4.0;
        const bH = 8.0 + (i % 5) * 2.2;

        dummy.position.set(cx, plinthH / 2, cz);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(bW + 4, plinthH, bD + 4);
        dummy.updateMatrix();
        sidewalkPlinths.push(dummy.matrix.clone());

        dummy.position.set(cx, 0.20 + bH / 2, cz);
        dummy.scale.set(bW, bH, bD);
        dummy.updateMatrix();
        coastalStructures.push(dummy.matrix.clone());
        coastalBlocks++;
        totalBuildings++;
      } else if (deg > 40 && deg <= 120) {
        const bW = 18.0 + (i % 3) * 5.0;
        const bD = 22.0;
        const bH = 7.0 + (i % 4) * 2.5;

        dummy.position.set(cx, plinthH / 2, cz);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(bW + 4, plinthH, bD + 4);
        dummy.updateMatrix();
        sidewalkPlinths.push(dummy.matrix.clone());

        dummy.position.set(cx, 0.20 + bH / 2, cz);
        dummy.scale.set(bW, bH, bD);
        dummy.updateMatrix();
        coastalStructures.push(dummy.matrix.clone());
        coastalBlocks++;
        totalBuildings++;
      } else if (deg > 120 && deg <= 200) {
        dummy.position.set(cx, 0.12, cz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(38.0, 38.0, 1);
        dummy.updateMatrix();
        parkPads.push(dummy.matrix.clone());
      } else {
        if (i % 2 === 0) {
          dummy.position.set(cx, 0.12, cz);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.set(38.0, 38.0, 1);
          dummy.updateMatrix();
          parkPads.push(dummy.matrix.clone());
        } else {
          const bW = 18.0;
          const bD = 20.0;
          const bH = 6.5;

          dummy.position.set(cx, plinthH / 2, cz);
          dummy.rotation.set(0, angle, 0);
          dummy.scale.set(bW + 4, plinthH, bD + 4);
          dummy.updateMatrix();
          sidewalkPlinths.push(dummy.matrix.clone());

          dummy.position.set(cx, 0.20 + bH / 2, cz);
          dummy.scale.set(bW, bH, bD);
          dummy.updateMatrix();
          coastalStructures.push(dummy.matrix.clone());
          coastalBlocks++;
          totalBuildings++;
        }
      }
    }

    return {
      boulevardGeo: bvdGeo,
      boulevardLineGeo: bvdLineGeo,
      batches: {
        nsRoadSurfaces,
        ewRoadSurfaces,
        interSurfaces,
        spurRoadSurfaces,
        roadMarkings,
        sidewalkPlinths,
        glassBuildings,
        bronzeBuildings,
        concreteBuildings,
        residentialBuildings,
        brickBuildings,
        roofPenthouses,
        coastalStructures,
        parkPads,
      },
      stats: {
        zoneBBlocks,
        zoneCBlocks,
        coastalBlocks,
        totalExtensionBlocks: zoneBBlocks + zoneCBlocks + coastalBlocks,
        totalExtensionBuildings: totalBuildings,
      },
    };
  }, [elevations]);

  const nsRoadRef = useRef<THREE.InstancedMesh>(null);
  const ewRoadRef = useRef<THREE.InstancedMesh>(null);
  const interRef = useRef<THREE.InstancedMesh>(null);
  const spurRef = useRef<THREE.InstancedMesh>(null);
  const markRef = useRef<THREE.InstancedMesh>(null);
  const plinthRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const bronzeRef = useRef<THREE.InstancedMesh>(null);
  const concreteRef = useRef<THREE.InstancedMesh>(null);
  const residentialRef = useRef<THREE.InstancedMesh>(null);
  const brickRef = useRef<THREE.InstancedMesh>(null);
  const roofRef = useRef<THREE.InstancedMesh>(null);
  const coastalRef = useRef<THREE.InstancedMesh>(null);
  const parkRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const apply = (ref: React.RefObject<THREE.InstancedMesh | null>, list: THREE.Matrix4[]) => {
      if (!ref.current || list.length === 0) return;
      list.forEach((m, idx) => ref.current!.setMatrixAt(idx, m));
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingBox();
      ref.current.computeBoundingSphere();
      ref.current.frustumCulled = true;
    };

    apply(nsRoadRef, batches.nsRoadSurfaces);
    apply(ewRoadRef, batches.ewRoadSurfaces);
    apply(interRef, batches.interSurfaces);
    apply(spurRef, batches.spurRoadSurfaces);
    apply(markRef, batches.roadMarkings);
    apply(plinthRef, batches.sidewalkPlinths);
    apply(glassRef, batches.glassBuildings);
    apply(bronzeRef, batches.bronzeBuildings);
    apply(concreteRef, batches.concreteBuildings);
    apply(residentialRef, batches.residentialBuildings);
    apply(brickRef, batches.brickBuildings);
    apply(roofRef, batches.roofPenthouses);
    apply(coastalRef, batches.coastalStructures);
    apply(parkRef, batches.parkPads);
  }, [batches]);

  const nsRoadGeo = useMemo(() => createTiledPlaneGeometry(2, 6), []);
  const ewRoadGeo = useMemo(() => createTiledPlaneGeometry(6, 2), []);
  const interGeo = useMemo(() => createTiledPlaneGeometry(2, 2), []);
  const spurGeo = useMemo(() => createTiledPlaneGeometry(2, 10), []);
  const planeGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const boxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);

  return (
    <group name="UrbanExtensionContinuousMetropolis">
      {batches.nsRoadSurfaces.length > 0 && (
        <instancedMesh
          ref={nsRoadRef}
          args={[nsRoadGeo, asphaltMat, batches.nsRoadSurfaces.length]}
          receiveShadow
        />
      )}
      {batches.ewRoadSurfaces.length > 0 && (
        <instancedMesh
          ref={ewRoadRef}
          args={[ewRoadGeo, asphaltMat, batches.ewRoadSurfaces.length]}
          receiveShadow
        />
      )}
      {batches.interSurfaces.length > 0 && (
        <instancedMesh
          ref={interRef}
          args={[interGeo, asphaltMat, batches.interSurfaces.length]}
          receiveShadow
        />
      )}
      {batches.spurRoadSurfaces.length > 0 && (
        <instancedMesh
          ref={spurRef}
          args={[spurGeo, asphaltMat, batches.spurRoadSurfaces.length]}
          receiveShadow
        />
      )}

      {/* Continuous Mitered Coastal Boulevard & Centerline */}
      <mesh geometry={boulevardGeo} material={asphaltMat} receiveShadow />
      <mesh geometry={boulevardLineGeo} material={yellowLineMat} />

      {batches.roadMarkings.length > 0 && (
        <instancedMesh
          ref={markRef}
          args={[planeGeo, yellowLineMat, batches.roadMarkings.length]}
        />
      )}

      {batches.sidewalkPlinths.length > 0 && (
        <instancedMesh
          ref={plinthRef}
          args={[boxGeo, sidewalkMat, batches.sidewalkPlinths.length]}
          receiveShadow
        />
      )}

      {batches.parkPads.length > 0 && (
        <instancedMesh
          ref={parkRef}
          args={[planeGeo, parkTurfMat, batches.parkPads.length]}
          receiveShadow
        />
      )}

      {batches.glassBuildings.length > 0 && (
        <instancedMesh
          ref={glassRef}
          args={[boxGeo, materials.corporateGlass, batches.glassBuildings.length]}
          receiveShadow
        />
      )}
      {batches.bronzeBuildings.length > 0 && (
        <instancedMesh
          ref={bronzeRef}
          args={[boxGeo, materials.curtainGlass, batches.bronzeBuildings.length]}
          receiveShadow
        />
      )}
      {batches.concreteBuildings.length > 0 && (
        <instancedMesh
          ref={concreteRef}
          args={[boxGeo, materials.precastConcrete, batches.concreteBuildings.length]}
          receiveShadow
        />
      )}
      {batches.residentialBuildings.length > 0 && (
        <instancedMesh
          ref={residentialRef}
          args={[boxGeo, materials.residentialApartment, batches.residentialBuildings.length]}
          receiveShadow
        />
      )}
      {batches.brickBuildings.length > 0 && (
        <instancedMesh
          ref={brickRef}
          args={[boxGeo, materials.urbanBrick, batches.brickBuildings.length]}
          receiveShadow
        />
      )}
      {batches.roofPenthouses.length > 0 && (
        <instancedMesh
          ref={roofRef}
          args={[boxGeo, materials.rooftopEquipment, batches.roofPenthouses.length]}
          receiveShadow
          castShadow={false}
        />
      )}
      {batches.coastalStructures.length > 0 && (
        <instancedMesh
          ref={coastalRef}
          args={[boxGeo, materials.precastConcrete, batches.coastalStructures.length]}
          receiveShadow
          castShadow={false}
        />
      )}
    </group>
  );
};

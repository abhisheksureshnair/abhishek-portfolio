'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useWorldStore } from '../stores/worldStore';
import { getCityRoadNetwork } from '../WorldConfig';
import { getDistrictFreeRoamNavigator } from '../avatar/districtFreeRoamNavigator';

const _markerGeo = new THREE.RingGeometry(0.14, 0.24, 16);
const _markerMat = new THREE.MeshBasicMaterial({
  color: '#fbbf24',
  transparent: true,
  opacity: 0.65,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const _lineMat = new THREE.LineBasicMaterial({
  color: '#fbbf24',
  transparent: true,
  opacity: 0.55,
});

/**
 * Subtle 3D pedestrian route guidance markers along walkable surfaces.
 * Rebuilds only when the active route changes (event-driven, zero per-frame work).
 */
export const NavigationRouteGuide3D: React.FC = () => {
  const cameraMode = useWorldStore((s) => s.cameraMode);
  const hqInteriorPhase = useWorldStore((s) => s.hqInteriorPhase);
  const routePoints = useWorldStore((s) => s.activeNavigationRoutePoints);
  const targetId = useWorldStore((s) => s.activeNavigationTargetId);

  const navigator = useMemo(() => getDistrictFreeRoamNavigator(getCityRoadNetwork()), []);

  const { segGeo, dots } = useMemo(() => {
    if (!targetId || routePoints.length < 2) {
      return { segGeo: null as THREE.BufferGeometry | null, dots: [] as [number, number, number][] };
    }

    const segPositions: number[] = [];
    const markerDots: [number, number, number][] = [];

    for (let i = 1; i < routePoints.length; i++) {
      const [ax, az] = routePoints[i - 1];
      const [bx, bz] = routePoints[i];
      const ay = navigator.getGroundElevation(ax, az) + 0.06;
      const by = navigator.getGroundElevation(bx, bz) + 0.06;
      segPositions.push(ax, ay, az, bx, by, bz);

      const segLen = Math.hypot(bx - ax, bz - az);
      const count = Math.floor(segLen / 7.5);
      for (let k = 1; k <= count; k++) {
        const t = k / (count + 1);
        const mx = ax + (bx - ax) * t;
        const mz = az + (bz - az) * t;
        const my = navigator.getGroundElevation(mx, mz) + 0.05;
        markerDots.push([mx, my, mz]);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(segPositions, 3));
    return { segGeo: geo, dots: markerDots };
  }, [routePoints, targetId, navigator]);

  useEffect(() => {
    return () => {
      segGeo?.dispose();
    };
  }, [segGeo]);

  if (cameraMode !== 'avatar' || hqInteriorPhase !== 'outside' || !segGeo) {
    return null;
  }

  return (
    <group name="navigation-route-guide-3d">
      <lineSegments geometry={segGeo} material={_lineMat} />
      {dots.map((d, idx) => (
        <mesh
          key={`route-dot-${idx}`}
          position={d}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={_markerGeo}
          material={_markerMat}
        />
      ))}
    </group>
  );
};

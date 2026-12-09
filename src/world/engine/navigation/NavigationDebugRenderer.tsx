'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { NavMeshHelper } from '@recast-navigation/three';
import { Line } from '@react-three/drei';
import { useNavigationWorld } from './NavigationWorldProvider';
import { useWorldStore } from '../../stores/worldStore';

/**
 * Development-only Recast NavMesh & Portal Debug Visualizer.
 * Renders NavMesh polygons and building portal connections when showNavDebug is enabled.
 * Returns null with zero overhead when disabled.
 */
export const NavigationDebugRenderer: React.FC = () => {
  const showNavDebug = useWorldStore((s) => s.showNavDebug);
  const { engine } = useNavigationWorld();

  const helper = useMemo(() => {
    if (!showNavDebug || !engine) return null;
    const navMesh = engine.getNavMesh('exterior');
    if (!navMesh) return null;

    const mat = new THREE.MeshBasicMaterial({
      color: '#22c55e',
      wireframe: true,
      transparent: true,
      opacity: 0.4,
    });
    const h = new NavMeshHelper(navMesh, { navMeshMaterial: mat });
    h.position.y = 0.03;
    return h;
  }, [showNavDebug, engine]);

  useEffect(() => {
    return () => {
      if (helper) {
        helper.navMeshGeometry.dispose();
        helper.navMeshMaterial.dispose();
      }
    };
  }, [helper]);

  const portals = useMemo(() => {
    if (!showNavDebug || !engine) return [];
    return engine.getPortals().filter((p) => p.hasInterior);
  }, [showNavDebug, engine]);

  if (!showNavDebug) return null;

  return (
    <group name="recast-navmesh-debug">
      {helper && <primitive object={helper} />}
      {portals.map((p) => (
        <Line
          key={p.id}
          points={[
            [p.exteriorApproach[0], p.exteriorApproach[1] + 0.35, p.exteriorApproach[2]],
            [p.interiorEntry[0], p.interiorEntry[1] + 0.35, p.interiorEntry[2]],
          ]}
          color="#f59e0b"
          lineWidth={2}
        />
      ))}
    </group>
  );
};

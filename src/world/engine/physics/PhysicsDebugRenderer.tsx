'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhysicsWorld } from './PhysicsWorldProvider';
import { COLLISION_LAYERS } from './CollisionLayers';
import { useWorldStore } from '../../stores/worldStore';
import { avatarGameplayState } from '../../avatar/avatarGameplayState';
import { buildWorldCollisionDescriptors } from './ColliderFactory';

function getLayerColor(layer: number): string {
  switch (layer) {
    case COLLISION_LAYERS.STATIC_GROUND:
      return '#10b981';
    case COLLISION_LAYERS.STATIC_EXTERIOR:
      return '#22d3ee';
    case COLLISION_LAYERS.STATIC_HQ_INTERIOR:
      return '#f59e0b';
    case COLLISION_LAYERS.STATIC_SKILLS_INTERIOR:
      return '#a855f7';
    default:
      return '#94a3b8';
  }
}

/**
 * Development-only 3D Physics Debug Renderer.
 * Renders wireframe bounds for static colliders and the player character capsule.
 * Returns null with zero overhead when disabled.
 */
export const PhysicsDebugRenderer: React.FC = () => {
  const showPhysicsDebug = useWorldStore((s) => s.showPhysicsDebug);
  const { engine } = usePhysicsWorld();
  const capsuleRef = useRef<THREE.Mesh>(null);

  const descriptors = useMemo(() => {
    if (!showPhysicsDebug) return [];
    return engine ? engine.getAllDescriptors() : buildWorldCollisionDescriptors();
  }, [showPhysicsDebug, engine]);

  useFrame(() => {
    if (!showPhysicsDebug || !capsuleRef.current) return;
    capsuleRef.current.position.set(
      avatarGameplayState.posX,
      avatarGameplayState.posY + 0.875,
      avatarGameplayState.posZ
    );
  });

  if (!showPhysicsDebug) return null;

  return (
    <group name="physics-debug-overlay">
      {/* Player Character Capsule (radius 0.35, total height 1.75m) */}
      <mesh ref={capsuleRef}>
        <capsuleGeometry args={[0.35, 1.05, 6, 12]} />
        <meshBasicMaterial color="#fde047" wireframe transparent opacity={0.85} />
      </mesh>

      {/* Static World Colliders */}
      {descriptors.map((desc) => {
        if (desc.zone === 'ground') return null; // skip 170x170m ground slab clutter
        const color = getLayerColor(desc.layer);
        if (desc.shape.type === 'box') {
          const [hx, hy, hz] = desc.shape.halfExtents ?? [0.5, 0.5, 0.5];
          return (
            <mesh key={desc.id} position={desc.position}>
              <boxGeometry args={[hx * 2, hy * 2, hz * 2]} />
              <meshBasicMaterial color={color} wireframe transparent opacity={0.45} />
            </mesh>
          );
        }
        if (desc.shape.type === 'cylinder') {
          const r = desc.shape.radius ?? 0.5;
          const hh = desc.shape.halfHeight ?? 1.0;
          return (
            <mesh key={desc.id} position={desc.position}>
              <cylinderGeometry args={[r, r, hh * 2, 16]} />
              <meshBasicMaterial color={color} wireframe transparent opacity={0.45} />
            </mesh>
          );
        }
        return null;
      })}
    </group>
  );
};

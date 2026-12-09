'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { VFXInstancePool } from './VFXInstancePool';
import { sharedAssetCache } from '../assets/AssetCache';

interface VFXFallbackRendererProps {
  pool: VFXInstancePool;
  enabled: boolean;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Single-draw-call Three.js Points renderer for the bounded VFXInstancePool.
 * Uses pre-allocated BufferAttributes and zero per-frame allocations.
 */
export const VFXFallbackRenderer: React.FC<VFXFallbackRendererProps> = ({
  pool,
  enabled,
}) => {
  const { camera } = useThree();
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pool.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(pool.colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    return geo;
  }, [pool]);

  const material = useMemo(() => {
    return sharedAssetCache.getOrCreateMaterial('vfx:soft-points', () => {
      const sprite = sharedAssetCache.getOrCreateTexture('vfx:soft-sprite', createSoftParticleTexture);
      return new THREE.PointsMaterial({
        size: 0.24,
        map: sprite,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });
    });
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    if (!enabled) return;
    pool.update(delta, camera.position.x, camera.position.z);

    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = geometry.getAttribute('color') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  });

  if (!enabled) return null;

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      name="vfx-particle-pool"
    />
  );
};

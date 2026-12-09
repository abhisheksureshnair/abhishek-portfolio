'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { VFXInstancePool } from './VFXInstancePool';
import { EffekseerEngine } from './EffekseerEngine';
import { VFXFallbackRenderer } from './VFXFallbackRenderer';
import { vfxEventBus } from './VFXEventBus';
import { VFX_ASSET_MANIFEST } from './VFXAssetRegistry';
import { useWorldStore, worldStore } from '../../stores/worldStore';
import { getCoastlineRadius } from '../../island/islandCoastline';

/**
 * Single VFX context per active 3D World instance (/world only).
 * Coordinates EffekseerEngine (when available), bounded VFXInstancePool,
 * environmental emitters (fountains, coastline, atmosphere), and gameplay events.
 */
export const VFXWorldProvider: React.FC = () => {
  const { gl, camera } = useThree();
  const effectiveQuality = useWorldStore((s) => s.effectiveQuality);
  const vfxEnabled = useWorldStore((s) => s.vfxEnabled);

  const pool = useMemo(() => new VFXInstancePool(750), []);
  const effekseerRef = useRef<EffekseerEngine | null>(null);
  const usingEffekseerRef = useRef<boolean>(false);
  const telemetryAccumRef = useRef<number>(0);

  // Sync quality & reduced-motion preference
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    pool.setQuality(effectiveQuality, Boolean(reduced));
  }, [pool, effectiveQuality]);

  // Initialize Effekseer (or clean fallback) + register bounded environmental emitters
  useEffect(() => {
    if (!vfxEnabled) {
      pool.clear();
      worldStore.getState().setVfxTelemetry({
        backend: 'disabled',
        status: 'idle',
        activeEmitters: 0,
        activeParticles: 0,
      });
      return;
    }

    let cancelled = false;
    const effekseer = new EffekseerEngine();
    effekseerRef.current = effekseer;

    effekseer.tryInit(gl).then((ok) => {
      if (cancelled) {
        effekseer.dispose();
        return;
      }
      usingEffekseerRef.current = ok;
      worldStore.getState().setVfxTelemetry({
        backend: ok ? 'effekseer' : 'three-points',
        status: ok ? 'ready' : 'fallback',
        quality: worldStore.getState().effectiveQuality,
        effekseerInitMs: effekseer.getInitMs(),
        loadedEffects: VFX_ASSET_MANIFEST.length,
      });
    });

    // 1. Fountain Emitters (Civic Plaza, HQ Reflecting Pool, AI Research Pool)
    pool.registerEmitter({
      id: 'fountain-civic-plaza',
      category: 'fountain',
      position: [-40.0, 0.72, -40.0],
      ratePerSecond: 26,
      maxDistance: 45,
      priority: 3,
      color: [0.65, 0.9, 1.0],
      velocityBase: [0, 3.2, 0],
      velocitySpread: [1.4, 1.0, 1.4],
      lifetimeSec: 0.9,
      size: 0.22,
      gravity: -7.5,
      minQuality: 'low',
    });
    pool.registerEmitter({
      id: 'fountain-hq-pool',
      category: 'fountain',
      position: [-7.7, 0.35, 9.8],
      ratePerSecond: 10,
      maxDistance: 28,
      priority: 3,
      color: [0.55, 0.88, 1.0],
      velocityBase: [0, 1.2, 0],
      velocitySpread: [0.8, 0.5, 0.8],
      lifetimeSec: 0.85,
      size: 0.18,
      gravity: -3.5,
      minQuality: 'medium',
    });
    pool.registerEmitter({
      id: 'fountain-ai-pool',
      category: 'fountain',
      position: [-6.8, 0.35, 31.0],
      ratePerSecond: 12,
      maxDistance: 32,
      priority: 3,
      color: [0.22, 0.85, 0.98],
      velocityBase: [0, 1.4, 0],
      velocitySpread: [0.9, 0.5, 0.9],
      lifetimeSec: 0.9,
      size: 0.18,
      gravity: -2.0,
      minQuality: 'medium',
    });

    // 2. Coastal Sea Spray Emitters (distance-culled, active only near shoreline)
    const coastAngles = [0.25, 1.5, 2.75, 4.3];
    coastAngles.forEach((theta, idx) => {
      const r = getCoastlineRadius(theta) - 2.0;
      pool.registerEmitter({
        id: `coastal-spray-${idx}`,
        category: 'coastal',
        position: [Math.cos(theta) * r, -0.4, Math.sin(theta) * r],
        ratePerSecond: 14,
        maxDistance: 140,
        priority: 1,
        color: [0.85, 0.95, 1.0],
        velocityBase: [0, 1.6, 0],
        velocitySpread: [2.2, 0.8, 2.2],
        lifetimeSec: 1.1,
        size: 0.28,
        gravity: -2.5,
        minQuality: 'medium',
      });
    });

    // 3. Atmospheric Pollen / Dust (high quality only, near Civic Plaza)
    pool.registerEmitter({
      id: 'atmosphere-plaza-pollen',
      category: 'atmosphere',
      position: [-40.0, 1.8, -40.0],
      ratePerSecond: 8,
      maxDistance: 36,
      priority: 0,
      color: [1.0, 0.95, 0.72],
      velocityBase: [0.35, 0.15, 0.2],
      velocitySpread: [4.0, 0.6, 4.0],
      lifetimeSec: 2.2,
      size: 0.14,
      gravity: 0.05,
      minQuality: 'high',
    });

    // 4. Event-Driven Gameplay Bursts (Sprint Dust, Landing, Building/Exhibit Activation)
    const unsub = vfxEventBus.subscribe((ev) => {
      if (ev.type === 'PlayerFootstep' && ev.surface === 'exterior') {
        pool.spawnBurst(
          ev.position,
          4,
          [0.72, 0.7, 0.66],
          [0, 0.65, 0],
          [0.8, 0.3, 0.8],
          0.45,
          -2.0,
          6
        );
      } else if (ev.type === 'PlayerLanding') {
        pool.spawnBurst(
          ev.position,
          8,
          [0.75, 0.73, 0.68],
          [0, 0.9, 0],
          [1.6, 0.4, 1.6],
          0.55,
          -3.0,
          7
        );
      } else if (
        ev.type === 'BuildingInteraction' ||
        ev.type === 'ExhibitActivated' ||
        ev.type === 'DestinationReached'
      ) {
        const col: [number, number, number] =
          ev.type === 'DestinationReached' ? [0.2, 0.95, 0.55] : [0.22, 0.82, 0.98];
        pool.spawnBurst(ev.position, 18, col, [0, 2.2, 0], [2.4, 1.4, 2.4], 0.9, -2.5, 9);
      }
    });

    return () => {
      cancelled = true;
      unsub();
      pool.clear();
      effekseer.dispose();
      effekseerRef.current = null;
      usingEffekseerRef.current = false;
    };
  }, [gl, pool, vfxEnabled]);

  useFrame((_, delta) => {
    if (!vfxEnabled) return;

    if (usingEffekseerRef.current && effekseerRef.current) {
      effekseerRef.current.renderFrame(gl, camera, delta);
    }

    telemetryAccumRef.current += delta;
    if (telemetryAccumRef.current >= 1.0) {
      telemetryAccumRef.current = 0;
      const s = pool.getStats();
      worldStore.getState().setVfxTelemetry({
        backend: usingEffekseerRef.current ? 'effekseer' : 'three-points',
        quality: worldStore.getState().effectiveQuality,
        activeEmitters: s.activeEmitters,
        activeParticles: s.activeParticles,
        maxParticles: s.maxParticles,
        poolUtilizationPct: s.utilizationPct,
      });
    }
  });

  return <VFXFallbackRenderer pool={pool} enabled={vfxEnabled} />;
};

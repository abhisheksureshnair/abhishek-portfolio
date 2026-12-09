import React, { useEffect, useRef, useState } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { useWorldStore, worldStore } from '../stores/worldStore';
import { Activity, Minimize2, Maximize2 } from 'lucide-react';
import { sharedAssetCache } from '../engine/assets/AssetCache';
import { getMeshoptStatus } from '../engine/assets/MeshoptConfig';
import { WORLD_ASSET_MANIFEST } from '../engine/assets/AssetManifest';

/**
 * In-Canvas Three.js Telemetry Collector
 * Samples renderer info at 4Hz (every 250ms) to avoid React re-renders.
 */
export const PerformanceMetricsCollector: React.FC = () => {
  const { gl } = useThree();
  const frameCountRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const sustainedLowFpsRef = useRef<number>(0);
  const sustainedHighFpsRef = useRef<number>(0);
  const lastQualityChangeTimeRef = useRef<number>(0);

  useFrame(() => {
    frameCountRef.current += 1;
    const now = performance.now();
    if (lastTimeRef.current === 0) {
      lastTimeRef.current = now;
      lastQualityChangeTimeRef.current = now;
      return;
    }
    const elapsed = now - lastTimeRef.current;

    // Sample every 1000ms (1Hz) to avoid waking worldStore subscribers on every frame
    if (elapsed >= 1000) {
      const fps = Math.round((frameCountRef.current * 1000) / elapsed);
      const frameTimeMs = parseFloat((elapsed / frameCountRef.current).toFixed(1));

      // Extract WebGL memory usage if available
      let memoryMB = 0;
      if (typeof window !== 'undefined' && (performance as any).memory) {
        memoryMB = Math.round(
          (performance as any).memory.usedJSHeapSize / (1024 * 1024)
        );
      }

      const currentState = worldStore.getState();

      // Adaptive Graphics Quality logic for 'auto' profile
      if (currentState.qualityProfile === 'auto') {
        const timeSinceChange = now - lastQualityChangeTimeRef.current;
        if (fps < 38) {
          sustainedLowFpsRef.current += elapsed;
          sustainedHighFpsRef.current = 0;
        } else if (fps >= 55) {
          sustainedHighFpsRef.current += elapsed;
          sustainedLowFpsRef.current = 0;
        } else {
          sustainedLowFpsRef.current = Math.max(0, sustainedLowFpsRef.current - elapsed * 0.5);
          sustainedHighFpsRef.current = Math.max(0, sustainedHighFpsRef.current - elapsed * 0.5);
        }

        // Stepping down on sustained low framerate (> 3.0s)
        if (sustainedLowFpsRef.current >= 3000 && timeSinceChange >= 5000) {
          if (currentState.effectiveQuality === 'high') {
            worldStore.getState().setEffectiveQuality('medium');
            lastQualityChangeTimeRef.current = now;
            sustainedLowFpsRef.current = 0;
          } else if (currentState.effectiveQuality === 'medium') {
            worldStore.getState().setEffectiveQuality('low');
            lastQualityChangeTimeRef.current = now;
            sustainedLowFpsRef.current = 0;
          }
        }

        // Stepping up on sustained high framerate (> 6.0s)
        if (sustainedHighFpsRef.current >= 6000 && timeSinceChange >= 5000) {
          if (currentState.effectiveQuality === 'low') {
            worldStore.getState().setEffectiveQuality('medium');
            lastQualityChangeTimeRef.current = now;
            sustainedHighFpsRef.current = 0;
          } else if (currentState.effectiveQuality === 'medium') {
            worldStore.getState().setEffectiveQuality('high');
            lastQualityChangeTimeRef.current = now;
            sustainedHighFpsRef.current = 0;
          }
        }
      }

      worldStore.getState().setPerformanceStats({
        fps,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        memoryMB,
        frameTimeMs,
      });

      const cacheStats = sharedAssetCache.getStats();
      const meshopt = getMeshoptStatus();
      worldStore.getState().setAssetTelemetry({
        loadedAssets: WORLD_ASSET_MANIFEST.length,
        sharedGeometries: cacheStats.geometries,
        sharedMaterials: cacheStats.materials,
        sharedTextures: cacheStats.textures,
        meshoptReady: meshopt.ready,
        meshoptDecodeMs: meshopt.initMs,
      });

      frameCountRef.current = 0;
      lastTimeRef.current = now;
    }
  });

  return null;
};

/**
 * 2D HUD Performance Monitor Widget
 */
export const PerformanceMonitorHUD: React.FC = () => {
  const stats = useWorldStore((s) => s.performanceStats);
  const show = useWorldStore((s) => s.showPerfMonitor);
  const toggle = useWorldStore((s) => s.togglePerfMonitor);
  const qualityProfile = useWorldStore((s) => s.qualityProfile);
  const effectiveQuality = useWorldStore((s) => s.effectiveQuality);
  const hqInteriorPhase = useWorldStore((s) => s.hqInteriorPhase);
  const physicsTelemetry = useWorldStore((s) => s.physicsTelemetry);
  const showPhysicsDebug = useWorldStore((s) => s.showPhysicsDebug);
  const togglePhysicsDebug = useWorldStore((s) => s.togglePhysicsDebug);
  const togglePhysicsBackend = useWorldStore((s) => s.togglePhysicsBackend);
  const navigationTelemetry = useWorldStore((s) => s.navigationTelemetry);
  const showNavDebug = useWorldStore((s) => s.showNavDebug);
  const toggleNavDebug = useWorldStore((s) => s.toggleNavDebug);
  const characterTelemetry = useWorldStore((s) => s.characterTelemetry);
  const assetTelemetry = useWorldStore((s) => s.assetTelemetry);
  const terrainTelemetry = useWorldStore((s) => s.terrainTelemetry);
  const vfxTelemetry = useWorldStore((s) => s.vfxTelemetry);
  const vfxEnabled = useWorldStore((s) => s.vfxEnabled);
  const toggleVfxEnabled = useWorldStore((s) => s.toggleVfxEnabled);
  const streamingTelemetry = useWorldStore((s) => s.streamingTelemetry);
  const [isMinimized, setIsMinimized] = useState<boolean>(
    () => process.env.NODE_ENV === 'production'
  );

  // Auto-hide telemetry on narrow/mobile viewports by default and on resize so 3D viewport stays unobstructed
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      if (window.innerWidth < 768) {
        worldStore.getState().setShowPerfMonitor(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-collapse telemetry inside HQ so spatial panels stay unobstructed
  useEffect(() => {
    if (hqInteriorPhase === 'inside') {
      setIsMinimized(true);
    } else if (hqInteriorPhase === 'outside') {
      setIsMinimized(false);
    }
  }, [hqInteriorPhase]);

  if (!show) return null;

  const fpsColor =
    stats.fps >= 55
      ? 'text-emerald-400'
      : stats.fps >= 30
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <aside
      aria-label="3D Engine Performance Diagnostics"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 font-mono text-xs select-none max-w-[calc(100vw-32px)]"
    >
      <div className="bg-zinc-950/90 backdrop-blur-md border border-white/10 rounded-2xl p-3 shadow-2xl shadow-black/60 text-zinc-300 w-60 sm:w-64 max-h-[calc(100vh-320px)] overflow-y-auto transition-all">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="font-bold text-white text-[11px] tracking-wider uppercase">
              Engine Telemetry
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              aria-label={isMinimized ? 'Expand Telemetry' : 'Minimize Telemetry'}
              className="p-1 hover:bg-white/10 rounded text-zinc-400 hover:text-white"
            >
              {isMinimized ? (
                <Maximize2 className="w-3 h-3" />
              ) : (
                <Minimize2 className="w-3 h-3" />
              )}
            </button>
            <button
              onClick={toggle}
              aria-label="Close Telemetry"
              className="p-1 hover:bg-white/10 rounded text-zinc-400 hover:text-white text-[10px]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Primary Metrics */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div className="bg-black/40 rounded-xl p-2 border border-white/5">
            <div className="text-[10px] text-zinc-400 uppercase tracking-tight">
              Framerate
            </div>
            <div className={`text-xl font-black ${fpsColor}`}>
              {stats.fps}{' '}
              <span className="text-[10px] font-normal text-zinc-500">FPS</span>
            </div>
          </div>
          <div className="bg-black/40 rounded-xl p-2 border border-white/5">
            <div className="text-[10px] text-zinc-400 uppercase tracking-tight">
              Frametime
            </div>
            <div className="text-xl font-black text-cyan-300">
              {stats.frameTimeMs}{' '}
              <span className="text-[10px] font-normal text-zinc-500">ms</span>
            </div>
          </div>
        </div>

        {/* Extended Stats */}
        {!isMinimized && (
          <div className="space-y-1.5 pt-1 text-[11px]">
            <div className="flex justify-between items-center text-zinc-400">
              <span>Quality Tier:</span>
              <span className="font-bold text-cyan-300">
                {qualityProfile === 'auto'
                  ? `AUTO (${effectiveQuality.toUpperCase()})`
                  : qualityProfile.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between items-center text-zinc-400">
              <span>Draw Calls:</span>
              <span className="font-bold text-emerald-300">
                {stats.drawCalls}
              </span>
            </div>
            <div className="flex justify-between items-center text-zinc-400">
              <span>Triangles:</span>
              <span className="font-bold text-zinc-200">
                {stats.triangles.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between items-center text-zinc-400">
              <span>Geometries:</span>
              <span className="font-bold text-zinc-200">{stats.geometries}</span>
            </div>
            <div className="flex justify-between items-center text-zinc-400">
              <span>Textures:</span>
              <span className="font-bold text-zinc-200">{stats.textures}</span>
            </div>
            {stats.memoryMB > 0 && (
              <div className="flex justify-between items-center text-zinc-400">
                <span>JS Heap:</span>
                <span className="font-bold text-amber-300">
                  {stats.memoryMB} MB
                </span>
              </div>
            )}
            <div className="flex justify-between items-center text-zinc-400 pt-1 border-t border-white/10">
              <span>Physics:</span>
              <span className="font-bold text-cyan-300">
                {physicsTelemetry.backend.toUpperCase()} ({physicsTelemetry.bodyCount} bodies)
              </span>
            </div>
            {physicsTelemetry.wasmInitMs > 0 && (
              <div className="flex justify-between items-center text-zinc-400">
                <span>WASM Init:</span>
                <span className="font-bold text-zinc-200">{physicsTelemetry.wasmInitMs} ms</span>
              </div>
            )}
            <div className="flex justify-between items-center text-zinc-400 pt-1 border-t border-white/10">
              <span>Navigation:</span>
              <span className="font-bold text-emerald-300">
                {navigationTelemetry.backend.toUpperCase()} ({navigationTelemetry.polygonCount} polys)
              </span>
            </div>
            {navigationTelemetry.navMeshGenMs > 0 && (
              <div className="flex justify-between items-center text-zinc-400">
                <span>NavMesh Gen:</span>
                <span className="font-bold text-zinc-200">
                  {navigationTelemetry.navMeshGenMs} ms (Q: {navigationTelemetry.queryCount})
                </span>
              </div>
            )}
            {process.env.NODE_ENV !== 'production' && (
              <>
                <div className="flex justify-between items-center text-zinc-400 pt-1 border-t border-white/10">
                  <span>Character:</span>
                  <span className="font-bold text-amber-300">
                    {characterTelemetry.activeState.toUpperCase()} ({characterTelemetry.activeClip} ×{characterTelemetry.playbackSpeed})
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Animated NPCs:</span>
                  <span className="font-bold text-zinc-200">
                    {characterTelemetry.animatedCount} ({characterTelemetry.updateMs} ms)
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Asset Cache:</span>
                  <span className="font-bold text-zinc-200">
                    {assetTelemetry.sharedGeometries}G / {assetTelemetry.sharedMaterials}M ({assetTelemetry.meshoptReady ? 'Meshopt' : 'Raw'})
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Terrain:</span>
                  <span className="font-bold text-emerald-300">
                    {terrainTelemetry.chunkCount} chunks ({terrainTelemetry.triangleCount.toLocaleString()} tris, {terrainTelemetry.vegetationInstances} veg)
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>VFX:</span>
                  <span className="font-bold text-cyan-300">
                    {vfxTelemetry.backend.toUpperCase()} ({vfxTelemetry.activeParticles}/{vfxTelemetry.maxParticles}, {vfxTelemetry.activeEmitters} em)
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Chunks:</span>
                  <span className="font-bold text-indigo-300">
                    {streamingTelemetry.loadedChunks}/{streamingTelemetry.totalChunks} ({streamingTelemetry.currentChunkId})
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Region:</span>
                  <span className="font-bold text-zinc-200">
                    {streamingTelemetry.currentRegion} (Playable: {streamingTelemetry.activePlayableBlocks} blocks)
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Streamed Bodies:</span>
                  <span className="font-bold text-emerald-300">
                    {streamingTelemetry.streamedPhysicsBodies} ({streamingTelemetry.streamingUpdateMs} ms)
                  </span>
                </div>
              </>
            )}
            {process.env.NODE_ENV !== 'production' && (
              <div className="space-y-1.5 pt-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={togglePhysicsDebug}
                    className={`flex-1 px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                      showPhysicsDebug
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {showPhysicsDebug ? 'Hide Colliders' : 'Show Colliders'}
                  </button>
                  <button
                    onClick={togglePhysicsBackend}
                    className="px-2 py-1 rounded text-[10px] font-bold bg-white/5 border border-white/10 text-zinc-300 hover:bg-white/10"
                  >
                    {physicsTelemetry.backend === 'jolt' ? 'Legacy Phys' : 'Jolt Phys'}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={toggleNavDebug}
                    className={`flex-1 px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                      showNavDebug
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {showNavDebug ? 'Hide NavMesh' : 'Show NavMesh'}
                  </button>
                  <button
                    onClick={toggleVfxEnabled}
                    className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                      vfxEnabled
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {vfxEnabled ? 'VFX: ON' : 'VFX: OFF'}
                  </button>
                </div>
              </div>
            )}
            <div className="mt-2 pt-2 border-t border-white/10 text-[9px] text-zinc-400 leading-tight">
              Phase 4.0.12 Engine Telemetry
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};


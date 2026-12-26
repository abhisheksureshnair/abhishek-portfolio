'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from './camera/CinematicCameraRig';
import { KingdomAtmosphere } from './environment/KingdomAtmosphere';
import { GatewayHeroIsland } from './islands/GatewayHeroIsland';
import { OriginsAcademyIsland } from './islands/OriginsAcademyIsland';
import { ExperienceCitadelIsland } from './islands/ExperienceCitadelIsland';
import { KnowledgeIsles } from './islands/KnowledgeIsles';
import { KingdomBlockoutIslands } from './islands/KingdomBlockoutIslands';
import { loadStoryGlb } from './islands/useStoryGlb';
import { createKingdomTextureSet } from './materials/kingdomTextures';
import { createKingdomPbrSet } from './materials/kingdomPbrMaterials';
import { storyStore } from './state/storyStore';
import type { QualityTier } from './types/kingdom.types';

interface FloatingKingdomCanvasProps {
  quality: QualityTier;
}

/**
 * Lightweight scene readiness signal & periodic renderer telemetry sampler.
 * Updates storyStore (never React state) so profiling adds zero re-renders.
 */
const SceneLifecycleProbe: React.FC = () => {
  const frameCount = useRef(0);
  const accumTime = useRef(0);
  const frameTimesMs = useRef<number[]>([]);

  useFrame((state, rawDelta) => {
    const dtMs = Math.min(Math.max(rawDelta, 0), 0.25) * 1000;
    frameCount.current += 1;
    accumTime.current += dtMs / 1000;
    frameTimesMs.current.push(dtMs);
    if (frameTimesMs.current.length > 240) frameTimesMs.current.shift();

    if (accumTime.current >= 0.5) {
      const gl = state.gl;
      const fps = Math.round(frameCount.current / accumTime.current);
      const stats = {
        fps,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      };
      storyStore.setPerfStats(stats);

      if (typeof window !== 'undefined' && (process.env.NODE_ENV === 'development' || window.location.search.includes('perf=1'))) {
        const sorted = [...frameTimesMs.current].sort((a, b) => a - b);
        const n = sorted.length;
        const medianMs = n > 0 ? sorted[Math.floor(n * 0.5)] : 0;
        const p95Ms = n > 0 ? sorted[Math.min(n - 1, Math.floor(n * 0.95))] : 0;
        const p99Ms = n > 0 ? sorted[Math.min(n - 1, Math.floor(n * 0.99))] : 0;
        const maxMs = n > 0 ? sorted[n - 1] : 0;
        (window as Window & { __STORY_PERF__?: unknown }).__STORY_PERF__ = {
          ...stats,
          samples: n,
          medianFps: medianMs > 0 ? Math.round(1000 / medianMs) : 0,
          p95FrameMs: Number(p95Ms.toFixed(1)),
          low1PctFps: p99Ms > 0 ? Math.round(1000 / p99Ms) : 0,
          maxFrameMs: Number(maxMs.toFixed(1)),
        };
      }

      frameCount.current = 0;
      accumTime.current = 0;
    }
  });

  useEffect(() => {
    return () => {
      storyStore.setSceneReady(false);
    };
  }, []);

  return null;
};

/**
 * Asset-readiness-aware distance visibility wrapper with hysteresis.
 * Keeps distant chapters visible until all chapter GLBs are loaded and
 * shaders are pre-compiled on GPU, preventing mid-scroll compilation stalls.
 */
const DistanceCulledChapter: React.FC<{
  anchor: readonly [number, number, number];
  showDist: number;
  hideDist: number;
  prewarmed: boolean;
  children: React.ReactNode;
}> = ({ anchor, showDist, hideDist, prewarmed, children }) => {
  const groupRef = useRef<THREE.Group>(null);
  const anchorVec = useMemo(() => new THREE.Vector3(anchor[0], anchor[1], anchor[2]), [anchor]);
  const visibleRef = useRef(true);

  useFrame(({ camera }) => {
    if (!groupRef.current || !prewarmed) return;
    const d = camera.position.distanceTo(anchorVec);
    if (visibleRef.current && d > hideDist) {
      visibleRef.current = false;
      groupRef.current.visible = false;
    } else if (!visibleRef.current && d < showDist) {
      visibleRef.current = true;
      groupRef.current.visible = true;
    }
  });

  return <group ref={groupRef}>{children}</group>;
};

const KingdomWorldContent: React.FC<{ quality: QualityTier }> = ({ quality }) => {
  const textures = useMemo(() => createKingdomTextureSet(), []);
  const pbr = useMemo(() => createKingdomPbrSet(), []);
  const { gl, scene, camera } = useThree();
  const [chaptersPrewarmed, setChaptersPrewarmed] = useState(false);
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const hideOtherIslands = search.includes('isolate=ch1');

  useEffect(() => {
    let active = true;
    Promise.all([
      loadStoryGlb('/story/models/vegetation-library-v2.glb'),
      loadStoryGlb('/story/models/origins-academy-village.glb'),
      loadStoryGlb('/story/models/experience-citadel.glb'),
      loadStoryGlb('/story/models/knowledge-isles.glb'),
    ])
      .then(() => {
        if (!active) return;
        // Allow mounted GLBs 2 animation frames to settle, then pre-compile all
        // shader variants once up front so forward/reverse scrolling never stalls.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!active) return;
            gl.compile(scene, camera);
            setChaptersPrewarmed(true);
          });
        });
      })
      .catch(() => {
        if (active) setChaptersPrewarmed(true);
      });

    return () => {
      active = false;
      textures.dispose();
      pbr.dispose();
    };
  }, [textures, pbr, gl, scene, camera]);

  return (
    <>
      <SceneLifecycleProbe />
      <CinematicCameraRig />
      <KingdomAtmosphere quality={quality} />
      <GatewayHeroIsland quality={quality} textures={textures} pbr={pbr} />
      {!hideOtherIslands && (
        <>
          <OriginsAcademyIsland />
          <ExperienceCitadelIsland />
          <DistanceCulledChapter anchor={[-26, 26, -168]} showDist={170} hideDist={188} prewarmed={chaptersPrewarmed}>
            <KnowledgeIsles />
          </DistanceCulledChapter>
          <KingdomBlockoutIslands quality={quality} textures={textures} prewarmed={chaptersPrewarmed} />
        </>
      )}
    </>
  );
};

export const FloatingKingdomCanvas: React.FC<FloatingKingdomCanvasProps> = ({ quality }) => {
  const dpr: [number, number] =
    quality === 'low' ? [1, 1.0] : quality === 'medium' ? [1, 1.25] : [1, 1.5];
  const disableShadows = typeof window !== 'undefined' && window.location.search.includes('noshadow=1');

  return (
    <Canvas
      style={{ width: '100%', height: '100%', display: 'block' }}
      shadows={quality !== 'low' && !disableShadows}
      dpr={dpr}
      camera={{ fov: 46, near: 0.4, far: 920, position: [0, 7.2, 58] }}
      gl={{
        antialias: quality !== 'low',
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      onCreated={({ gl }) => {
        // Ensure clean WebGL context loss handling without crashing the page
        const canvas = gl.domElement;
        const onContextLost = (e: Event) => {
          e.preventDefault();
        };
        canvas.addEventListener('webglcontextlost', onContextLost, false);
      }}
      aria-label="The Floating Kingdom — Cinematic 3D Story Scene"
    >
      <KingdomWorldContent quality={quality} />
    </Canvas>
  );
};

'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicCameraRig } from './camera/CinematicCameraRig';
import { KingdomAtmosphere } from './environment/KingdomAtmosphere';
import { GatewayHeroIsland } from './islands/GatewayHeroIsland';
import { OriginsAcademyIsland } from './islands/OriginsAcademyIsland';
import { ExperienceCitadelIsland } from './islands/ExperienceCitadelIsland';
import { KnowledgeIsles } from './islands/KnowledgeIsles';
import { KingdomBlockoutIslands } from './islands/KingdomBlockoutIslands';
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
  const markedReady = useRef(false);

  useFrame((state, rawDelta) => {
    if (!markedReady.current) {
      markedReady.current = true;
      storyStore.setSceneReady(true);
    }

    frameCount.current += 1;
    accumTime.current += Math.min(Math.max(rawDelta, 0), 0.25);

    if (accumTime.current >= 1.0) {
      const gl = state.gl;
      const fps = Math.round(frameCount.current / accumTime.current);
      storyStore.setPerfStats({
        fps,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      });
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

const KingdomWorldContent: React.FC<{ quality: QualityTier }> = ({ quality }) => {
  const textures = useMemo(() => createKingdomTextureSet(), []);
  const pbr = useMemo(() => createKingdomPbrSet(), []);

  useEffect(() => {
    return () => {
      textures.dispose();
      pbr.dispose();
    };
  }, [textures, pbr]);

  return (
    <>
      <SceneLifecycleProbe />
      <CinematicCameraRig />
      <KingdomAtmosphere quality={quality} />
      <GatewayHeroIsland quality={quality} textures={textures} pbr={pbr} />
      <OriginsAcademyIsland />
      <ExperienceCitadelIsland />
      <KnowledgeIsles />
      <KingdomBlockoutIslands quality={quality} textures={textures} />
    </>
  );
};

export const FloatingKingdomCanvas: React.FC<FloatingKingdomCanvasProps> = ({ quality }) => {
  const dpr: [number, number] =
    quality === 'low' ? [1, 1.0] : quality === 'medium' ? [1, 1.25] : [1, 1.5];

  return (
    <Canvas
      style={{ width: '100%', height: '100%', display: 'block' }}
      shadows={quality !== 'low'}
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

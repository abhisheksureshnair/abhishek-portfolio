'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CinematicScrollMetrics } from '@/story/hooks/useCinematicProgress';
import { EnvironmentQuality } from '@/story/hooks/useEnvironmentQuality';
import { createDeepSpaceStarfield } from '@/story/environment/DeepSpaceStarfield';
import { createPlanetaryHorizon } from '@/story/environment/PlanetaryHorizon';
import { createAtmosphereLayer } from '@/story/environment/AtmosphereLayer';
import { EnvironmentController } from '@/story/environment/EnvironmentController';
import { DestinationManager } from '@/story/environment/destinations/DestinationManager';
import { createSpacecraft } from '@/story/environment/spacecraft/Spacecraft';
import { FlightPathController } from '@/story/cinematic/FlightPathController';
import {
  CameraFocusTarget,
  CinematicCameraController,
} from '@/story/cinematic/CinematicCameraController';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';
import { TECHNOLOGY_SEQUENCE_SEGMENTS } from '@/story/config/technologySequencePresets';
import { PlanetSelectionController } from '@/story/environment/technology/PlanetSelectionController';
import { syncPlanetAnnotationOverlay } from '@/story/environment/technology/PlanetAnnotationController';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import { isResearchExplorationActive } from '@/story/config/researchSequencePresets';
import { ResearchModuleSelectionController } from '@/story/environment/research/ResearchModuleSelectionController';
import { syncResearchAnnotationOverlay } from '@/story/environment/research/ResearchModuleAnnotationController';
import { ProtectedRegionRegistry } from '@/story/environment/annotations/ProtectedRegionRegistry';

interface SpaceBackdropProps {
  quality: EnvironmentQuality;
  dpr: number;
  distantStars: number;
  mediumStars: number;
  foregroundParticles: number;
  prefersReducedMotion: boolean;
  metricsRef: React.MutableRefObject<CinematicScrollMetrics>;
  markerOverlayRef?: React.RefObject<HTMLDivElement | null>;
  planetAnnotationsRef?: React.RefObject<HTMLDivElement | null>;
  researchAnnotationsRef?: React.RefObject<HTMLDivElement | null>;
  selectedPlanetId?: TechnologyPlanetPreset['id'] | null;
  onSelectPlanet?: (id: TechnologyPlanetPreset['id'] | null) => void;
  selectedProjectId?: ResearchProjectId | null;
  onSelectProject?: (id: ResearchProjectId | null) => void;
  onReady: () => void;
  onSlowFrame: () => void;
  onFallback: () => void;
}

export interface ScreenBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  widthPct: number;
  heightPct: number;
}

declare global {
  interface Window {
    __STORY_RENDER_METRICS__?: {
      drawCalls: number;
      triangles: number;
      spacecraftTriangles: number;
      geometries: number;
      textures: number;
      quality: EnvironmentQuality;
      activeChapterId: string;
      chapterLocalProgress: number;
      canonicalProgress: number;
      destinationId: string;
      activeDestination: string;
      upcomingDestination: string;
      transitionProgress: number;
      visibleLandmarks: string[];
      visibilityWeights: Record<string, number>;
      cameraPosition: [number, number, number];
      cameraTarget: [number, number, number];
      cameraFov: number;
      spacecraftBounds: ScreenBounds | null;
      destinationBounds: ScreenBounds | null;
      protectedRegionsCount: number;
      detectedOverlaps: string[];
      shaderPrewarmMs: number;
      lastDestinationInitMs: number;
      renderCpuMs: number;
      gpuFrameMs: number | null;
      gpuTimerSupported: boolean;
    };
  }
}

export const SpaceBackdrop: React.FC<SpaceBackdropProps> = ({
  quality,
  dpr,
  distantStars,
  mediumStars,
  foregroundParticles,
  prefersReducedMotion,
  metricsRef,
  markerOverlayRef,
  planetAnnotationsRef,
  researchAnnotationsRef,
  selectedPlanetId = null,
  onSelectPlanet,
  selectedProjectId = null,
  onSelectProject,
  onReady,
  onSlowFrame,
  onFallback,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const dprRef = useRef(dpr);
  const qualityRef = useRef(quality);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const selectedPlanetRef = useRef<TechnologyPlanetPreset['id'] | null>(selectedPlanetId);
  const onSelectPlanetRef = useRef(onSelectPlanet);
  const selectedProjectRef = useRef<ResearchProjectId | null>(selectedProjectId);
  const onSelectProjectRef = useRef(onSelectProject);

  useEffect(() => {
    selectedPlanetRef.current = selectedPlanetId;
    onSelectPlanetRef.current = onSelectPlanet;
  }, [selectedPlanetId, onSelectPlanet]);

  useEffect(() => {
    selectedProjectRef.current = selectedProjectId;
    onSelectProjectRef.current = onSelectProject;
  }, [selectedProjectId, onSelectProject]);

  useEffect(() => {
    dprRef.current = dpr;
    qualityRef.current = quality;
    reducedMotionRef.current = prefersReducedMotion;
    if (rendererRef.current) {
      rendererRef.current.setPixelRatio(Math.min(window.devicePixelRatio || 1, dpr));
    }
  }, [dpr, quality, prefersReducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: qualityRef.current !== 'low',
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onFallback();
      return;
    }

    rendererRef.current = renderer;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, dprRef.current);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x050810, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    if (qualityRef.current === 'high') {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      160
    );

    const starfield = createDeepSpaceStarfield(
      { distantStars, mediumStars, foregroundParticles },
      pixelRatio
    );
    const horizon = createPlanetaryHorizon(qualityRef.current === 'low');
    const atmosphere = createAtmosphereLayer();
    const destinationManager = new DestinationManager(
      scene,
      qualityRef.current === 'low'
    );
    const shaderPrewarmMs = destinationManager.prewarmShaders(renderer, camera);
    const spacecraft = createSpacecraft(renderer, qualityRef.current);

    const gl = renderer.getContext();
    const gpuTimerExt =
      typeof WebGL2RenderingContext !== 'undefined' &&
      gl instanceof WebGL2RenderingContext
        ? gl.getExtension('EXT_disjoint_timer_query_webgl2')
        : null;
    let activeGpuQuery: WebGLQuery | null = null;
    let lastGpuFrameMs: number | null = null;
    if (spacecraft.envMap) {
      scene.environment = spacecraft.envMap;
    }

    const envController = new EnvironmentController(metricsRef.current.activeChapterId);
    const flightController = new FlightPathController();
    const cameraController = new CinematicCameraController();
    const selectionController = new PlanetSelectionController();
    const researchSelectionController = new ResearchModuleSelectionController();
    const protectedRegions = new ProtectedRegionRegistry(18);
    const focusVec = new THREE.Vector3();

    const unbindProtected = protectedRegions.bind();
    const unbindSelection = selectionController.bind(
      () => camera,
      () => destinationManager.getTechnologySystem()?.getHitMeshes() ?? [],
      (id) => onSelectPlanetRef.current?.(id)
    );
    const unbindResearchSelection = researchSelectionController.bind(
      () => camera,
      () => destinationManager.getResearchStation()?.getHitMeshes() ?? [],
      (id) => onSelectProjectRef.current?.(id)
    );

    scene.add(atmosphere.mesh);
    scene.add(starfield.group);
    scene.add(horizon.group);
    scene.add(spacecraft.lightingGroup);
    scene.add(spacecraft.group);

    const diagBox = new THREE.Box3();
    const diagCorner = new THREE.Vector3();
    const projectObjectBounds = (
      obj: THREE.Object3D | null | undefined,
      vpW: number,
      vpH: number
    ): ScreenBounds | null => {
      if (!obj || !obj.visible) return null;
      diagBox.setFromObject(obj);
      if (diagBox.isEmpty()) return null;
      const min = diagBox.min;
      const max = diagBox.max;
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      let anyInFront = false;
      for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
          for (let iz = 0; iz < 2; iz++) {
            diagCorner.set(
              ix ? max.x : min.x,
              iy ? max.y : min.y,
              iz ? max.z : min.z
            );
            diagCorner.project(camera);
            if (diagCorner.z >= -1 && diagCorner.z <= 1) {
              anyInFront = true;
            }
            const sx = (diagCorner.x * 0.5 + 0.5) * vpW;
            const sy = (-diagCorner.y * 0.5 + 0.5) * vpH;
            if (sx < left) left = sx;
            if (sx > right) right = sx;
            if (sy < top) top = sy;
            if (sy > bottom) bottom = sy;
          }
        }
      }
      if (!anyInFront) return null;
      const cLeft = Math.max(0, left);
      const cTop = Math.max(0, top);
      const cRight = Math.min(vpW, right);
      const cBottom = Math.min(vpH, bottom);
      return {
        left: Math.round(left),
        top: Math.round(top),
        right: Math.round(right),
        bottom: Math.round(bottom),
        widthPct: Number((((cRight - cLeft) / Math.max(vpW, 1)) * 100).toFixed(1)),
        heightPct: Number((((cBottom - cTop) / Math.max(vpH, 1)) * 100).toFixed(1)),
      };
    };

    let rafId: number | null = null;
    let isHidden = document.hidden;
    let disposed = false;
    let readySignaled = false;

    let lastTimeMs = performance.now();
    const startTimeMs = lastTimeMs;
    let frameSamples = 0;
    let frameDeltaSum = 0;
    let lastQualityDowngradeMs = 0;

    const handleResize = () => {
      if (disposed) return;
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprRef.current));
      renderer.setSize(w, h, false);
    };

    const handleVisibilityChange = () => {
      isHidden = document.hidden;
      if (!isHidden && !disposed && rafId === null) {
        lastTimeMs = performance.now();
        rafId = window.requestAnimationFrame(renderLoop);
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      onFallback();
    };

    const renderLoop = (nowMs: number) => {
      if (disposed || isHidden) {
        rafId = null;
        return;
      }

      const deltaMs = Math.min(nowMs - lastTimeMs, 100);
      lastTimeMs = nowMs;
      const deltaSec = deltaMs * 0.001;
      const elapsedSec = (nowMs - startTimeMs) * 0.001;

      frameSamples += 1;
      frameDeltaSum += deltaMs;
      if (frameSamples >= 90) {
        const avgMs = frameDeltaSum / frameSamples;
        frameSamples = 0;
        frameDeltaSum = 0;
        if (avgMs > 34 && nowMs - lastQualityDowngradeMs > 3000) {
          lastQualityDowngradeMs = nowMs;
          onSlowFrame();
        }
      }

      const metrics = metricsRef.current;
      const aspectRatio = window.innerWidth / Math.max(window.innerHeight, 1);

      const env = envController.step(
        deltaSec,
        metrics.activeChapterId,
        metrics.totalProgress
      );

      const destState = destinationManager.update(
        metrics.totalProgress,
        elapsedSec,
        env.sunDirection,
        camera,
        window.innerWidth,
        Math.max(window.innerHeight, 1),
        reducedMotionRef.current,
        selectedPlanetRef.current,
        selectedProjectRef.current
      );

      const techSystem = destinationManager.getTechnologySystem();
      const researchStation = destinationManager.getResearchStation();
      const inTechExploration =
        metrics.activeChapterId === 'technology' ||
        (metrics.technologyLocalProgress >= TECHNOLOGY_SEQUENCE_SEGMENTS.overview[0] &&
          metrics.technologyLocalProgress <= TECHNOLOGY_SEQUENCE_SEGMENTS.departure[0]);
      const inResearchExploration =
        metrics.activeChapterId === 'completed-missions' ||
        isResearchExplorationActive(metrics.researchLocalProgress);

      selectionController.setActive(Boolean(techSystem && inTechExploration));
      researchSelectionController.setActive(
        Boolean(researchStation && inResearchExploration)
      );

      let focusTarget: CameraFocusTarget | null = null;
      if (techSystem && selectedPlanetRef.current && inTechExploration) {
        const target = techSystem.getPlanetFocusTarget(
          selectedPlanetRef.current,
          focusVec
        );
        if (target) {
          focusTarget = { ...target, kind: 'planet' };
        }
      } else if (researchStation && selectedProjectRef.current && inResearchExploration) {
        const target = researchStation.getProjectFocusTarget(
          selectedProjectRef.current,
          focusVec
        );
        if (target) {
          focusTarget = { ...target, kind: 'research-module' };
        }
      }

      cameraController.update(
        metrics.totalProgress,
        deltaSec,
        aspectRatio,
        camera,
        reducedMotionRef.current,
        focusTarget
      );

      const engineIntensity = flightController.update(
        metrics.totalProgress,
        deltaSec,
        elapsedSec,
        aspectRatio,
        spacecraft.group,
        reducedMotionRef.current
      );

      if (planetAnnotationsRef?.current) {
        const annotations = techSystem
          ? techSystem.projectAnnotations(
              camera,
              window.innerWidth,
              Math.max(window.innerHeight, 1),
              (x, y) => protectedRegions.isPointProtected(x, y)
            )
          : [];
        syncPlanetAnnotationOverlay(planetAnnotationsRef.current, annotations);
      }

      if (researchAnnotationsRef?.current) {
        const annotations = researchStation
          ? researchStation.projectAnnotations(
              camera,
              window.innerWidth,
              Math.max(window.innerHeight, 1),
              (x, y) => protectedRegions.isPointProtected(x, y)
            )
          : [];
        syncResearchAnnotationOverlay(researchAnnotationsRef.current, annotations);
      }

      // Update Earth geographic marker HTML overlay directly via DOM ref (zero React re-renders)
      const markerEl = markerOverlayRef?.current;
      if (markerEl) {
        const proj = destState.originMarkerProjection;
        const opacity = proj.visible ? destState.originMarkerOpacity : 0;
        if (opacity > 0.02) {
          markerEl.style.opacity = opacity.toFixed(3);
          markerEl.style.transform = `translate3d(${proj.x.toFixed(1)}px, ${proj.y.toFixed(1)}px, 0)`;
          markerEl.setAttribute('data-occluded', 'false');
        } else {
          markerEl.style.opacity = '0';
          markerEl.setAttribute('data-occluded', 'true');
        }
      }

      // Keep Departure Orbit horizon visible only near the launch window with smooth fade-out
      const horizonOpacity =
        metrics.totalProgress < 0.08
          ? 1
          : Math.max(0, 1 - (metrics.totalProgress - 0.08) / 0.055);
      horizon.group.visible = horizonOpacity > 0.01;
      if (horizon.group.visible) {
        horizon.update(
          elapsedSec,
          env.horizonYOffset,
          env.atmosphereIntensity,
          env.solarGlow,
          env.sunDirection,
          horizonOpacity
        );
      }

      starfield.update(elapsedSec, metrics.totalProgress, camera.position.z);
      atmosphere.update(
        elapsedSec,
        env.nebulaDensity,
        env.solarGlow,
        camera.position.z
      );
      spacecraft.update(
        elapsedSec,
        engineIntensity,
        env.sunDirection,
        qualityRef.current,
        cameraController.getCurrentTarget()
      );

      const cpuStart = performance.now();
      if (gpuTimerExt && gl instanceof WebGL2RenderingContext) {
        if (activeGpuQuery) {
          const available = gl.getQueryParameter(
            activeGpuQuery,
            gl.QUERY_RESULT_AVAILABLE
          );
          const disjoint = gl.getParameter(gpuTimerExt.GPU_DISJOINT_EXT);
          if (available && !disjoint) {
            const ns = gl.getQueryParameter(activeGpuQuery, gl.QUERY_RESULT) as number;
            lastGpuFrameMs = Number((ns / 1_000_000).toFixed(3));
          }
          if (available || disjoint) {
            gl.deleteQuery(activeGpuQuery);
            activeGpuQuery = null;
          }
        }
        if (!activeGpuQuery) {
          activeGpuQuery = gl.createQuery();
          if (activeGpuQuery) {
            gl.beginQuery(gpuTimerExt.TIME_ELAPSED_EXT, activeGpuQuery);
          }
        }
      }

      renderer.render(scene, camera);

      if (gpuTimerExt && gl instanceof WebGL2RenderingContext && activeGpuQuery) {
        gl.endQuery(gpuTimerExt.TIME_ELAPSED_EXT);
      }
      const renderCpuMs = Number((performance.now() - cpuStart).toFixed(2));

      const diagnosticsEnabled =
        process.env.NODE_ENV !== 'production' ||
        window.location.search.includes('storyDiag=1');

      if (diagnosticsEnabled) {
        const vpW = window.innerWidth;
        const vpH = Math.max(window.innerHeight, 1);
        const scBounds = projectObjectBounds(spacecraft.group, vpW, vpH);
        const activeLandmark =
          metrics.activeChapterId === 'launch'
            ? horizon.group
            : destinationManager.getMountedLandmark(metrics.activeChapterId)?.group;
        const destBounds = projectObjectBounds(activeLandmark, vpW, vpH);
        const rects = protectedRegions.getProtectedRegions();
        const overlaps: string[] = [];
        if (scBounds) {
          rects.forEach((r, idx) => {
            const intersects =
              scBounds.left < r.right &&
              scBounds.right > r.left &&
              scBounds.top < r.bottom &&
              scBounds.bottom > r.top;
            if (intersects) overlaps.push(`spacecraft-over-region-${idx}`);
          });
        }
        const camTarget = cameraController.getCurrentTarget();
        window.__STORY_RENDER_METRICS__ = {
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          spacecraftTriangles: spacecraft.getTriangleCount(),
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          quality: qualityRef.current,
          activeChapterId: metrics.activeChapterId,
          chapterLocalProgress: Number(
            (metrics.activeChapterId === 'launch'
              ? metrics.launchProgress
              : metrics.activeChapterId === 'technology'
                ? metrics.technologyLocalProgress
                : metrics.activeChapterId === 'completed-missions'
                  ? metrics.researchLocalProgress
                  : metrics.activeChapterId === 'beyond'
                    ? metrics.beyondLocalProgress
                    : metrics.activeChapterId === 'contact'
                      ? metrics.contactLocalProgress
                      : 0
            ).toFixed(3)
          ),
          canonicalProgress: Number(metrics.totalProgress.toFixed(3)),
          destinationId: destState.resolution.current.destinationId,
          activeDestination: destState.resolution.current.name,
          upcomingDestination: destState.resolution.upcoming.name,
          transitionProgress: Number(destState.resolution.localProgress.toFixed(3)),
          visibleLandmarks: destState.visibleLandmarks,
          visibilityWeights: destState.visibilityWeights,
          cameraPosition: [
            Number(camera.position.x.toFixed(2)),
            Number(camera.position.y.toFixed(2)),
            Number(camera.position.z.toFixed(2)),
          ],
          cameraTarget: [
            Number(camTarget.x.toFixed(2)),
            Number(camTarget.y.toFixed(2)),
            Number(camTarget.z.toFixed(2)),
          ],
          cameraFov: Number(camera.fov.toFixed(1)),
          spacecraftBounds: scBounds,
          destinationBounds: destBounds,
          protectedRegionsCount: rects.length,
          detectedOverlaps: overlaps,
          shaderPrewarmMs,
          lastDestinationInitMs: destinationManager.getLastInitMs(),
          renderCpuMs,
          gpuFrameMs: lastGpuFrameMs,
          gpuTimerSupported: Boolean(gpuTimerExt),
        };
      }

      if (!readySignaled) {
        readySignaled = true;
        onReady();
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    canvas.addEventListener('webglcontextlost', handleContextLost);

    if (!isHidden) {
      rafId = window.requestAnimationFrame(renderLoop);
    } else {
      renderer.render(scene, camera);
      onReady();
    }

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('webglcontextlost', handleContextLost);

      delete window.__STORY_RENDER_METRICS__;
      if (activeGpuQuery && gpuTimerExt && gl instanceof WebGL2RenderingContext) {
        gl.deleteQuery(activeGpuQuery);
        activeGpuQuery = null;
      }
      unbindProtected();
      unbindSelection();
      unbindResearchSelection();
      destinationManager.dispose();
      spacecraft.dispose();
      starfield.dispose();
      horizon.dispose();
      atmosphere.dispose();
      renderer.dispose();
      rendererRef.current = null;
    };
    // Intentionally initialize once per WebGL mount; quality/DPR updates dynamically without recreating context
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full z-0 pointer-events-none"
    />
  );
};

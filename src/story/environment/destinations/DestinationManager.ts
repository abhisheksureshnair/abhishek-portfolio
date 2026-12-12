import * as THREE from 'three';
import { DESTINATION_ORDER, DESTINATION_PRESETS } from '@/story/config/destinationPresets';
import { resolveDestinationFromProgress } from '@/story/environment/destinations/DestinationRegistry';
import { DestinationLandmarkHandle } from '@/story/environment/destinations/DestinationEnvironment';
import {
  createPlanetaryLandmark,
  EarthLandmarkHandle,
} from '@/story/environment/destinations/PlanetaryLandmark';
import { MarkerScreenProjection } from '@/story/environment/earth/EarthLocationMarker';
import { ORIGIN_COORDINATES } from '@/story/environment/earth/EarthGeography';
import {
  createTechnologySystem,
  TechnologySystemHandle,
} from '@/story/environment/technology/TechnologySystem';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';
import { evaluateOriginSequence } from '@/story/cinematic/OriginSequenceController';
import {
  createOrbitalCommandStation,
  OrbitalCommandStationHandle,
} from '@/story/environment/station/OrbitalCommandStation';
import {
  createOrbitalResearchStation,
  OrbitalResearchStationHandle,
} from '@/story/environment/research/OrbitalResearchStation';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import {
  createBlackHoleEnvironment,
  BlackHoleEnvironmentHandle,
} from '@/story/environment/anomaly/BlackHoleEnvironment';
import {
  createHabitableExoplanet,
  HabitableExoplanetHandle,
} from '@/story/environment/exoplanet/HabitableExoplanet';
import { DestinationResolution } from '@/story/types/destination.types';
import { StoryChapterId } from '@/story/types/story.types';

const PREWARM_MARGIN = 0.04;

function computeVisibilityFactor(
  progress: number,
  range: [number, number]
): number {
  const [start, end] = range;
  if (progress < start || progress > end) return 0;
  const fadeSpan = 0.045;
  const fadeIn = start <= 0 ? 1 : Math.min((progress - start) / fadeSpan, 1);
  const fadeOut = end >= 1 ? 1 : Math.min((end - progress) / fadeSpan, 1);
  return Math.min(fadeIn, fadeOut);
}

export class DestinationManager {
  private readonly scene: THREE.Scene;
  private readonly lowQuality: boolean;
  private readonly mounted = new Map<StoryChapterId, DestinationLandmarkHandle>();
  private readonly sunVec = new THREE.Vector3();
  private lastInitMs = 0;

  constructor(scene: THREE.Scene, lowQuality: boolean) {
    this.scene = scene;
    this.lowQuality = lowQuality;
  }

  public getLastInitMs(): number {
    return this.lastInitMs;
  }

  /**
   * Pre-compiles custom procedural destination shader programs during startup
   * so scroll-time destination mounting avoids synchronous WebGL compile spikes.
   */
  public prewarmShaders(
    renderer: THREE.WebGLRenderer,
    camera: THREE.Camera
  ): number {
    const start = performance.now();
    const tempScene = new THREE.Scene();
    const bh = createBlackHoleEnvironment('prewarm-bh', [0, 0, -20], this.lowQuality);
    const exo = createHabitableExoplanet('prewarm-exo', [0, 0, -30], this.lowQuality);
    tempScene.add(bh.group, exo.group);
    renderer.compile(tempScene, camera);
    bh.dispose();
    exo.dispose();
    return Number((performance.now() - start).toFixed(2));
  }

  private createLandmarkFor(id: StoryChapterId): DestinationLandmarkHandle | null {
    const preset = DESTINATION_PRESETS[id];
    switch (preset.landmarkType) {
      case 'earth':
        return createPlanetaryLandmark(
          preset.destinationId,
          'earth',
          preset.worldPosition,
          this.lowQuality
        );
      case 'relay':
        return createOrbitalCommandStation(
          preset.destinationId,
          preset.worldPosition,
          this.lowQuality
        );
      case 'system':
        return createTechnologySystem(
          preset.destinationId,
          preset.worldPosition,
          this.lowQuality
        );
      case 'station':
        return createOrbitalResearchStation(
          preset.destinationId,
          preset.worldPosition,
          this.lowQuality
        );
      case 'anomaly':
        return createBlackHoleEnvironment(
          preset.destinationId,
          preset.worldPosition,
          this.lowQuality
        );
      case 'exoplanet':
        return createHabitableExoplanet(
          preset.destinationId,
          preset.worldPosition,
          this.lowQuality
        );
      default:
        return null;
    }
  }

  public getTechnologySystem(): TechnologySystemHandle | null {
    const handle = this.mounted.get('technology');
    return handle ? (handle as TechnologySystemHandle) : null;
  }

  public getResearchStation(): OrbitalResearchStationHandle | null {
    const handle = this.mounted.get('completed-missions');
    return handle ? (handle as OrbitalResearchStationHandle) : null;
  }

  public getMountedLandmark(chapterId: StoryChapterId): DestinationLandmarkHandle | null {
    return this.mounted.get(chapterId) ?? null;
  }

  public update(
    totalProgress: number,
    elapsedSec: number,
    sunDirection: [number, number, number],
    camera: THREE.PerspectiveCamera,
    viewportWidth: number,
    viewportHeight: number,
    reducedMotion: boolean,
    selectedPlanetId: TechnologyPlanetPreset['id'] | null = null,
    selectedProjectId: ResearchProjectId | null = null
  ): {
    resolution: DestinationResolution;
    visibleLandmarks: string[];
    visibilityWeights: Record<string, number>;
    originMarkerProjection: MarkerScreenProjection;
    originMarkerOpacity: number;
  } {
    const t = Math.min(Math.max(totalProgress, 0), 1);
    const resolution = resolveDestinationFromProgress(t);
    const originSeq = evaluateOriginSequence(t);
    this.sunVec.set(sunDirection[0], sunDirection[1], sunDirection[2]).normalize();

    const visibleLandmarks: string[] = [];
    const visibilityWeights: Record<string, number> = {};
    let originMarkerProjection: MarkerScreenProjection = {
      visible: false,
      x: 0,
      y: 0,
      facingDot: 0,
      coord: ORIGIN_COORDINATES,
    };

    for (const chapterId of DESTINATION_ORDER) {
      const preset = DESTINATION_PRESETS[chapterId];
      if (preset.landmarkType === 'horizon') {
        const vis = computeVisibilityFactor(t, preset.visibilityRange);
        visibilityWeights[preset.destinationId] = Number(vis.toFixed(3));
        if (vis > 0.02) {
          visibleLandmarks.push(preset.destinationId);
        }
        continue;
      }

      const [start, end] = preset.visibilityRange;
      const shouldMount = t >= start - PREWARM_MARGIN && t <= end + PREWARM_MARGIN;

      if (shouldMount && !this.mounted.has(chapterId)) {
        const initStart = performance.now();
        const handle = this.createLandmarkFor(chapterId);
        if (handle) {
          if (preset.spatialScale !== 1) {
            handle.group.scale.setScalar(preset.spatialScale);
          }
          this.scene.add(handle.group);
          this.mounted.set(chapterId, handle);
        }
        this.lastInitMs = Number((performance.now() - initStart).toFixed(2));
      } else if (!shouldMount && this.mounted.has(chapterId)) {
        const handle = this.mounted.get(chapterId)!;
        this.scene.remove(handle.group);
        handle.dispose();
        this.mounted.delete(chapterId);
      }

      const handle = this.mounted.get(chapterId);
      if (handle) {
        if (chapterId === 'origin' && 'setOrbitState' in handle) {
          (handle as EarthLandmarkHandle).setOrbitState(
            originSeq.localProgress,
            reducedMotion
          );
        }
        if (chapterId === 'mission-control' && 'setReducedMotion' in handle) {
          (handle as OrbitalCommandStationHandle).setReducedMotion(reducedMotion);
        }
        if (chapterId === 'technology' && 'setSelectedPlanet' in handle) {
          const techHandle = handle as TechnologySystemHandle;
          techHandle.setSelectedPlanet(selectedPlanetId);
          techHandle.setReducedMotion(reducedMotion);
        }
        if (chapterId === 'completed-missions' && 'setSelectedProject' in handle) {
          const researchHandle = handle as OrbitalResearchStationHandle;
          researchHandle.setSelectedProject(selectedProjectId);
          researchHandle.setReducedMotion(reducedMotion);
        }
        if (chapterId === 'beyond' && 'setContext' in handle) {
          (handle as BlackHoleEnvironmentHandle).setContext(
            camera,
            this.lowQuality ? 'low' : 'high',
            reducedMotion
          );
        }
        if (chapterId === 'contact' && 'setReducedMotion' in handle) {
          (handle as HabitableExoplanetHandle).setReducedMotion(reducedMotion);
        }
        const vis = computeVisibilityFactor(t, preset.visibilityRange);
        visibilityWeights[preset.destinationId] = Number(vis.toFixed(3));
        handle.update(elapsedSec, this.sunVec, vis);
        if (vis > 0.02) {
          visibleLandmarks.push(preset.destinationId);
        }
        if (chapterId === 'origin' && 'projectOriginMarker' in handle) {
          originMarkerProjection = (
            handle as EarthLandmarkHandle
          ).projectOriginMarker(camera, viewportWidth, viewportHeight);
        }
      }
    }

    return {
      resolution,
      visibleLandmarks,
      visibilityWeights,
      originMarkerProjection,
      originMarkerOpacity: originSeq.markerOpacity,
    };
  }

  public dispose(): void {
    this.mounted.forEach((handle) => {
      this.scene.remove(handle.group);
      handle.dispose();
    });
    this.mounted.clear();
  }
}

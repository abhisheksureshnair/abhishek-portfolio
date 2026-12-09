/**
 * Phase 4.0.1 Modular Engine Boundaries
 *
 * Defines clean subsystem contracts and module ownership boundaries for the
 * 3D Developer Universe without altering existing runtime behavior or moving files.
 */

export type EngineSubsystemId =
  | 'physics'
  | 'navigation'
  | 'avatarControls'
  | 'characterAnimation'
  | 'terrain'
  | 'worldGeneration'
  | 'rendering'
  | 'vfx'
  | 'assetManagement'
  | 'worldStreaming'
  | 'performanceMonitoring';

export interface EngineSubsystemBoundary {
  id: EngineSubsystemId;
  /** Primary existing module(s) implementing this boundary today */
  currentModules: readonly string[];
  /** Target Phase 4.0.2+ engine capability / optional WASM backend */
  targetIntegration: string;
  /** Whether the subsystem currently runs purely on the main thread in JS/TS */
  executionModel: 'main-thread-ts' | 'r3f-webgl' | 'hybrid';
}

export const ENGINE_SUBSYSTEM_BOUNDARIES: Record<EngineSubsystemId, EngineSubsystemBoundary> = {
  physics: {
    id: 'physics',
    currentModules: [
      'src/world/physics/WorldPhysics.tsx',
      'src/world/avatar/districtFreeRoamNavigator.ts',
    ],
    targetIntegration: 'JoltPhysics.js (jolt-physics WASM) behind WorldPhysics boundary',
    executionModel: 'main-thread-ts',
  },
  navigation: {
    id: 'navigation',
    currentModules: [
      'src/world/navigation/cityGridBuilder.ts',
      'src/world/navigation/vehicleGraph.ts',
      'src/world/navigation/pedestrianGraph.ts',
      'src/world/navigation/minimapNavigation.ts',
    ],
    targetIntegration: 'Recast Navigation JS (@recast-navigation/core + @recast-navigation/three)',
    executionModel: 'main-thread-ts',
  },
  avatarControls: {
    id: 'avatarControls',
    currentModules: [
      'src/world/avatar/PlayableAvatar.tsx',
      'src/world/avatar/ThirdPersonCamera.tsx',
      'src/world/avatar/avatarGameplayState.ts',
      'src/world/avatar/AvatarMobileControls.tsx',
    ],
    targetIntegration: 'Kinematic character controller + input buffering',
    executionModel: 'hybrid',
  },
  characterAnimation: {
    id: 'characterAnimation',
    currentModules: [
      'src/world/avatar/PlayableAvatar.tsx',
    ],
    targetIntegration: 'Three.js AnimationMixer / optional ozz-animation WASM',
    executionModel: 'r3f-webgl',
  },
  terrain: {
    id: 'terrain',
    currentModules: [
      'src/world/terrain/Terrain.tsx',
      'src/world/terrain/TerrainMaterials.ts',
      'src/world/island/IslandTerrain.tsx',
      'src/world/island/islandCoastline.ts',
      'src/world/island/WaterfrontPerimeter.tsx',
    ],
    targetIntegration: 'FastNoiseLite height/coastal detail + three-mesh-bvh spatial queries',
    executionModel: 'hybrid',
  },
  worldGeneration: {
    id: 'worldGeneration',
    currentModules: [
      'src/world/layout/cityLayoutConfig.ts',
      'src/world/layout/parcelGenerator.ts',
      'src/world/buildings/ModularBuildingArchitect.ts',
      'src/world/buildings/ModularDowntownLibrary.ts',
    ],
    targetIntegration: 'Deterministic seed-driven block/parcel/building instancing',
    executionModel: 'main-thread-ts',
  },
  rendering: {
    id: 'rendering',
    currentModules: [
      'src/world/WorldCanvas.tsx',
      'src/world/lighting/WorldLighting.tsx',
      'src/world/lighting/WorldSky.tsx',
      'src/world/water/OceanWater.tsx',
    ],
    targetIntegration: 'R3F WebGLRenderer + ACESFilmicToneMapping + LOD',
    executionModel: 'r3f-webgl',
  },
  vfx: {
    id: 'vfx',
    currentModules: [
      'src/world/buildings/ai/AIResearchBuilding.tsx',
      'src/world/avatar/BuildingEntranceIndicators.tsx',
    ],
    targetIntegration: 'EffekseerForWebGL (.efkefc) particle runtime',
    executionModel: 'r3f-webgl',
  },
  assetManagement: {
    id: 'assetManagement',
    currentModules: [
      'src/world/loading/WorldLoadingScreen.tsx',
      'scripts/generate-city-models.js',
      'scripts/generate-city-textures.js',
    ],
    targetIntegration: 'glTF Transform + meshoptimizer (meshopt_decoder) pipeline',
    executionModel: 'hybrid',
  },
  worldStreaming: {
    id: 'worldStreaming',
    currentModules: [
      'src/world/buildings/landmarkLod.ts',
      'src/world/scenery/UrbanExtensionZoneB.tsx',
    ],
    targetIntegration: 'Distance-based LOD + spatial chunk activation',
    executionModel: 'r3f-webgl',
  },
  performanceMonitoring: {
    id: 'performanceMonitoring',
    currentModules: [
      'src/world/performance/PerformanceMonitor.tsx',
      'src/world/stores/worldStore.ts',
    ],
    targetIntegration: '1Hz WebGL telemetry + adaptive quality controller',
    executionModel: 'hybrid',
  },
};

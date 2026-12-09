import { useSyncExternalStore } from 'react';
import type { PhysicsBackend, PhysicsTelemetry } from '../engine/physics/PhysicsTypes';
import type { NavigationBackend, NavigationTelemetry } from '../engine/navigation/NavigationTypes';
import { createDefaultNavigationTelemetry } from '../engine/navigation/NavigationTelemetry';
import type { CharacterTelemetry } from '../engine/character/CharacterTypes';
import { createDefaultCharacterTelemetry } from '../engine/character/CharacterTelemetry';
import type { AssetTelemetry } from '../engine/assets/AssetTypes';
import { createDefaultAssetTelemetry } from '../engine/assets/AssetTelemetry';
import type { TerrainTelemetry } from '../engine/terrain/TerrainTypes';
import { createDefaultTerrainTelemetry } from '../engine/terrain/TerrainTelemetry';
import type { VFXTelemetry } from '../engine/vfx/VFXTypes';
import { createDefaultVFXTelemetry } from '../engine/vfx/VFXTelemetry';
import type { StreamingTelemetry } from '../engine/core/EngineTypes';
import { createDefaultStreamingTelemetry } from '../engine/core/EngineConfig';

export type CameraMode = 'orbit' | 'story' | 'avatar';
export type HQInteriorPhase = 'outside' | 'entering' | 'inside' | 'exiting';
export type ActiveInteriorBuilding = 'hq' | 'skills' | null;
export type TimeOfDay = 'day' | 'sunset' | 'night';
export type DowntownMode = 'full' | 'reference';
export type CameraPreset =
  | 'orbit'
  | 'street'
  | 'facades'
  | 'skyline'
  | 'boundary'
  | 'ref_block_orbit'
  | 'ref_block_street'
  | 'central_district'
  | 'ref_street_front'
  | 'ref_three_quarter'
  | 'ref_elevated_overview'
  | 'downtown_overview'
  | 'street_downtown'
  | 'street_intersection'
  | 'facade_close_up'
  | 'distant_skyline'
  | 'aerial_overview'
  | 'aerial_transition'
  | 'street_skyline'
  | 'outer_boundary'
  | 'max_orbit'
  | 'full_island_aerial'
  | 'downtown_skyline'
  | 'waterfront_view'
  | 'high_altitude_island'
  | 'street_level_downtown'
  | 'city_to_coast_transition'
  | 'waterfront_street_level'
  | 'harbor_overview'
  | 'ocean_horizon'
  | 'max_orbit_distance'
  | 'cardinal_north'
  | 'cardinal_south'
  | 'cardinal_east'
  | 'cardinal_west'
  | 'ref_block'
  | 'hq_front_entrance'
  | 'hq_three_quarter'
  | 'hq_street_level'
  | 'hq_elevated_overview'
  | 'hq_roof_skyline'
  | 'central_hq_overview'
  | 'innovation_front_entrance'
  | 'innovation_three_quarter'
  | 'innovation_rooftop'
  | 'innovation_interior_atrium'
  | 'innovation_projects_gallery'
  | 'innovation_downtown_overview'
  | 'innovation_side_facade'
  | 'ground_plots_closeup'
  | 'skills_front_entrance'
  | 'skills_three_quarter'
  | 'skills_street_approach'
  | 'skills_elevated_overview'
  | 'skills_lobby'
  | 'landmarks_skyline'
  | 'both_landmarks_elevated'
  | 'hq_roof_cleanup'
  | 'directory_board_hq'
  | 'directory_board_innovation'
  | 'career_front_entrance'
  | 'career_three_quarter'
  | 'career_elevated_overview'
  | 'career_lobby'
  | 'career_street_view'
  | 'four_landmarks_aerial'
  | 'about_front_entrance'
  | 'about_three_quarter'
  | 'about_rooftop_terrace'
  | 'about_developer_journey'
  | 'about_personal_intro'
  | 'about_street_view'
  | 'five_landmarks_aerial'
  | 'contact_front_entrance'
  | 'contact_three_quarter'
  | 'contact_rooftop_terrace'
  | 'contact_interior_globe'
  | 'contact_collaboration_showcase'
  | 'contact_street_view'
  | 'all_six_landmarks_aerial'
  | 'ai_front_entrance'
  | 'ai_three_quarter'
  | 'ai_elevated_exterior'
  | 'ai_atrium_hologram'
  | 'ai_street_view'
  | 'all_seven_landmarks_aerial'
  | 'both_refined_elevated'
  | 'ai_rooftop_refined'
  | 'contact_rooftop_refined'
  | 'cloud_front_entrance'
  | 'cloud_three_quarter'
  | 'cloud_street_approach'
  | 'cloud_lobby_view'
  | 'cloud_skyline'
  | 'cloud_elevated_exterior'
  | 'cloud_lobby_interior'
  | 'cloud_infrastructure_close'
  | 'civic_plaza_overview'
  | 'all_nine_landmarks_aerial'
  | 'complete_coastal_city_aerial'
  | null;

export type PerformanceStats = {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  memoryMB: number;
  frameTimeMs: number;
};

export type QualityProfile = 'auto' | 'high' | 'medium' | 'low';
export type EffectiveQuality = 'high' | 'medium' | 'low';

export type LandmarkId = 'hq' | 'innovation' | 'skills' | 'career' | 'about' | 'contact' | 'ai' | 'cloud' | null;

export interface WorldState {
  cameraMode: CameraMode;
  cameraPreset: CameraPreset;
  downtownMode: DowntownMode;
  timeOfDay: TimeOfDay;
  qualityProfile: QualityProfile;
  effectiveQuality: EffectiveQuality;
  isCameraPresetMenuOpen: boolean;
  selectedPlotId: string | null;
  selectedLandmark: LandmarkId;
  hoveredLandmark: LandmarkId;
  showPerfMonitor: boolean;
  showNavDebug: boolean;
  showCollisionDebug: boolean;
  stuckRecoveryAvailable: boolean;
  activeNavigationTargetId: string | null;
  activeNavigationRoutePoints: [number, number][];
  activeNavigationError: string | null;
  activeLandmarkPrompt: { id: string; name: string; subtitle: string } | null;
  isInteracting: boolean;
  isPointerLocked: boolean;
  savedAvatarState: { x: number; y: number; z: number; heading: number } | null;
  performanceStats: PerformanceStats;
  isSceneReady: boolean;
  isAvatarReady: boolean;
  isWorldRevealed: boolean;
  isAvatarControlsEnabled: boolean;
  hasCompletedInitialIntro: boolean;
  hqInteriorPhase: HQInteriorPhase;
  activeInteriorBuilding: ActiveInteriorBuilding;
  hqDoorsOpen: boolean;
  skillsDoorsOpen: boolean;
  hqNearExit: boolean;
  hqHighlightedPanel: string | null;
  hqExpandedPanel: string | null;
  physicsBackend: PhysicsBackend;
  showPhysicsDebug: boolean;
  physicsTelemetry: PhysicsTelemetry;
  navigationBackend: NavigationBackend;
  navigationTelemetry: NavigationTelemetry;
  isAutoWalking: boolean;
  characterTelemetry: CharacterTelemetry;
  assetTelemetry: AssetTelemetry;
  terrainTelemetry: TerrainTelemetry;
  vfxEnabled: boolean;
  vfxTelemetry: VFXTelemetry;
  streamingTelemetry: StreamingTelemetry;
  setPhysicsBackend: (backend: PhysicsBackend) => void;
  togglePhysicsBackend: () => void;
  togglePhysicsDebug: () => void;
  setPhysicsTelemetry: (telemetry: Partial<PhysicsTelemetry>) => void;
  setNavigationBackend: (backend: NavigationBackend) => void;
  setNavigationTelemetry: (telemetry: Partial<NavigationTelemetry>) => void;
  setIsAutoWalking: (walking: boolean) => void;
  setCharacterTelemetry: (telemetry: Partial<CharacterTelemetry>) => void;
  setAssetTelemetry: (telemetry: Partial<AssetTelemetry>) => void;
  setTerrainTelemetry: (telemetry: Partial<TerrainTelemetry>) => void;
  toggleVfxEnabled: () => void;
  setVfxTelemetry: (telemetry: Partial<VFXTelemetry>) => void;
  setStreamingTelemetry: (telemetry: Partial<StreamingTelemetry>) => void;
  setCameraMode: (mode: CameraMode) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setCameraView: (mode: CameraMode, preset: CameraPreset) => void;
  setDowntownMode: (mode: DowntownMode) => void;
  toggleDowntownMode: () => void;
  toggleCameraMode: () => void;
  setTimeOfDay: (time: TimeOfDay) => void;
  setQualityProfile: (profile: QualityProfile) => void;
  setEffectiveQuality: (quality: EffectiveQuality) => void;
  toggleQualityProfile: () => void;
  toggleCameraPresetMenu: () => void;
  setIsCameraPresetMenuOpen: (open: boolean) => void;
  setSelectedPlotId: (id: string | null) => void;
  setSelectedLandmark: (landmark: LandmarkId) => void;
  setHoveredLandmark: (landmark: LandmarkId) => void;
  setActiveLandmarkPrompt: (prompt: { id: string; name: string; subtitle: string } | null) => void;
  setIsInteracting: (interacting: boolean) => void;
  setIsPointerLocked: (locked: boolean) => void;
  setSavedAvatarState: (state: { x: number; y: number; z: number; heading: number } | null) => void;
  setShowPerfMonitor: (show: boolean) => void;
  togglePerfMonitor: () => void;
  toggleNavDebug: () => void;
  toggleCollisionDebug: () => void;
  setStuckRecoveryAvailable: (available: boolean) => void;
  setActiveNavigation: (
    targetId: string | null,
    routePoints?: [number, number][],
    error?: string | null
  ) => void;
  setPerformanceStats: (stats: Partial<PerformanceStats>) => void;
  setIsSceneReady: (ready: boolean) => void;
  setIsAvatarReady: (ready: boolean) => void;
  setIsWorldRevealed: (revealed: boolean) => void;
  setIsAvatarControlsEnabled: (enabled: boolean) => void;
  setHasCompletedInitialIntro: (completed: boolean) => void;
  setHqInteriorPhase: (phase: HQInteriorPhase) => void;
  setActiveInteriorBuilding: (building: ActiveInteriorBuilding) => void;
  setHqDoorsOpen: (open: boolean) => void;
  setSkillsDoorsOpen: (open: boolean) => void;
  setHqNearExit: (near: boolean) => void;
  setHqHighlightedPanel: (id: string | null) => void;
  setHqExpandedPanel: (id: string | null) => void;
  resetWorldSession: () => void;
}

type Listener = () => void;

let state: WorldState = {
  cameraMode: 'avatar',
  cameraPreset: null,
  downtownMode: 'full', // Default to FULL DOWNTOWN for Phase 2.0.2!
  timeOfDay: 'day',
  qualityProfile: 'high',
  effectiveQuality: 'high',
  isCameraPresetMenuOpen: false,
  selectedPlotId: null,
  selectedLandmark: null,
  hoveredLandmark: null,
  showPerfMonitor: process.env.NODE_ENV !== 'production',
  showNavDebug: false,
  showCollisionDebug: false,
  stuckRecoveryAvailable: false,
  activeNavigationTargetId: null,
  activeNavigationRoutePoints: [],
  activeNavigationError: null,
  activeLandmarkPrompt: null,
  isInteracting: false,
  isPointerLocked: false,
  savedAvatarState: null,
  isSceneReady: false,
  isAvatarReady: false,
  isWorldRevealed: false,
  isAvatarControlsEnabled: false,
  hasCompletedInitialIntro: false,
  hqInteriorPhase: 'outside',
  activeInteriorBuilding: null,
  hqDoorsOpen: false,
  skillsDoorsOpen: false,
  hqNearExit: false,
  hqHighlightedPanel: null,
  hqExpandedPanel: null,
  physicsBackend: 'jolt',
  showPhysicsDebug: false,
  physicsTelemetry: {
    backend: 'jolt',
    status: 'idle',
    wasmInitMs: 0,
    stepMs: 0,
    bodyCount: 0,
    activeContacts: 0,
    grounded: true,
    errorMessage: null,
  },
  navigationBackend: 'recast',
  navigationTelemetry: createDefaultNavigationTelemetry(),
  isAutoWalking: false,
  characterTelemetry: createDefaultCharacterTelemetry(),
  assetTelemetry: createDefaultAssetTelemetry(),
  terrainTelemetry: createDefaultTerrainTelemetry(),
  vfxEnabled: true,
  vfxTelemetry: createDefaultVFXTelemetry(),
  streamingTelemetry: createDefaultStreamingTelemetry(),
  performanceStats: {
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    memoryMB: 0,
    frameTimeMs: 16.6,
  },
  setCameraMode: (mode) => update({ cameraMode: mode }),
  setCameraPreset: (preset) => update({ cameraPreset: preset }),
  setCameraView: (mode, preset) => update({ cameraMode: mode, cameraPreset: preset }),
  setDowntownMode: (downtownMode) => update({ downtownMode }),
  toggleDowntownMode: () =>
    update({ downtownMode: state.downtownMode === 'full' ? 'reference' : 'full' }),
  toggleCameraMode: () =>
    update({
      cameraMode:
        state.cameraMode === 'orbit'
          ? 'avatar'
          : state.cameraMode === 'avatar'
          ? 'story'
          : 'orbit',
    }),
  setTimeOfDay: (timeOfDay) => update({ timeOfDay }),
  setQualityProfile: (qualityProfile) => {
    const effective = qualityProfile === 'auto' ? state.effectiveQuality : qualityProfile;
    update({ qualityProfile, effectiveQuality: effective });
  },
  setEffectiveQuality: (effectiveQuality) => update({ effectiveQuality }),
  toggleQualityProfile: () => {
    const next: QualityProfile =
      state.qualityProfile === 'auto'
        ? 'high'
        : state.qualityProfile === 'high'
        ? 'medium'
        : state.qualityProfile === 'medium'
        ? 'low'
        : 'auto';
    const effective = next === 'auto' ? state.effectiveQuality : next;
    update({ qualityProfile: next, effectiveQuality: effective });
  },
  toggleCameraPresetMenu: () =>
    update({ isCameraPresetMenuOpen: !state.isCameraPresetMenuOpen }),
  setIsCameraPresetMenuOpen: (isCameraPresetMenuOpen) =>
    update({ isCameraPresetMenuOpen }),
  setSelectedPlotId: (selectedPlotId) => update({ selectedPlotId }),
  setSelectedLandmark: (selectedLandmark) => update({ selectedLandmark }),
  setHoveredLandmark: (hoveredLandmark) => update({ hoveredLandmark }),
  setActiveLandmarkPrompt: (activeLandmarkPrompt) => update({ activeLandmarkPrompt }),
  setIsInteracting: (isInteracting) => update({ isInteracting }),
  setIsPointerLocked: (isPointerLocked) => update({ isPointerLocked }),
  setSavedAvatarState: (savedAvatarState) => update({ savedAvatarState }),
  setShowPerfMonitor: (showPerfMonitor) => update({ showPerfMonitor }),
  togglePerfMonitor: () => update({ showPerfMonitor: !state.showPerfMonitor }),
  toggleNavDebug: () => update({ showNavDebug: !state.showNavDebug }),
  toggleCollisionDebug: () => update({ showCollisionDebug: !state.showCollisionDebug }),
  setStuckRecoveryAvailable: (stuckRecoveryAvailable) => update({ stuckRecoveryAvailable }),
  setActiveNavigation: (activeNavigationTargetId, routePoints = [], error = null) =>
    update({
      activeNavigationTargetId,
      activeNavigationRoutePoints: routePoints,
      activeNavigationError: error,
    }),
  setPerformanceStats: (partial) =>
    update({ performanceStats: { ...state.performanceStats, ...partial } }),
  setIsSceneReady: (isSceneReady) => update({ isSceneReady }),
  setIsAvatarReady: (isAvatarReady) => update({ isAvatarReady }),
  setIsWorldRevealed: (isWorldRevealed) => update({ isWorldRevealed }),
  setIsAvatarControlsEnabled: (isAvatarControlsEnabled) => update({ isAvatarControlsEnabled }),
  setHasCompletedInitialIntro: (hasCompletedInitialIntro) => update({ hasCompletedInitialIntro }),
  setHqInteriorPhase: (hqInteriorPhase) => update({ hqInteriorPhase }),
  setActiveInteriorBuilding: (activeInteriorBuilding) => update({ activeInteriorBuilding }),
  setHqDoorsOpen: (hqDoorsOpen) => update({ hqDoorsOpen }),
  setSkillsDoorsOpen: (skillsDoorsOpen) => update({ skillsDoorsOpen }),
  setHqNearExit: (hqNearExit) => update({ hqNearExit }),
  setHqHighlightedPanel: (hqHighlightedPanel) => update({ hqHighlightedPanel }),
  setHqExpandedPanel: (hqExpandedPanel) => update({ hqExpandedPanel }),
  setPhysicsBackend: (physicsBackend) => update({ physicsBackend }),
  togglePhysicsBackend: () =>
    update({ physicsBackend: state.physicsBackend === 'jolt' ? 'legacy' : 'jolt' }),
  togglePhysicsDebug: () => update({ showPhysicsDebug: !state.showPhysicsDebug }),
  setPhysicsTelemetry: (partial) =>
    update({ physicsTelemetry: { ...state.physicsTelemetry, ...partial } }),
  setNavigationBackend: (navigationBackend) => update({ navigationBackend }),
  setNavigationTelemetry: (partial) =>
    update({ navigationTelemetry: { ...state.navigationTelemetry, ...partial } }),
  setIsAutoWalking: (isAutoWalking) => update({ isAutoWalking }),
  setCharacterTelemetry: (partial) =>
    update({ characterTelemetry: { ...state.characterTelemetry, ...partial } }),
  setAssetTelemetry: (partial) =>
    update({ assetTelemetry: { ...state.assetTelemetry, ...partial } }),
  setTerrainTelemetry: (partial) =>
    update({ terrainTelemetry: { ...state.terrainTelemetry, ...partial } }),
  toggleVfxEnabled: () => update({ vfxEnabled: !state.vfxEnabled }),
  setVfxTelemetry: (partial) =>
    update({ vfxTelemetry: { ...state.vfxTelemetry, ...partial } }),
  setStreamingTelemetry: (partial) =>
    update({ streamingTelemetry: { ...state.streamingTelemetry, ...partial } }),
  resetWorldSession: () =>
    update({
      isSceneReady: false,
      isAvatarReady: false,
      isWorldRevealed: false,
      isAvatarControlsEnabled: false,
      isPointerLocked: false,
      selectedLandmark: null,
      hoveredLandmark: null,
      activeLandmarkPrompt: null,
      isInteracting: false,
      hqInteriorPhase: 'outside',
      activeInteriorBuilding: null,
      hqDoorsOpen: false,
      skillsDoorsOpen: false,
      hqNearExit: false,
      hqHighlightedPanel: null,
      hqExpandedPanel: null,
      showPhysicsDebug: false,
      isAutoWalking: false,
    }),
};

const listeners = new Set<Listener>();

function update(partial: Partial<WorldState>) {
  state = { ...state, ...partial };
  listeners.forEach((listener) => listener());
}

export function useWorldStore<T>(selector?: (state: WorldState) => T): T {
  const slice = useSyncExternalStore(
    (callback) => {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    () => (selector ? selector(state) : (state as unknown as T)),
    () => (selector ? selector(state) : (state as unknown as T))
  );
  return slice;
}

export const worldStore = {
  getState: () => state,
  setState: update,
  subscribe: (listener: Listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

if (typeof window !== 'undefined') {
  (window as any).__worldStore = worldStore;
}


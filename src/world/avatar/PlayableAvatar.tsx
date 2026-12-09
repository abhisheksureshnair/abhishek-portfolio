'use client';

import React, { useRef, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getCityRoadNetwork } from '../WorldConfig';
import { getDistrictFreeRoamNavigator } from './districtFreeRoamNavigator';
import { BUILDING_ENTRANCE_MAP } from '../buildings/entranceRegistry';
import { worldStore } from '../stores/worldStore';
import { usePhysicsWorld } from '../engine/physics/PhysicsWorldProvider';
import { JoltCharacterController } from '../engine/physics/CharacterController';
import { useNavigationWorld } from '../engine/navigation/NavigationWorldProvider';
import { PlayerAutoNavigator } from '../engine/navigation/NavigationAgent';
import { urbanAudio } from '@/components/three-world/CityUrbanAudio';
import { getTreeContactShadowTexture } from '@/components/three-world/architecturalTextures';
import { avatarGameplayState } from './avatarGameplayState';

// Preload assets
useGLTF.preload('/models/characters/Soldier.glb');
useTexture.preload('/models/characters/developer_diffuse.jpg');

interface PlayableAvatarProps {
  onInteractLandmark?: (landmarkId: string) => void;
  avatarPosRef?: React.MutableRefObject<THREE.Vector3>;
  avatarQuatRef?: React.MutableRefObject<THREE.Quaternion>;
}

// Module-level static scratch objects to eliminate GC allocations
const _upAxis = new THREE.Vector3(0, 1, 0);
const _targetQuat = new THREE.Quaternion();
const _moveVec = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRgt = new THREE.Vector3();

// Physics & Controller Constants per Phase 3.0.5 GTA-Style Specification
const WALK_SPEED = 2.2; // 2.2 m/s walk speed
const SPRINT_SPEED = 5.0; // 5.0 m/s sprint speed
const ACCEL_RATE = 12.0; // 12 m/s² acceleration
const DECEL_RATE = 16.0; // 16 m/s² deceleration
const ROTATION_SPEED = 10.0; // 10 rad/s smooth turn rate
const CROSSFADE_DURATION = 0.2; // 0.2s smooth animation crossfade
const FIXED_PHYSICS_DT = 1 / 120; // Deterministic 120Hz fixed simulation step
const MAX_PHYSICS_SUBSTEPS = 12; // Cap catch-up substeps (~100ms max frame delta)

export const PlayableAvatar: React.FC<PlayableAvatarProps> = ({
  onInteractLandmark,
  avatarPosRef: externalPosRef,
  avatarQuatRef: externalQuatRef,
}) => {
  const { camera } = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);

  // Central 3x3 District Free-Roaming Navigation System & Jolt Character Controller
  const network = useMemo(() => getCityRoadNetwork(), []);
  const navigator = useMemo(() => getDistrictFreeRoamNavigator(network), [network]);
  const { engine: joltEngine } = usePhysicsWorld();
  const joltControllerRef = useRef<JoltCharacterController | null>(null);
  const { engine: navEngine } = useNavigationWorld();
  const autoNavRef = useRef<PlayerAutoNavigator>(new PlayerAutoNavigator());
  const searchParams = useSearchParams();
  const avatarPosParam = searchParams.get('avatar_pos') || searchParams.get('pos');

  const contactShadowTex = useMemo(() => getTreeContactShadowTexture(), []);

  // Spawn Point near Developer HQ on South sidewalk (or query override)
  const spawnPoint = useMemo(() => {
    if (avatarPosParam === 'crosswalk') {
      return { x: 20.0, y: 0.22, z: 13.8, heading: Math.PI / 2 };
    } else if (avatarPosParam === 'road') {
      return { x: 0.0, y: 0.22, z: 20.0, heading: 0 };
    } else if (avatarPosParam === 'avenue') {
      return { x: -20.0, y: 0.22, z: 0.0, heading: 0 };
    } else if (avatarPosParam === 'plaza') {
      return { x: -35.0, y: 0.22, z: -35.0, heading: 0 };
    } else if (avatarPosParam === 'perimeter_west') {
      return { x: -64.0, y: 0.22, z: 0.0, heading: Math.PI / 2 };
    } else if (avatarPosParam === 'perimeter_east') {
      return { x: 64.0, y: 0.22, z: 0.0, heading: -Math.PI / 2 };
    } else if (avatarPosParam === 'perimeter_north') {
      return { x: 0.0, y: 0.22, z: -64.0, heading: Math.PI };
    } else if (avatarPosParam === 'perimeter_south') {
      return { x: 0.0, y: 0.22, z: 64.0, heading: 0 };
    } else if (avatarPosParam === 'innovation') {
      const s = BUILDING_ENTRANCE_MAP.innovation.sidewalkNodePosition;
      return { x: s[0], y: s[1], z: s[2], heading: Math.PI };
    } else if (avatarPosParam === 'interaction') {
      const a = BUILDING_ENTRANCE_MAP.hq.entranceApproachPosition;
      return { x: a[0], y: a[1], z: a[2], heading: Math.PI };
    } else if (avatarPosParam === 'skills') {
      const s = BUILDING_ENTRANCE_MAP.skills.sidewalkNodePosition;
      return { x: s[0], y: s[1], z: s[2], heading: -Math.PI / 2 };
    } else if (avatarPosParam === 'career') {
      const s = BUILDING_ENTRANCE_MAP.career.sidewalkNodePosition;
      return { x: s[0], y: s[1], z: s[2], heading: Math.PI / 2 };
    } else if (avatarPosParam === 'about') {
      const s = BUILDING_ENTRANCE_MAP.about.sidewalkNodePosition;
      return { x: s[0], y: s[1], z: s[2], heading: Math.PI };
    } else if (avatarPosParam === 'contact') {
      const s = BUILDING_ENTRANCE_MAP.contact.sidewalkNodePosition;
      return { x: s[0], y: s[1], z: s[2], heading: 0 };
    } else if (avatarPosParam === 'ai') {
      const s = BUILDING_ENTRANCE_MAP.ai.sidewalkNodePosition;
      return { x: s[0], y: s[1], z: s[2], heading: 0 };
    } else if (avatarPosParam === 'cloud') {
      const s = BUILDING_ENTRANCE_MAP.cloud.sidewalkNodePosition;
      return { x: s[0], y: s[1], z: s[2], heading: 0 };
    }
    return navigator.getHQSpawn();
  }, [avatarPosParam, navigator]);

  // Internal Avatar Position & Locomotion Refs
  const posRef = useRef<THREE.Vector3>(new THREE.Vector3(spawnPoint.x, spawnPoint.y, spawnPoint.z));
  const quatRef = useRef<THREE.Quaternion>(
    new THREE.Quaternion().setFromAxisAngle(_upAxis, spawnPoint.heading)
  );
  const velocityRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const speedRef = useRef<number>(0);
  const stepTimerRef = useRef<number>(0);
  const proximityTimerRef = useRef<number>(0);
  const keysPressedRef = useRef<Record<string, boolean>>({});
  const hqSeqRef = useRef<{ step: number; doorX: number; doorWait: number }>({
    step: 0,
    doorX: 2.5,
    doorWait: 0,
  });
  const hqExitCooldownUntilRef = useRef<number>(0);
  const stuckTimerRef = useRef<number>(0);
  const hasLoggedStuckRef = useRef<boolean>(false);
  const lastSafePosRef = useRef<{ x: number; y: number; z: number }>({
    x: spawnPoint.x,
    y: spawnPoint.y,
    z: spawnPoint.z,
  });
  const safeCheckTimerRef = useRef<number>(0);
  const accumulatorRef = useRef<number>(0);
  const hqSeqElapsedRef = useRef<number>(0);

  // Initialize / dispose Jolt CharacterVirtual controller synced with current avatar position
  useEffect(() => {
    if (!joltEngine) {
      joltControllerRef.current = null;
      return;
    }
    const ctrl = new JoltCharacterController(joltEngine, [
      posRef.current.x,
      posRef.current.y,
      posRef.current.z,
    ]);
    joltControllerRef.current = ctrl;
    return () => {
      if (joltControllerRef.current === ctrl) {
        joltControllerRef.current = null;
      }
      ctrl.dispose();
    };
  }, [joltEngine]);

  // Initialize camera gameplay state behind avatar at spawn
  useEffect(() => {
    avatarGameplayState.initializeSpawn(spawnPoint.heading);
    avatarGameplayState.posX = spawnPoint.x;
    avatarGameplayState.posY = spawnPoint.y;
    avatarGameplayState.posZ = spawnPoint.z;
    if (typeof window !== 'undefined') {
      (window as any).__avatarPos = posRef.current;
      (window as any).__avatarQuat = quatRef.current;
    }
  }, [spawnPoint]);

  // Connect to external refs if supplied
  useEffect(() => {
    if (externalPosRef) externalPosRef.current = posRef.current;
    if (externalQuatRef) externalQuatRef.current = quatRef.current;
    if (rootGroupRef.current) {
      rootGroupRef.current.position.copy(posRef.current);
      rootGroupRef.current.quaternion.copy(quatRef.current);
    }
  }, [externalPosRef, externalQuatRef]);

  // Load 3D Rigged Human Model & Modern Casual Textures
  const { scene, animations } = useGLTF('/models/characters/Soldier.glb');
  const developerDiffuseMap = useTexture('/models/characters/developer_diffuse.jpg');

  useMemo(() => {
    developerDiffuseMap.flipY = false;
    developerDiffuseMap.colorSpace = THREE.SRGBColorSpace;
  }, [developerDiffuseMap]);

  // Clone skinned character hierarchy and apply modern casual developer materials
  const avatarScene = useMemo(() => {
    const cloned = clone(scene);
    // Phase 3.0.6 Section 2: 180° visual model rotation correction.
    // Soldier.glb model natively faces -Z in rest pose; rotating by PI aligns visual front with controller +Z.
    cloned.rotation.y = Math.PI;

    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if (mesh.name === 'vanguard_visor') {
          // Hide combat visor for realistic casual modern developer look
          mesh.visible = false;
        } else if (mesh.name === 'vanguard_Mesh') {
          // Apply black leather jacket, grey shirt, dark jeans, and sneaker textures
          mesh.material = new THREE.MeshStandardMaterial({
            map: developerDiffuseMap,
            roughness: 0.62,
            metalness: 0.12,
          });
        }
      }
    });

    return cloned;
  }, [scene, developerDiffuseMap]);

  useEffect(() => {
    if (avatarScene) {
      worldStore.getState().setIsAvatarReady(true);
    }
  }, [avatarScene]);

  // Animation Mixer and Locomotion Actions
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<{
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
  }>({});
  const activeActionNameRef = useRef<'idle' | 'walk' | 'run'>('idle');

  useEffect(() => {
    if (!avatarScene || animations.length === 0) return;
    const mixer = new THREE.AnimationMixer(avatarScene);
    mixerRef.current = mixer;

    const idleClip = animations.find((a) => a.name.toLowerCase().includes('idle'));
    const walkClip = animations.find((a) => a.name.toLowerCase().includes('walk'));
    const runClip = animations.find((a) => a.name.toLowerCase().includes('run'));

    if (idleClip) actionsRef.current.idle = mixer.clipAction(idleClip);
    if (walkClip) actionsRef.current.walk = mixer.clipAction(walkClip);
    if (runClip) actionsRef.current.run = mixer.clipAction(runClip);

    const initialAction = actionsRef.current.idle;
    if (initialAction) {
      initialAction.play();
      activeActionNameRef.current = 'idle';
    }

    return () => {
      mixer.stopAllAction();
    };
  }, [avatarScene, animations]);

  // Keyboard & HQ Enter/Exit Event Listeners with focus and blur guards
  useEffect(() => {
    const startHQEntry = () => {
      const { hqInteriorPhase, isInteracting, isAvatarControlsEnabled } = worldStore.getState();
      if (hqInteriorPhase !== 'outside' || isInteracting || !isAvatarControlsEnabled) return;
      if (performance.now() < hqExitCooldownUntilRef.current) return;

      const doorX = posRef.current.x >= 0 ? 2.5 : -2.5;
      hqSeqRef.current = { step: 0, doorX, doorWait: 0.38 };
      hqSeqElapsedRef.current = 0;
      accumulatorRef.current = 0;
      velocityRef.current.x = 0;
      velocityRef.current.z = 0;
      speedRef.current = 0;
      worldStore.getState().setActiveLandmarkPrompt(null);
      worldStore.getState().setActiveInteriorBuilding('hq');
      worldStore.getState().setHqDoorsOpen(true);
      worldStore.getState().setHqInteriorPhase('entering');
    };

    const startSkillsEntry = () => {
      const { hqInteriorPhase, isInteracting, isAvatarControlsEnabled } = worldStore.getState();
      if (hqInteriorPhase !== 'outside' || isInteracting || !isAvatarControlsEnabled) return;
      hqSeqRef.current = { step: 0, doorX: 0, doorWait: 0.38 };
      hqSeqElapsedRef.current = 0;
      accumulatorRef.current = 0;
      velocityRef.current.x = 0;
      velocityRef.current.z = 0;
      speedRef.current = 0;
      worldStore.getState().setActiveLandmarkPrompt(null);
      worldStore.getState().setActiveInteriorBuilding('skills');
      worldStore.getState().setSkillsDoorsOpen(true);
      worldStore.getState().setHqInteriorPhase('entering');
    };

    const startHQExit = () => {
      const { hqInteriorPhase } = worldStore.getState();
      if (hqInteriorPhase !== 'inside') return;
      const doorX = posRef.current.x >= 0 ? 2.5 : -2.5;
      hqSeqRef.current = { step: 0, doorX, doorWait: 0.38 };
      hqSeqElapsedRef.current = 0;
      accumulatorRef.current = 0;
      velocityRef.current.x = 0;
      velocityRef.current.z = 0;
      speedRef.current = 0;
      if (rootGroupRef.current) {
        rootGroupRef.current.visible = true;
      }
      worldStore.getState().setHqNearExit(false);
      worldStore.getState().setHqHighlightedPanel(null);
      worldStore.getState().setHqExpandedPanel(null);
      worldStore.getState().setHqDoorsOpen(true);
      worldStore.getState().setHqInteriorPhase('exiting');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Disregard if user is typing in an input, textarea, select, or editable element
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key) keysPressedRef.current[e.key.toLowerCase()] = true;
      if (e.code) keysPressedRef.current[e.code.toLowerCase()] = true;

      // [Backspace] Key: Optional Stuck Recovery when avatar movement is trapped
      if (e.key === 'Backspace' && worldStore.getState().stuckRecoveryAvailable) {
        e.preventDefault();
        recoverStuckAvatar();
        return;
      }

      // [E] Key: Interact with nearby portfolio landmark, HQ spatial panel, or HQ exit doorway
      if (e.key.toLowerCase() === 'e' || e.code === 'KeyE') {
        const { isInteracting, isAvatarControlsEnabled, hqInteriorPhase, hqNearExit, hqExpandedPanel } =
          worldStore.getState();
        if (isInteracting || !isAvatarControlsEnabled) return;

        if (hqInteriorPhase === 'inside') {
          if (hqExpandedPanel !== null) return;
          if (hqNearExit) {
            startHQExit();
          } else {
            window.dispatchEvent(new CustomEvent('hq-panel-interact'));
          }
          return;
        }

        if (hqInteriorPhase !== 'outside') return;
        const prompt = worldStore.getState().activeLandmarkPrompt;
        if (prompt?.id === 'hq') {
          startHQEntry();
          return;
        }
        if (prompt?.id === 'skills') {
          startSkillsEntry();
          return;
        }
        if (prompt && onInteractLandmark) {
          keysPressedRef.current = {};
          worldStore.getState().setIsInteracting(true);
          worldStore.getState().setSavedAvatarState({
            x: posRef.current.x,
            y: posRef.current.y,
            z: posRef.current.z,
            heading: 0,
          });
          onInteractLandmark(prompt.id);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key) keysPressedRef.current[e.key.toLowerCase()] = false;
      if (e.code) keysPressedRef.current[e.code.toLowerCase()] = false;
    };

    const handleBlur = () => {
      keysPressedRef.current = {};
      accumulatorRef.current = 0;
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        keysPressedRef.current = {};
        accumulatorRef.current = 0;
      }
    };

    const recoverStuckAvatar = () => {
      if (worldStore.getState().hqInteriorPhase !== 'outside') return;
      const safe = lastSafePosRef.current;
      const depen = navigator.depenetratePosition(safe.x, safe.z);
      const safeY = navigator.getGroundElevation(depen.x, depen.z);
      posRef.current.set(depen.x, safeY, depen.z);
      joltControllerRef.current?.teleport(depen.x, safeY, depen.z, 'exterior');
      velocityRef.current.x = 0;
      velocityRef.current.z = 0;
      speedRef.current = 0;
      stuckTimerRef.current = 0;
      accumulatorRef.current = 0;
      hasLoggedStuckRef.current = false;
      worldStore.getState().setStuckRecoveryAvailable(false);
    };

    const handleAutoWalkTo = (e: Event) => {
      if (worldStore.getState().hqInteriorPhase !== 'outside') return;
      const detail = (e as CustomEvent<{ x: number; y?: number; z: number }>).detail;
      if (!detail) return;
      const start: [number, number, number] = [posRef.current.x, posRef.current.y, posRef.current.z];
      const end: [number, number, number] = [detail.x, detail.y ?? 0.22, detail.z];
      if (navEngine) {
        const res = navEngine.findPath(start, end, 'exterior');
        if (res.success && res.points.length > 0) {
          autoNavRef.current.start(res.points);
          worldStore.getState().setIsAutoWalking(true);
          return;
        }
      }
      autoNavRef.current.cancel();
      worldStore.getState().setIsAutoWalking(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('hq-enter-trigger', startHQEntry);
    window.addEventListener('skills-enter-trigger', startSkillsEntry);
    window.addEventListener('hq-exit-trigger', startHQExit);
    window.addEventListener('avatar-recover-stuck', recoverStuckAvatar);
    window.addEventListener('avatar-autowalk-to', handleAutoWalkTo);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('hq-enter-trigger', startHQEntry);
      window.removeEventListener('skills-enter-trigger', startSkillsEntry);
      window.removeEventListener('hq-exit-trigger', startHQExit);
      window.removeEventListener('avatar-recover-stuck', recoverStuckAvatar);
      window.removeEventListener('avatar-autowalk-to', handleAutoWalkTo);
    };
  }, [onInteractLandmark, navigator, navEngine]);

  const lastConstraintRef = useRef<{
    isBlocked: boolean;
    contactCount: number;
    colliderId: string | null;
    contactX: number;
    contactZ: number;
    normalX: number;
    normalZ: number;
  }>({
    isBlocked: false,
    contactCount: 0,
    colliderId: null,
    contactX: 0,
    contactZ: 0,
    normalX: 0,
    normalZ: 0,
  });

  // Main Locomotion & Navigation Update Loop (Priority 1: runs first before camera follow)
  useFrame((_, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const physStart = performance.now();
    const frameDeltaMs = delta * 1000;
    const frameDt = Math.min(Math.max(delta, 0), 0.1);
    const isPointerLocked = typeof document !== 'undefined' && Boolean(document.pointerLockElement);

    // If a portfolio dashboard/modal or interior interactive lab is open, freeze avatar locomotion
    const { isInteracting, isAvatarControlsEnabled, hqInteriorPhase, hqExpandedPanel } = worldStore.getState();
    avatarGameplayState.frameDeltaMs = frameDeltaMs;
    avatarGameplayState.isPointerLocked = isPointerLocked;
    avatarGameplayState.controlsEnabled = isAvatarControlsEnabled;

    if (isInteracting || !isAvatarControlsEnabled || hqExpandedPanel !== null) {
      keysPressedRef.current = {};
      accumulatorRef.current = 0;
      velocityRef.current.x = 0;
      velocityRef.current.z = 0;
      speedRef.current = 0;
      avatarGameplayState.isMoving = false;
      avatarGameplayState.isMovingForward = false;
      avatarGameplayState.currentSpeed = 0;
      avatarGameplayState.desiredVx = 0;
      avatarGameplayState.desiredVz = 0;
      avatarGameplayState.actualVx = 0;
      avatarGameplayState.actualVz = 0;
      avatarGameplayState.posDeltaMag = 0;
      avatarGameplayState.activeKeysSummary = 'none';
      avatarGameplayState.physicsDurationMs = performance.now() - physStart;
      avatarGameplayState.freezeDiagnosis = avatarGameplayState.webglContextLost
        ? 'GL_CONTEXT_LOST'
        : isInteracting
          ? 'MODAL_INTERACTION'
          : hqExpandedPanel !== null
            ? 'HQ_PANEL_OPEN'
            : 'CONTROLS_DISABLED';

      if (rootGroupRef.current) {
        rootGroupRef.current.position.set(posRef.current.x, posRef.current.y, posRef.current.z);
        rootGroupRef.current.quaternion.copy(quatRef.current);
      }

      if (activeActionNameRef.current !== 'idle') {
        const curAct = actionsRef.current[activeActionNameRef.current];
        const idleAct = actionsRef.current.idle;
        if (curAct && idleAct && curAct !== idleAct) {
          idleAct.reset().crossFadeFrom(curAct, CROSSFADE_DURATION, true).play();
          activeActionNameRef.current = 'idle';
        }
      }
      mixerRef.current?.update(frameDt);
      return;
    }

    // Automated physical walk-in / walk-out sequence for Flagship Headquarters
    if (hqInteriorPhase === 'entering' || hqInteriorPhase === 'exiting') {
      const seq = hqSeqRef.current;
      hqSeqElapsedRef.current += frameDt;
      avatarGameplayState.activeKeysSummary = 'auto-transition';
      avatarGameplayState.freezeDiagnosis = 'ENTERING_EXITING';

      // Wait briefly for glass doors to swing open before crossing doorway
      if (seq.doorWait > 0 && hqSeqElapsedRef.current < 4.5) {
        seq.doorWait = Math.max(0, seq.doorWait - frameDt);
        if (rootGroupRef.current) {
          rootGroupRef.current.position.set(posRef.current.x, posRef.current.y, posRef.current.z);
          rootGroupRef.current.quaternion.copy(quatRef.current);
        }
        avatarGameplayState.physicsDurationMs = performance.now() - physStart;
        mixerRef.current?.update(frameDt);
        return;
      }

      const isSkills = worldStore.getState().activeInteriorBuilding === 'skills';
      const enterWaypoints: [number, number, number][] = isSkills
        ? [
            [-29.6, 0.255, 0],
            [-32.8, 0.255, 0],
            [-37.2, 0.255, 0],
          ]
        : [
            [seq.doorX, 0.22, 9.3],
            [seq.doorX, 0.22, 7.0],
            [0, 0.28, 3.8],
          ];
      const exitWaypoints: [number, number, number][] = isSkills
        ? [
            [-32.8, 0.255, 0],
            [-26.8, 0.22, 0],
          ]
        : [
            [seq.doorX, 0.22, 7.2],
            [seq.doorX, 0.22, 10.6],
          ];
      const waypoints = hqInteriorPhase === 'entering' ? enterWaypoints : exitWaypoints;
      const timedOut = hqSeqElapsedRef.current >= 4.5;
      if (timedOut) {
        seq.step = waypoints.length - 1;
      }
      const target = waypoints[Math.min(seq.step, waypoints.length - 1)];

      const dx = target[0] - posRef.current.x;
      const dz = target[2] - posRef.current.z;
      const dist = Math.hypot(dx, dz);
      const walkSpeed = 2.5;

      if (!timedOut && dist > 0.12) {
        const stepDist = Math.min(dist, walkSpeed * frameDt);
        const nx = dx / dist;
        const nz = dz / dist;
        posRef.current.x += nx * stepDist;
        posRef.current.z += nz * stepDist;
        posRef.current.y += (target[1] - posRef.current.y) * Math.min(1, frameDt * 8.0);

        const heading = Math.atan2(nx, nz);
        _targetQuat.setFromAxisAngle(_upAxis, heading);
        quatRef.current.rotateTowards(_targetQuat, ROTATION_SPEED * frameDt);

        avatarGameplayState.isMoving = true;
        avatarGameplayState.isMovingForward = true;
        avatarGameplayState.currentSpeed = walkSpeed;
        avatarGameplayState.posDeltaMag = stepDist;

        if (activeActionNameRef.current !== 'walk') {
          const curAct = actionsRef.current[activeActionNameRef.current];
          const walkAct = actionsRef.current.walk;
          if (curAct && walkAct && curAct !== walkAct) {
            walkAct.reset().crossFadeFrom(curAct, CROSSFADE_DURATION, true).play();
            activeActionNameRef.current = 'walk';
          }
        }
      } else {
        posRef.current.set(target[0], target[1], target[2]);
        if (seq.step < waypoints.length - 1) {
          seq.step += 1;
        } else if (hqInteriorPhase === 'entering') {
          _targetQuat.setFromAxisAngle(_upAxis, isSkills ? -Math.PI / 2 : Math.PI);
          quatRef.current.copy(_targetQuat);
          avatarGameplayState.isMoving = false;
          avatarGameplayState.currentSpeed = 0;
          if (rootGroupRef.current) {
            rootGroupRef.current.visible = false;
          }
          if (isSkills) {
            worldStore.getState().setSkillsDoorsOpen(false);
          } else {
            worldStore.getState().setHqDoorsOpen(false);
          }
          hqSeqElapsedRef.current = 0;
          joltControllerRef.current?.teleport(
            posRef.current.x,
            posRef.current.y,
            posRef.current.z,
            isSkills ? 'skills_interior' : 'hq_interior'
          );
          worldStore.getState().setHqInteriorPhase('inside');
        } else {
          // Arrived outside doorway: restore normal city exploration with re-entry cooldown
          hqExitCooldownUntilRef.current = performance.now() + 1500;
          avatarGameplayState.isMoving = false;
          avatarGameplayState.currentSpeed = 0;
          if (rootGroupRef.current) {
            rootGroupRef.current.visible = true;
          }
          worldStore.getState().setHqDoorsOpen(false);
          worldStore.getState().setSkillsDoorsOpen(false);
          worldStore.getState().setActiveInteriorBuilding(null);
          hqSeqElapsedRef.current = 0;
          joltControllerRef.current?.teleport(
            posRef.current.x,
            posRef.current.y,
            posRef.current.z,
            'exterior'
          );
          worldStore.getState().setHqInteriorPhase('outside');
        }
      }

      if (rootGroupRef.current) {
        rootGroupRef.current.position.set(posRef.current.x, posRef.current.y, posRef.current.z);
        rootGroupRef.current.quaternion.copy(quatRef.current);
      }
      avatarGameplayState.physicsDurationMs = performance.now() - physStart;
      mixerRef.current?.update(frameDt);
      return;
    }

    if (rootGroupRef.current) {
      rootGroupRef.current.visible = hqInteriorPhase !== 'inside';
    }

    const keys = keysPressedRef.current;
    let inputForward = 0;
    let inputStrafe = 0;

    const wDown = Boolean(keys['w'] || keys['arrowup'] || keys['keyw']);
    const sDown = Boolean(keys['s'] || keys['arrowdown'] || keys['keys']);
    const dDown = Boolean(keys['d'] || keys['arrowright'] || keys['keyd']);
    const aDown = Boolean(keys['a'] || keys['arrowleft'] || keys['keya']);

    if (wDown) inputForward += 1;
    if (sDown) inputForward -= 1;
    if (dDown) inputStrafe += 1;
    if (aDown) inputStrafe -= 1;

    const isRunning = Boolean(keys['shift'] || keys['shiftleft'] || keys['shiftright']);
    const targetMaxSpeed = isRunning ? SPRINT_SPEED : WALK_SPEED;

    avatarGameplayState.activeKeysSummary =
      !wDown && !sDown && !aDown && !dDown && !isRunning
        ? 'none'
        : `${wDown ? 'W' : ''}${aDown ? 'A' : ''}${sDown ? 'S' : ''}${dDown ? 'D' : ''}${isRunning ? '+SH' : ''}`;

    // 1. Authoritative Camera-Relative Direction (Phase 3.0.6 Section 3)
    camera.getWorldDirection(_camFwd);
    _camFwd.y = 0;
    if (_camFwd.lengthSq() > 0.0001) {
      _camFwd.normalize();
    } else {
      _camFwd.set(0, 0, -1);
    }
    _camRgt.crossVectors(_camFwd, _upAxis).normalize();

    _moveVec.set(0, 0, 0);
    _moveVec.addScaledVector(_camFwd, inputForward);
    _moveVec.addScaledVector(_camRgt, inputStrafe);

    if (_moveVec.lengthSq() > 0.001) {
      _moveVec.normalize();
    }

    const hasManualInput = _moveVec.lengthSq() > 0.001;
    if (hasManualInput && autoNavRef.current.isActive()) {
      autoNavRef.current.cancel();
      if (worldStore.getState().isAutoWalking) {
        worldStore.getState().setIsAutoWalking(false);
      }
    }

    let autoVx = 0;
    let autoVz = 0;
    let hasAutoWalk = false;
    if (!hasManualInput && hqInteriorPhase === 'outside' && autoNavRef.current.isActive()) {
      const stepVel = autoNavRef.current.computeDesiredVelocity(
        posRef.current.x,
        posRef.current.z,
        isRunning ? SPRINT_SPEED : WALK_SPEED
      );
      if (stepVel.arrived) {
        if (worldStore.getState().isAutoWalking) {
          worldStore.getState().setIsAutoWalking(false);
        }
      } else {
        autoVx = stepVel.vx;
        autoVz = stepVel.vz;
        hasAutoWalk = true;
      }
    }

    const hasInput = hasManualInput || hasAutoWalk;
    const targetVx = hasManualInput ? _moveVec.x * targetMaxSpeed : autoVx;
    const targetVz = hasManualInput ? _moveVec.z * targetMaxSpeed : autoVz;
    const rate = hasInput ? ACCEL_RATE : DECEL_RATE;

    // 2. Fixed-Timestep Simulation Accumulator (120Hz physics steps for 20/30/60 FPS parity)
    accumulatorRef.current = Math.min(
      accumulatorRef.current + frameDt,
      FIXED_PHYSICS_DT * MAX_PHYSICS_SUBSTEPS
    );

    const frameStartX = posRef.current.x;
    const frameStartZ = posRef.current.z;
    let simTime = 0;
    let substeps = 0;
    let groundY = posRef.current.y;
    const isSkillsInterior =
      hqInteriorPhase === 'inside' && worldStore.getState().activeInteriorBuilding === 'skills';

    while (accumulatorRef.current >= FIXED_PHYSICS_DT && substeps < MAX_PHYSICS_SUBSTEPS) {
      accumulatorRef.current -= FIXED_PHYSICS_DT;
      substeps += 1;
      simTime += FIXED_PHYSICS_DT;

      const diffX = targetVx - velocityRef.current.x;
      const diffZ = targetVz - velocityRef.current.z;
      const diffDist = Math.hypot(diffX, diffZ);
      const maxDeltaV = rate * FIXED_PHYSICS_DT;

      if (diffDist <= maxDeltaV) {
        velocityRef.current.x = targetVx;
        velocityRef.current.z = targetVz;
      } else {
        velocityRef.current.x += (diffX / diffDist) * maxDeltaV;
        velocityRef.current.z += (diffZ / diffDist) * maxDeltaV;
      }

      const subPrevX = posRef.current.x;
      const subPrevZ = posRef.current.z;
      const subDesiredVx = velocityRef.current.x;
      const subDesiredVz = velocityRef.current.z;
      const subPreSpeed = Math.hypot(subDesiredVx, subDesiredVz);

      let constraintResult;
      const activeJoltCtrl =
        worldStore.getState().physicsBackend === 'jolt' ? joltControllerRef.current : null;

      if (activeJoltCtrl) {
        const zone =
          hqInteriorPhase === 'inside'
            ? isSkillsInterior
              ? 'skills_interior'
              : 'hq_interior'
            : 'exterior';
        const joltRes = activeJoltCtrl.step({
          desiredVx: subDesiredVx,
          desiredVz: subDesiredVz,
          dt: FIXED_PHYSICS_DT,
          zone,
        });
        posRef.current.x = joltRes.x;
        posRef.current.y = joltRes.y;
        posRef.current.z = joltRes.z;
        groundY = joltRes.y;
        constraintResult = {
          x: joltRes.x,
          z: joltRes.z,
          vx: joltRes.vx,
          vz: joltRes.vz,
          isBlocked: joltRes.isBlocked,
          contactCount: joltRes.contactCount,
          colliderId: joltRes.colliderId,
          contactX: joltRes.contactX,
          contactZ: joltRes.contactZ,
          normalX: joltRes.normalX,
          normalZ: joltRes.normalZ,
        };

        if (hqInteriorPhase === 'inside') {
          if (isSkillsInterior) {
            const nearExit = posRef.current.x >= -33.4 && Math.abs(posRef.current.z) <= 1.6;
            if (worldStore.getState().hqNearExit !== nearExit) {
              worldStore.getState().setHqNearExit(nearExit);
            }
          } else {
            const nearExit =
              posRef.current.z >= 6.4 &&
              (Math.abs(posRef.current.x - 2.5) <= 1.6 || Math.abs(posRef.current.x + 2.5) <= 1.6);
            if (worldStore.getState().hqNearExit !== nearExit) {
              worldStore.getState().setHqNearExit(nearExit);
            }
          }
        }
      } else if (hqInteriorPhase === 'inside') {
        if (isSkillsInterior) {
          constraintResult = navigator.constrainSkillsInteriorMovement(
            subPrevX,
            subPrevZ,
            subDesiredVx,
            subDesiredVz,
            FIXED_PHYSICS_DT
          );
          posRef.current.x = constraintResult.x;
          posRef.current.z = constraintResult.z;
          posRef.current.y = 0.255;
          groundY = 0.255;

          const nearExit = posRef.current.x >= -33.4 && Math.abs(posRef.current.z) <= 1.6;
          if (worldStore.getState().hqNearExit !== nearExit) {
            worldStore.getState().setHqNearExit(nearExit);
          }
        } else {
          constraintResult = navigator.constrainHQInteriorMovement(
            subPrevX,
            subPrevZ,
            subDesiredVx,
            subDesiredVz,
            FIXED_PHYSICS_DT
          );
          posRef.current.x = constraintResult.x;
          posRef.current.z = constraintResult.z;
          const targetFloorY = navigator.getHQInteriorFloorY(posRef.current.x, posRef.current.z);
          posRef.current.y += (targetFloorY - posRef.current.y) * Math.min(1, FIXED_PHYSICS_DT * 12.0);
          groundY = targetFloorY;

          const nearExit =
            posRef.current.z >= 6.4 &&
            (Math.abs(posRef.current.x - 2.5) <= 1.6 || Math.abs(posRef.current.x + 2.5) <= 1.6);
          if (worldStore.getState().hqNearExit !== nearExit) {
            worldStore.getState().setHqNearExit(nearExit);
          }
        }
      } else {
        constraintResult = navigator.constrainMovement(
          subPrevX,
          subPrevZ,
          subDesiredVx,
          subDesiredVz,
          FIXED_PHYSICS_DT
        );

        posRef.current.x = constraintResult.x;
        posRef.current.z = constraintResult.z;
        groundY = navigator.getGroundElevation(posRef.current.x, posRef.current.z);
        const stepSnap = 1.0 - Math.exp(-24.0 * FIXED_PHYSICS_DT);
        posRef.current.y += (groundY - posRef.current.y) * stepSnap;
        if (Math.abs(groundY - posRef.current.y) < 0.002) {
          posRef.current.y = groundY;
        }
      }

      velocityRef.current.x = constraintResult.vx;
      velocityRef.current.z = constraintResult.vz;

      const subSpeed = Math.hypot(velocityRef.current.x, velocityRef.current.z);
      if (subSpeed > 0.15) {
        const heading = Math.atan2(velocityRef.current.x, velocityRef.current.z);
        _targetQuat.setFromAxisAngle(_upAxis, heading);
        quatRef.current.rotateTowards(_targetQuat, ROTATION_SPEED * FIXED_PHYSICS_DT);
      }

      lastConstraintRef.current.isBlocked = constraintResult.isBlocked;
      lastConstraintRef.current.contactCount = constraintResult.contactCount;
      lastConstraintRef.current.colliderId = constraintResult.colliderId;
      lastConstraintRef.current.contactX = constraintResult.contactX;
      lastConstraintRef.current.contactZ = constraintResult.contactZ;
      lastConstraintRef.current.normalX = constraintResult.normalX;
      lastConstraintRef.current.normalZ = constraintResult.normalZ;

      if (hqInteriorPhase === 'outside' && !constraintResult.isBlocked) {
        safeCheckTimerRef.current += FIXED_PHYSICS_DT;
        if (safeCheckTimerRef.current >= 0.35) {
          safeCheckTimerRef.current = 0;
          if (!navigator.checkBuildingCollision(posRef.current.x, posRef.current.z)) {
            lastSafePosRef.current.x = posRef.current.x;
            lastSafePosRef.current.y = posRef.current.y;
            lastSafePosRef.current.z = posRef.current.z;
          }
        }
      }

      const subDisp = Math.hypot(posRef.current.x - subPrevX, posRef.current.z - subPrevZ);
      const dotNormal = _moveVec.x * constraintResult.normalX + _moveVec.z * constraintResult.normalZ;
      const isIntentionalFlatWallPush =
        constraintResult.isBlocked &&
        dotNormal < -0.92 &&
        (hqInteriorPhase !== 'outside' || !navigator.checkBuildingCollision(posRef.current.x, posRef.current.z));

      if (hasInput && subPreSpeed > 0.4 && subDisp < 0.06 * FIXED_PHYSICS_DT && !isIntentionalFlatWallPush) {
        stuckTimerRef.current += FIXED_PHYSICS_DT;
        if (stuckTimerRef.current >= 0.45 && hqInteriorPhase === 'outside') {
          const depen = navigator.depenetratePosition(posRef.current.x, posRef.current.z);
          if (depen.moved) {
            posRef.current.x = depen.x;
            posRef.current.z = depen.z;
            posRef.current.y = navigator.getGroundElevation(depen.x, depen.z);
          }
        }
        if (stuckTimerRef.current >= 1.25) {
          if (!worldStore.getState().stuckRecoveryAvailable) {
            worldStore.getState().setStuckRecoveryAvailable(true);
          }
          if (!hasLoggedStuckRef.current) {
            hasLoggedStuckRef.current = true;
            console.warn('[PlayableAvatar] Sustained movement block detected', {
              colliderId: constraintResult.colliderId,
              position: [posRef.current.x.toFixed(2), posRef.current.z.toFixed(2)],
              attemptedDir: [_moveVec.x.toFixed(2), _moveVec.z.toFixed(2)],
              normal: [constraintResult.normalX.toFixed(2), constraintResult.normalZ.toFixed(2)],
            });
          }
        }
      } else {
        stuckTimerRef.current = 0;
        hasLoggedStuckRef.current = false;
        if (subDisp > 0.25 * FIXED_PHYSICS_DT && worldStore.getState().stuckRecoveryAvailable) {
          worldStore.getState().setStuckRecoveryAvailable(false);
        }
      }
    }

    // Throttled Landmark Proximity Check for [E] Interaction Prompt (~6Hz)
    if (hqInteriorPhase === 'outside') {
      proximityTimerRef.current += frameDt;
      if (proximityTimerRef.current >= 0.16) {
        proximityTimerRef.current = 0;
        const nearbyLandmark = navigator.checkLandmarkProximity(
          posRef.current.x,
          posRef.current.z
        );
        const curPrompt = worldStore.getState().activeLandmarkPrompt;
        const isHqCooldown =
          (nearbyLandmark?.id === 'hq' || nearbyLandmark?.id === 'skills') &&
          performance.now() < hqExitCooldownUntilRef.current;

        if (nearbyLandmark && !isHqCooldown && (!curPrompt || curPrompt.id !== nearbyLandmark.id)) {
          worldStore.getState().setActiveLandmarkPrompt({
            id: nearbyLandmark.id,
            name: nearbyLandmark.name,
            subtitle: nearbyLandmark.subtitle,
          });
        } else if ((!nearbyLandmark || isHqCooldown) && curPrompt) {
          worldStore.getState().setActiveLandmarkPrompt(null);
        }
      }
    }

    const postSpeed = Math.hypot(velocityRef.current.x, velocityRef.current.z);
    speedRef.current = postSpeed;
    const isMoving = postSpeed > 0.15;
    const actualDx = posRef.current.x - frameStartX;
    const actualDz = posRef.current.z - frameStartZ;
    const actualDisp = Math.hypot(actualDx, actualDz);
    const lc = lastConstraintRef.current;

    // Publish full movement, timing & freeze telemetry (zero allocations)
    avatarGameplayState.isMoving = isMoving;
    avatarGameplayState.isMovingForward = hasInput && inputForward > 0 && isMoving;
    avatarGameplayState.currentSpeed = postSpeed;
    avatarGameplayState.isSprinting = isRunning && postSpeed > 2.8;
    avatarGameplayState.isGrounded = Math.abs(posRef.current.y - groundY) < 0.08;
    avatarGameplayState.groundElevation = groundY;
    avatarGameplayState.posX = posRef.current.x;
    avatarGameplayState.posY = posRef.current.y;
    avatarGameplayState.posZ = posRef.current.z;
    avatarGameplayState.isColliding = lc.isBlocked;
    avatarGameplayState.contactCount = lc.contactCount;
    avatarGameplayState.lastColliderId = lc.colliderId;
    avatarGameplayState.lastContactX = lc.contactX;
    avatarGameplayState.lastContactZ = lc.contactZ;
    avatarGameplayState.lastNormalX = lc.normalX;
    avatarGameplayState.lastNormalZ = lc.normalZ;
    avatarGameplayState.lastMoveDirX = hasInput ? _moveVec.x : 0;
    avatarGameplayState.lastMoveDirZ = hasInput ? _moveVec.z : 0;
    avatarGameplayState.desiredVx = targetVx;
    avatarGameplayState.desiredVz = targetVz;
    avatarGameplayState.actualVx = simTime > 1e-5 ? actualDx / simTime : velocityRef.current.x;
    avatarGameplayState.actualVz = simTime > 1e-5 ? actualDz / simTime : velocityRef.current.z;
    avatarGameplayState.posDeltaMag = actualDisp;
    avatarGameplayState.physicsDurationMs = performance.now() - physStart;
    avatarGameplayState.freezeDiagnosis = avatarGameplayState.webglContextLost
      ? 'GL_CONTEXT_LOST'
      : stuckTimerRef.current >= 1.25
        ? `STUCK:${lc.colliderId ?? 'unknown'}`
        : lc.isBlocked && actualDisp < 0.002 && hasInput
          ? `BLOCKED:${lc.colliderId ?? 'wall'}`
          : frameDeltaMs > 80
            ? 'LONG_FRAME'
            : 'OK';

    // Sync 3D transforms
    if (rootGroupRef.current) {
      rootGroupRef.current.position.set(posRef.current.x, posRef.current.y, posRef.current.z);
      rootGroupRef.current.quaternion.copy(quatRef.current);
    }

    if (typeof window !== 'undefined') {
      (window as any).__avatarPos = posRef.current;
      (window as any).__avatarQuat = quatRef.current;
      (window as any).__avatarVelocity = velocityRef.current;
      (window as any).__avatarSpeed = postSpeed;
    }

    // 5. Animation State Machine: Idle -> Walk -> Run with smooth crossfading
    const isSprinting = isRunning && postSpeed > 2.8;
    const targetAction: 'idle' | 'walk' | 'run' = !isMoving
      ? 'idle'
      : isSprinting
        ? 'run'
        : 'walk';

    if (activeActionNameRef.current !== targetAction) {
      const curAct = actionsRef.current[activeActionNameRef.current];
      const nextAct = actionsRef.current[targetAction];
      if (curAct && nextAct && curAct !== nextAct) {
        nextAct.reset();
        nextAct.crossFadeFrom(curAct, CROSSFADE_DURATION, true);
        nextAct.play();
        activeActionNameRef.current = targetAction;
      }
    }

    // 6. Dynamic Stride Timescale (Synchronizes leg stride frequency to ground velocity to eliminate foot sliding)
    if (isMoving) {
      if (actionsRef.current.walk) {
        actionsRef.current.walk.timeScale = Math.max(0.6, Math.min(1.5, postSpeed / WALK_SPEED));
      }
      if (actionsRef.current.run) {
        actionsRef.current.run.timeScale = Math.max(0.7, Math.min(1.6, postSpeed / SPRINT_SPEED));
      }

      // Footstep Sound Cadence synchronized with locomotion speed
      const stepRate = isSprinting
        ? (postSpeed / SPRINT_SPEED) * 5.0
        : (postSpeed / WALK_SPEED) * 3.2;
      stepTimerRef.current += frameDt * stepRate;
      if (stepTimerRef.current >= 1.0) {
        stepTimerRef.current -= 1.0;
        urbanAudio.playFootstep(isSprinting);
      }
    } else {
      stepTimerRef.current = 0;
    }

    // Update Skeletal Animation Mixer
    mixerRef.current?.update(frameDt);
  }); // Default priority: runs with frame loop, preserving R3F automatic scene render

  return (
    <group ref={rootGroupRef} position={[spawnPoint.x, spawnPoint.y, spawnPoint.z]}>
      {/* Soft Contact Ambient Radial Shadow Decal on Pavement */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.9, 0.9]} />
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          opacity={0.65}
          depthWrite={false}
        />
      </mesh>

      {/* Rigged Photorealistic Character Model */}
      <primitive object={avatarScene} />
    </group>
  );
};

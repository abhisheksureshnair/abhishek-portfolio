'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFrame } from '@react-three/fiber';
import { useWorldStore, worldStore } from '../stores/worldStore';
import { getCityRoadNetwork } from '../WorldConfig';
import { getDistrictFreeRoamNavigator } from './districtFreeRoamNavigator';
import { avatarGameplayState } from './avatarGameplayState';
import * as THREE from 'three';

const _unitBoxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
const _ringGeo = new THREE.RingGeometry(0.95, 1.0, 24);
const _aabbLineMat = new THREE.LineBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.7 });
const _boundsLineMat = new THREE.LineBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.65 });
const _circleMat = new THREE.MeshBasicMaterial({ color: '#f97316', side: THREE.DoubleSide });

/**
 * Visual Boundary & Collision Debug Overlay (Toggle with F8 or ?boundary=true).
 * Disabled by default in normal gameplay for zero rendering overhead.
 */
export const PlayableBoundaryDebug: React.FC = () => {
  const showNavDebug = useWorldStore((s) => s.showNavDebug);
  const showCollisionDebug = useWorldStore((s) => s.showCollisionDebug);
  const searchParams = useSearchParams();
  const showBoundaryParam =
    searchParams.get('boundary') === 'true' || searchParams.get('show_boundary') === 'true';

  const isVisible = showCollisionDebug || showNavDebug || showBoundaryParam;

  const network = useMemo(() => getCityRoadNetwork(), []);
  const navigator = useMemo(() => getDistrictFreeRoamNavigator(network), [network]);

  const capsuleRef = useRef<THREE.Mesh>(null);
  const capsuleMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const contactRef = useRef<THREE.Mesh>(null);
  const normalArrowRef = useRef<THREE.Mesh>(null);
  const moveArrowRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (!isVisible) return;
    const avatarPos = typeof window !== 'undefined' ? (window as any).__avatarPos : null;
    if (!avatarPos || !capsuleRef.current || !capsuleMatRef.current) return;

    capsuleRef.current.position.set(
      avatarPos.x,
      avatarPos.y + navigator.avatarHeight / 2,
      avatarPos.z
    );
    capsuleMatRef.current.color.set(avatarGameplayState.isColliding ? '#f59e0b' : '#22c55e');

    if (moveArrowRef.current) {
      const mx = avatarGameplayState.lastMoveDirX;
      const mz = avatarGameplayState.lastMoveDirZ;
      const hasMove = Math.hypot(mx, mz) > 0.05;
      moveArrowRef.current.visible = hasMove;
      if (hasMove) {
        moveArrowRef.current.position.set(
          avatarPos.x + mx * 0.65,
          avatarPos.y + 0.35,
          avatarPos.z + mz * 0.65
        );
        moveArrowRef.current.rotation.y = Math.atan2(mx, mz);
      }
    }

    if (contactRef.current && normalArrowRef.current) {
      contactRef.current.visible = avatarGameplayState.isColliding;
      normalArrowRef.current.visible = avatarGameplayState.isColliding;
      if (avatarGameplayState.isColliding) {
        contactRef.current.position.set(
          avatarGameplayState.lastContactX,
          avatarPos.y + 0.35,
          avatarGameplayState.lastContactZ
        );
        const nx = avatarGameplayState.lastNormalX;
        const nz = avatarGameplayState.lastNormalZ;
        normalArrowRef.current.position.set(
          avatarGameplayState.lastContactX + nx * 0.45,
          avatarPos.y + 0.35,
          avatarGameplayState.lastContactZ + nz * 0.45
        );
        normalArrowRef.current.rotation.y = Math.atan2(nx, nz);
      }
    }
  });

  if (!isVisible) return null;

  const { minX, maxX, minZ, maxZ } = navigator.bounds;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  return (
    <group name="playable-boundary-debug">
      {/* Outer District Perimeter Wireframe Box */}
      <lineSegments
        position={[centerX, 0.25, centerZ]}
        scale={[width, 0.2, depth]}
        geometry={_unitBoxEdges}
        material={_boundsLineMat}
      />

      {/* Building & Forecourt AABB Collision Footprints (Red) */}
      {navigator.colliders.map((c) => {
        const cWidth = c.maxX - c.minX;
        const cDepth = c.maxZ - c.minZ;
        const cx = (c.minX + c.maxX) / 2;
        const cz = (c.minZ + c.maxZ) / 2;
        return (
          <lineSegments
            key={c.id}
            position={[cx, 0.35, cz]}
            scale={[cWidth, 0.4, cDepth]}
            geometry={_unitBoxEdges}
            material={_aabbLineMat}
          />
        );
      })}

      {/* Circular Obstacle Colliders (Orange) */}
      {navigator.circleColliders.map((cc) => (
        <mesh
          key={cc.id}
          position={[cc.x, 0.35, cc.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[cc.radius, cc.radius, 1]}
          geometry={_ringGeo}
          material={_circleMat}
        />
      ))}

      {/* Live Avatar Capsule Collider (Green = Clear, Amber = Colliding) */}
      <mesh ref={capsuleRef} position={[0, 1.1, 13.8]}>
        <cylinderGeometry
          args={[navigator.avatarRadius, navigator.avatarRadius, navigator.avatarHeight, 16, 1, true]}
        />
        <meshBasicMaterial ref={capsuleMatRef} color="#22c55e" wireframe />
      </mesh>

      {/* Desired Movement Direction Indicator (Cyan) */}
      <mesh ref={moveArrowRef} visible={false}>
        <boxGeometry args={[0.08, 0.08, 0.9]} />
        <meshBasicMaterial color="#22d3ee" />
      </mesh>

      {/* Collision Contact Point (Yellow) & Outward Normal (Magenta) */}
      <mesh ref={contactRef} visible={false}>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshBasicMaterial color="#facc15" />
      </mesh>
      <mesh ref={normalArrowRef} visible={false}>
        <boxGeometry args={[0.06, 0.06, 0.8]} />
        <meshBasicMaterial color="#e879f9" />
      </mesh>
    </group>
  );
};

/**
 * Optional 2D Movement & Collision Telemetry Debug Overlay (Toggle with F8) + Stuck Recovery Banner
 */
export const MovementDebugOverlay: React.FC = () => {
  const showCollisionDebug = useWorldStore((s) => s.showCollisionDebug);
  const stuckRecoveryAvailable = useWorldStore((s) => s.stuckRecoveryAvailable);
  const cameraMode = useWorldStore((s) => s.cameraMode);
  const fps = useWorldStore((s) => s.performanceStats.fps);

  const [snapshot, setSnapshot] = useState({
    x: 0,
    y: 0.22,
    z: 13.8,
    speed: 0,
    grounded: true,
    groundY: 0.22,
    contacts: 0,
    blocked: false,
    colliderId: null as string | null,
    sprinting: false,
    desiredSpeed: 0,
    actualSpeed: 0,
    posDelta: 0,
    frameMs: 0,
    physMs: 0,
    camMs: 0,
    pointerLocked: false,
    controlsEnabled: false,
    keys: 'none',
    glLost: false,
    diagnosis: 'OK',
  });

  useEffect(() => {
    if (!showCollisionDebug) return;
    const id = window.setInterval(() => {
      setSnapshot({
        x: avatarGameplayState.posX,
        y: avatarGameplayState.posY,
        z: avatarGameplayState.posZ,
        speed: avatarGameplayState.currentSpeed,
        grounded: avatarGameplayState.isGrounded,
        groundY: avatarGameplayState.groundElevation,
        contacts: avatarGameplayState.contactCount,
        blocked: avatarGameplayState.isColliding,
        colliderId: avatarGameplayState.lastColliderId,
        sprinting: avatarGameplayState.isSprinting,
        desiredSpeed: Math.hypot(avatarGameplayState.desiredVx, avatarGameplayState.desiredVz),
        actualSpeed: Math.hypot(avatarGameplayState.actualVx, avatarGameplayState.actualVz),
        posDelta: avatarGameplayState.posDeltaMag,
        frameMs: avatarGameplayState.frameDeltaMs,
        physMs: avatarGameplayState.physicsDurationMs,
        camMs: avatarGameplayState.cameraDurationMs,
        pointerLocked: avatarGameplayState.isPointerLocked,
        controlsEnabled: avatarGameplayState.controlsEnabled,
        keys: avatarGameplayState.activeKeysSummary,
        glLost: avatarGameplayState.webglContextLost,
        diagnosis: avatarGameplayState.freezeDiagnosis,
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [showCollisionDebug]);

  return (
    <>
      {/* Optional Stuck Recovery Action Pill (shown only when trapped for >1.25s) */}
      {cameraMode === 'avatar' && stuckRecoveryAvailable && (
        <div className="fixed bottom-36 left-1/2 -translate-x-1/2 z-40 pointer-events-auto select-none">
          <button
            onClick={(e) => {
              e.currentTarget.blur();
              window.dispatchEvent(new CustomEvent('avatar-recover-stuck'));
            }}
            className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-amber-500/95 hover:bg-amber-400 text-slate-950 font-mono font-bold text-xs shadow-2xl border border-amber-200/70 cursor-pointer transition-transform active:scale-95"
          >
            <span>Movement Blocked — Recover to Safe Position</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-950/20 text-[10px]">Backspace</kbd>
          </button>
        </div>
      )}

      {/* Optional F8 Collision & Locomotion Telemetry Card */}
      {showCollisionDebug && (
        <aside
          aria-label="Avatar Collision & Movement Debug Overlay"
          className="fixed bottom-20 left-4 z-30 pointer-events-auto select-none w-72 rounded-2xl bg-slate-950/90 border border-amber-400/40 backdrop-blur-md p-3 font-mono text-[11px] text-zinc-200 shadow-2xl space-y-1"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-bold text-amber-300 uppercase tracking-wider text-[10px]">
              Movement & Freeze Debug [F8]
            </span>
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                worldStore.getState().toggleCollisionDebug();
              }}
              className="text-zinc-400 hover:text-white text-[10px] px-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Status:</span>
            <span className={snapshot.diagnosis === 'OK' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
              {snapshot.diagnosis}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Coords (X,Y,Z):</span>
            <span className="text-cyan-300">
              {snapshot.x.toFixed(2)}, {snapshot.y.toFixed(2)}, {snapshot.z.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Des / Act Vel:</span>
            <span className={snapshot.sprinting ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
              {snapshot.desiredSpeed.toFixed(2)} / {snapshot.actualSpeed.toFixed(2)} m/s
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Delta / SurfY:</span>
            <span className="text-zinc-200">
              {snapshot.posDelta.toFixed(3)}m | {snapshot.grounded ? 'GND' : 'AIR'} {snapshot.groundY.toFixed(2)}m
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Contacts:</span>
            <span className={snapshot.contacts > 0 ? 'text-amber-300' : 'text-zinc-300'}>
              {snapshot.contacts} {snapshot.colliderId ? `(${snapshot.colliderId})` : ''}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Timing (F/P/C):</span>
            <span className="text-zinc-200">
              {snapshot.frameMs.toFixed(1)} / {snapshot.physMs.toFixed(2)} / {snapshot.camMs.toFixed(2)} ms
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Lock / Ctrl / GL:</span>
            <span className="text-zinc-300">
              {snapshot.pointerLocked ? 'LOCK' : 'FREE'} | {snapshot.controlsEnabled ? 'ON' : 'OFF'} | {snapshot.glLost ? 'LOST' : 'OK'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Keys / FPS:</span>
            <span className="text-cyan-300 truncate max-w-[160px]" title={snapshot.keys}>
              {snapshot.keys} ({fps})
            </span>
          </div>
        </aside>
      )}
    </>
  );
};

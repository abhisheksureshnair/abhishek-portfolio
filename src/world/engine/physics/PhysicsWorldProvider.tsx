'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { JoltPhysicsEngine } from './JoltPhysicsEngine';
import { PhysicsTelemetry } from './PhysicsTypes';
import { useWorldStore, worldStore } from '../../stores/worldStore';

interface PhysicsWorldContextValue {
  engine: JoltPhysicsEngine | null;
  status: PhysicsTelemetry['status'];
}

const PhysicsWorldContext = createContext<PhysicsWorldContextValue>({
  engine: null,
  status: 'idle',
});

export function usePhysicsWorld(): PhysicsWorldContextValue {
  return useContext(PhysicsWorldContext);
}

interface PhysicsWorldProviderProps {
  children?: React.ReactNode;
}

export const PhysicsWorldProvider: React.FC<PhysicsWorldProviderProps> = ({ children }) => {
  const physicsBackend = useWorldStore((s) => s.physicsBackend);
  const [engine, setEngine] = useState<JoltPhysicsEngine | null>(null);
  const [status, setStatus] = useState<PhysicsTelemetry['status']>('idle');
  const engineRef = useRef<JoltPhysicsEngine | null>(null);
  const telemetryAccumRef = useRef<number>(0);

  useEffect(() => {
    if (physicsBackend !== 'jolt') {
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
      setEngine(null);
      setStatus('idle');
      worldStore.getState().setPhysicsTelemetry({
        backend: 'legacy',
        status: 'ready',
        wasmInitMs: 0,
        stepMs: 0,
        bodyCount: 0,
        activeContacts: 0,
        grounded: true,
        errorMessage: null,
      });
      return;
    }

    let cancelled = false;
    const joltEngine = new JoltPhysicsEngine();
    setStatus('initializing');
    worldStore.getState().setPhysicsTelemetry({
      backend: 'jolt',
      status: 'initializing',
      wasmInitMs: 0,
      stepMs: 0,
      bodyCount: 0,
      activeContacts: 0,
      grounded: true,
      errorMessage: null,
    });

    joltEngine
      .init()
      .then(() => {
        if (cancelled) {
          joltEngine.dispose();
          return;
        }
        joltEngine.registerWorldColliders();
        engineRef.current = joltEngine;
        setEngine(joltEngine);
        setStatus('ready');
        worldStore.getState().setPhysicsTelemetry(joltEngine.getTelemetry());
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[PhysicsWorldProvider] Jolt WASM init failed, falling back to legacy solver:', msg);
        joltEngine.dispose();
        engineRef.current = null;
        setEngine(null);
        setStatus('fallback');
        worldStore.getState().setPhysicsBackend('legacy');
        worldStore.getState().setPhysicsTelemetry({
          backend: 'legacy',
          status: 'fallback',
          wasmInitMs: 0,
          stepMs: 0,
          bodyCount: 0,
          activeContacts: 0,
          grounded: true,
          errorMessage: msg,
        });
      });

    return () => {
      cancelled = true;
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
      setEngine(null);
    };
  }, [physicsBackend]);

  // Step Jolt broadphase/rigidbodies at fixed 60Hz and sample telemetry at 1Hz
  useFrame((_, delta) => {
    const active = engineRef.current;
    if (!active) return;

    active.step(Math.min(delta, 0.05));

    telemetryAccumRef.current += delta;
    if (telemetryAccumRef.current >= 1.0) {
      telemetryAccumRef.current = 0;
      const t = active.getTelemetry();
      const prev = worldStore.getState().physicsTelemetry;
      worldStore.getState().setPhysicsTelemetry({
        ...t,
        activeContacts: prev.activeContacts,
        grounded: prev.grounded,
      });
    }
  });

  return (
    <PhysicsWorldContext.Provider value={{ engine, status }}>
      {children}
    </PhysicsWorldContext.Provider>
  );
};

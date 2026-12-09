'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RecastNavigationEngine } from './RecastNavigationEngine';
import { NavigationTelemetry } from './NavigationTypes';
import { createDefaultNavigationTelemetry } from './NavigationTelemetry';
import { useWorldStore, worldStore } from '../../stores/worldStore';

interface NavigationWorldContextValue {
  engine: RecastNavigationEngine | null;
  status: NavigationTelemetry['status'];
}

const NavigationWorldContext = createContext<NavigationWorldContextValue>({
  engine: null,
  status: 'idle',
});

export function useNavigationWorld(): NavigationWorldContextValue {
  return useContext(NavigationWorldContext);
}

interface NavigationWorldProviderProps {
  children?: React.ReactNode;
}

export const NavigationWorldProvider: React.FC<NavigationWorldProviderProps> = ({
  children,
}) => {
  const navigationBackend = useWorldStore((s) => s.navigationBackend);
  const [engine, setEngine] = useState<RecastNavigationEngine | null>(null);
  const [status, setStatus] = useState<NavigationTelemetry['status']>('idle');
  const engineRef = useRef<RecastNavigationEngine | null>(null);
  const telemetryAccumRef = useRef<number>(0);

  useEffect(() => {
    if (navigationBackend !== 'recast') {
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
      setEngine(null);
      setStatus('ready');
      worldStore.getState().setNavigationTelemetry({
        ...createDefaultNavigationTelemetry(),
        backend: 'graph-fallback',
        status: 'ready',
      });
      return;
    }

    let cancelled = false;
    const recastEngine = new RecastNavigationEngine();
    setStatus('initializing');
    worldStore.getState().setNavigationTelemetry({
      ...createDefaultNavigationTelemetry(),
      backend: 'recast',
      status: 'initializing',
    });

    recastEngine
      .init()
      .then(() => {
        if (cancelled) {
          recastEngine.dispose();
          return;
        }
        recastEngine.buildWorldNavMesh();
        engineRef.current = recastEngine;
        setEngine(recastEngine);
        setStatus('ready');
        worldStore.getState().setNavigationTelemetry(recastEngine.getTelemetry());
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[NavigationWorldProvider] Recast WASM init failed, falling back to graph:', msg);
        recastEngine.dispose();
        engineRef.current = null;
        setEngine(null);
        setStatus('fallback');
        worldStore.getState().setNavigationBackend('graph-fallback');
        worldStore.getState().setNavigationTelemetry({
          ...createDefaultNavigationTelemetry(),
          backend: 'graph-fallback',
          status: 'fallback',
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
  }, [navigationBackend]);

  // Update crowd (if agents active) & sample navigation telemetry at 1Hz
  useFrame((_, delta) => {
    const active = engineRef.current;
    if (!active) return;

    const crowd = active.getCrowdManager();
    if (crowd && crowd.getAgentCount() > 0) {
      crowd.update(delta);
    }

    telemetryAccumRef.current += delta;
    if (telemetryAccumRef.current >= 1.0) {
      telemetryAccumRef.current = 0;
      worldStore.getState().setNavigationTelemetry(active.getTelemetry());
    }
  });

  return (
    <NavigationWorldContext.Provider value={{ engine, status }}>
      {children}
    </NavigationWorldContext.Provider>
  );
};

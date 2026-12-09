'use client';

import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { WorldEngine } from './WorldEngine';
import { usePhysicsWorld } from '../physics/PhysicsWorldProvider';
import { avatarGameplayState } from '../../avatar/avatarGameplayState';
import { useWorldStore, worldStore } from '../../stores/worldStore';

interface WorldEngineProviderProps {
  children?: React.ReactNode;
}

/**
 * Coordinates the WorldEngine lifecycle, 80m chunk streaming,
 * incremental Jolt collider hooks, and 1 Hz telemetry publishing.
 */
export const WorldEngineProvider: React.FC<WorldEngineProviderProps> = ({ children }) => {
  const { engine: physicsEngine, status: physicsStatus } = usePhysicsWorld();
  const effectiveQuality = useWorldStore((s) => s.effectiveQuality);
  const worldEngineRef = useRef<WorldEngine | null>(null);
  const stepAccumRef = useRef(0);
  const telemetryAccumRef = useRef(0);

  if (!worldEngineRef.current) {
    worldEngineRef.current = new WorldEngine();
    worldEngineRef.current.initialize();
  }

  useEffect(() => {
    const we = worldEngineRef.current;
    if (!we) return;

    if (physicsEngine && physicsStatus === 'ready') {
      we.chunkManager.attachPhysicsHooks({
        addChunkBodies: (chunkId, descriptors) =>
          physicsEngine.addChunkBodies(chunkId, descriptors),
        removeChunkBodies: (chunkId) => physicsEngine.removeChunkBodies(chunkId),
        getStreamedBodyCount: () => physicsEngine.getStreamedBodyCount(),
      });
      we.markReady();

      we.chunkManager.update(
        avatarGameplayState.posX,
        avatarGameplayState.posZ,
        0,
        0,
        effectiveQuality,
        performance.now()
      );
      worldStore.getState().setStreamingTelemetry(we.getTelemetry());
    } else if (physicsStatus === 'error') {
      we.chunkManager.attachPhysicsHooks(null);
      we.markDegraded();
      worldStore.getState().setStreamingTelemetry(we.getTelemetry());
    }
  }, [physicsEngine, physicsStatus, effectiveQuality]);

  useEffect(() => {
    return () => {
      if (worldEngineRef.current) {
        worldEngineRef.current.dispose();
        worldEngineRef.current = null;
      }
    };
  }, []);

  useFrame((_, delta) => {
    const we = worldEngineRef.current;
    if (!we) return;

    stepAccumRef.current += delta;
    if (stepAccumRef.current >= 0.125) {
      stepAccumRef.current = 0;
      we.chunkManager.update(
        avatarGameplayState.posX,
        avatarGameplayState.posZ,
        avatarGameplayState.actualVx,
        avatarGameplayState.actualVz,
        effectiveQuality,
        performance.now()
      );
    }

    telemetryAccumRef.current += delta;
    if (telemetryAccumRef.current >= 1.0) {
      telemetryAccumRef.current = 0;
      worldStore.getState().setStreamingTelemetry(we.getTelemetry());
    }
  });

  return <>{children}</>;
};

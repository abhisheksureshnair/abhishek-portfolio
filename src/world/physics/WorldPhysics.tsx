'use client';

import React from 'react';
import { PhysicsWorldProvider } from '../engine/physics/PhysicsWorldProvider';
import { PhysicsDebugRenderer } from '../engine/physics/PhysicsDebugRenderer';

interface WorldPhysicsProps {
  children?: React.ReactNode;
}

/**
 * WorldPhysics Container
 * Hosts the single JoltPhysics.js WASM world per active 3D World instance,
 * with automatic fallback to the deterministic spatial-grid solver if needed.
 */
export const WorldPhysics: React.FC<WorldPhysicsProps> = ({ children }) => {
  return (
    <PhysicsWorldProvider>
      {children}
      <PhysicsDebugRenderer />
    </PhysicsWorldProvider>
  );
};

import React from 'react';

interface WorldPhysicsProps {
  children?: React.ReactNode;
}

/**
 * WorldPhysics Container
 * Avatar collision & ground contact are handled by the deterministic spatial-grid
 * swept capsule solver in DistrictFreeRoamNavigator (zero WASM step overhead).
 */
export const WorldPhysics: React.FC<WorldPhysicsProps> = ({ children }) => {
  return <>{children}</>;
};

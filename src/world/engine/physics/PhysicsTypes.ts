export type PhysicsBackend = 'jolt' | 'legacy';

export type PhysicsStatus = 'idle' | 'initializing' | 'ready' | 'fallback' | 'error';

export type PhysicsZone = 'ground' | 'exterior' | 'hq_interior' | 'skills_interior';

export type ColliderShapeType = 'box' | 'cylinder' | 'capsule' | 'sphere';

export interface ColliderShapeDescriptor {
  type: ColliderShapeType;
  /** Half-extents for box [hx, hy, hz] */
  halfExtents?: [number, number, number];
  /** Radius for cylinder, capsule, sphere */
  radius?: number;
  /** Half-height for cylinder or capsule */
  halfHeight?: number;
}

export interface PhysicsBodyDescriptor {
  id: string;
  name: string;
  zone: PhysicsZone;
  layer: number;
  motionType: 'static' | 'kinematic' | 'dynamic';
  position: [number, number, number];
  rotation?: [number, number, number, number];
  shape: ColliderShapeDescriptor;
  friction?: number;
  restitution?: number;
  isSensor?: boolean;
}

export interface CharacterStepInput {
  desiredVx: number;
  desiredVz: number;
  dt: number;
  zone: 'exterior' | 'hq_interior' | 'skills_interior';
  jumpRequested?: boolean;
}

export interface CharacterStepResult {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  isBlocked: boolean;
  contactCount: number;
  colliderId: string | null;
  colliderLayer: number | null;
  contactX: number;
  contactY: number;
  contactZ: number;
  normalX: number;
  normalY: number;
  normalZ: number;
}

export interface PhysicsRaycastHit {
  hit: boolean;
  fraction: number;
  position: [number, number, number];
  normal: [number, number, number];
  bodyId: string | null;
}

export interface PhysicsTelemetry {
  backend: PhysicsBackend;
  status: PhysicsStatus;
  wasmInitMs: number;
  stepMs: number;
  bodyCount: number;
  activeContacts: number;
  grounded: boolean;
  errorMessage: string | null;
}

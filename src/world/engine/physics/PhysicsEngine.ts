import { PhysicsBodyDescriptor, PhysicsRaycastHit, PhysicsTelemetry } from './PhysicsTypes';

export interface IPhysicsEngine {
  init(): Promise<void>;
  step(dt: number): void;
  registerWorldColliders(): void;
  addBody(desc: PhysicsBodyDescriptor): void;
  castRay(
    origin: [number, number, number],
    direction: [number, number, number],
    maxDistance: number
  ): PhysicsRaycastHit;
  getTelemetry(): PhysicsTelemetry;
  dispose(): void;
}

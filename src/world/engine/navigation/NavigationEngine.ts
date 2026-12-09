import { NavPathResult, NavigationTelemetry } from './NavigationTypes';

export interface INavigationEngine {
  init(): Promise<void>;
  buildWorldNavMesh(): void;
  findPath(
    start: [number, number, number],
    end: [number, number, number]
  ): NavPathResult;
  findNearestPoint(point: [number, number, number]): [number, number, number] | null;
  isReachable(
    start: [number, number, number],
    end: [number, number, number]
  ): boolean;
  getTelemetry(): NavigationTelemetry;
  dispose(): void;
}

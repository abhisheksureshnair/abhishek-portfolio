import { ChunkLifecycleState, LODTier, WorldRegionId } from '../core/EngineTypes';
import { PhysicsBodyDescriptor } from '../physics/PhysicsTypes';

export interface WorldChunkDescriptor {
  id: string;
  cx: number;
  cz: number;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  center: [number, number];
  region: WorldRegionId;
  isPlayable: boolean;
  parcelIds: string[];
  staticColliders: PhysicsBodyDescriptor[];
  state: ChunkLifecycleState;
  activeLOD: LODTier;
  lastUsedMs: number;
}

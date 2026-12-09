import { DEFAULT_STREAMING_CONFIG, EXPANDED_PLAYABLE_BOUNDS } from '../core/EngineConfig';
import { WorldRegionId } from '../core/EngineTypes';
import { COLLISION_LAYERS } from '../physics/CollisionLayers';
import { PhysicsBodyDescriptor } from '../physics/PhysicsTypes';
import { getAllCityParcels } from '../../layout/parcelGenerator';
import { chunkIdFromCoord, worldToChunkCoord } from '../spatial/WorldGrid';
import { WorldChunkDescriptor } from './WorldChunk';

function classifyChunkRegion(centerX: number, centerZ: number): WorldRegionId {
  const m = Math.max(Math.abs(centerX), Math.abs(centerZ));
  if (m <= 80) return 'central';
  if (m <= 160) return 'zone_a';
  if (m <= 400) return 'outer_city';
  return 'coastal';
}

function isChunkPlayable(minX: number, maxX: number, minZ: number, maxZ: number): boolean {
  return (
    maxX > EXPANDED_PLAYABLE_BOUNDS.minX &&
    minX < EXPANDED_PLAYABLE_BOUNDS.maxX &&
    maxZ > EXPANDED_PLAYABLE_BOUNDS.minZ &&
    minZ < EXPANDED_PLAYABLE_BOUNDS.maxZ
  );
}

/**
 * Generates and stores deterministic descriptors for all 100 (10x10) 80m x 80m chunks
 * across [-400m, +400m], assigning each Zone A building parcel to a single owner chunk.
 */
export class ChunkRegistry {
  private readonly chunks = new Map<string, WorldChunkDescriptor>();

  constructor(config = DEFAULT_STREAMING_CONFIG) {
    const size = config.chunkSizeMeters;

    for (let cx = config.gridMinCoord; cx <= config.gridMaxCoord; cx++) {
      for (let cz = config.gridMinCoord; cz <= config.gridMaxCoord; cz++) {
        const minX = cx * size;
        const maxX = minX + size;
        const minZ = cz * size;
        const maxZ = minZ + size;
        const centerX = (minX + maxX) / 2;
        const centerZ = (minZ + maxZ) / 2;
        const id = chunkIdFromCoord(cx, cz);

        this.chunks.set(id, {
          id,
          cx,
          cz,
          bounds: { minX, maxX, minZ, maxZ },
          center: [centerX, centerZ],
          region: classifyChunkRegion(centerX, centerZ),
          isPlayable: isChunkPlayable(minX, maxX, minZ, maxZ),
          parcelIds: [],
          staticColliders: [],
          state: 'unloaded',
          activeLOD: 'culled',
          lastUsedMs: 0,
        });
      }
    }

    // Assign each Zone A parcel to its single authoritative owner chunk
    const parcels = getAllCityParcels(false);
    for (const parcel of parcels) {
      const [cx, cz] = worldToChunkCoord(parcel.center[0], parcel.center[1], size);
      const ownerId = chunkIdFromCoord(cx, cz);
      const chunk = this.chunks.get(ownerId);
      if (!chunk) continue;

      chunk.parcelIds.push(parcel.id);

      const hx = Math.max(0.2, (parcel.bounds.maxX - parcel.bounds.minX) / 2);
      const hz = Math.max(0.2, (parcel.bounds.maxZ - parcel.bounds.minZ) / 2);
      const hy = 6.0;
      const bodyDesc: PhysicsBodyDescriptor = {
        id: `parcel-${parcel.id}`,
        name: `Zone A Building (${parcel.id})`,
        zone: 'exterior',
        layer: COLLISION_LAYERS.STATIC_EXTERIOR,
        motionType: 'static',
        position: [parcel.center[0], hy, parcel.center[1]],
        shape: { type: 'box', halfExtents: [hx, hy, hz] },
      };
      chunk.staticColliders.push(bodyDesc);
    }
  }

  public get(id: string): WorldChunkDescriptor | undefined {
    return this.chunks.get(id);
  }

  public getAll(): WorldChunkDescriptor[] {
    return Array.from(this.chunks.values());
  }

  public getTotalCount(): number {
    return this.chunks.size;
  }
}

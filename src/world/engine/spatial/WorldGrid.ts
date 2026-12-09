import { DEFAULT_STREAMING_CONFIG } from '../core/EngineConfig';

export function worldToChunkCoord(
  x: number,
  z: number,
  chunkSize = DEFAULT_STREAMING_CONFIG.chunkSizeMeters
): [number, number] {
  return [Math.floor(x / chunkSize), Math.floor(z / chunkSize)];
}

export function chunkIdFromCoord(cx: number, cz: number): string {
  return `chunk_${cx}_${cz}`;
}

/**
 * Uniform 80m x 80m Spatial Grid Index for O(1) world-space lookups
 * across chunks, parcels, landmarks, and VFX emitters.
 */
export class WorldSpatialGrid<T> {
  private readonly cellSize: number;
  private readonly cells = new Map<string, T[]>();

  constructor(cellSize = DEFAULT_STREAMING_CONFIG.chunkSizeMeters) {
    this.cellSize = cellSize;
  }

  public insert(x: number, z: number, item: T): string {
    const [cx, cz] = worldToChunkCoord(x, z, this.cellSize);
    const key = chunkIdFromCoord(cx, cz);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = [];
      this.cells.set(key, bucket);
    }
    bucket.push(item);
    return key;
  }

  public queryCell(cx: number, cz: number): readonly T[] {
    return this.cells.get(chunkIdFromCoord(cx, cz)) ?? [];
  }

  public queryRadius(x: number, z: number, radiusMeters: number): T[] {
    const [minCx, minCz] = worldToChunkCoord(x - radiusMeters, z - radiusMeters, this.cellSize);
    const [maxCx, maxCz] = worldToChunkCoord(x + radiusMeters, z + radiusMeters, this.cellSize);
    const results: T[] = [];
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.cells.get(chunkIdFromCoord(cx, cz));
        if (bucket) {
          for (let i = 0; i < bucket.length; i++) {
            results.push(bucket[i]);
          }
        }
      }
    }
    return results;
  }

  public clear(): void {
    this.cells.clear();
  }
}

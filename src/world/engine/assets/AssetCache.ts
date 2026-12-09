import * as THREE from 'three';

interface CachedEntry<T> {
  resource: T;
  refCount: number;
}

/**
 * Reference-counted shared cache for Three.js geometries, materials, and textures.
 * Prevents duplicate GPU allocations and protects shared resources from premature disposal.
 */
class SharedAssetCache {
  private readonly geometries = new Map<string, CachedEntry<THREE.BufferGeometry>>();
  private readonly materials = new Map<string, CachedEntry<THREE.Material>>();
  private readonly textures = new Map<string, CachedEntry<THREE.Texture>>();

  public getOrCreateGeometry(
    key: string,
    factory: () => THREE.BufferGeometry
  ): THREE.BufferGeometry {
    const existing = this.geometries.get(key);
    if (existing) {
      existing.refCount++;
      return existing.resource;
    }
    const resource = factory();
    this.geometries.set(key, { resource, refCount: 1 });
    return resource;
  }

  public getOrCreateMaterial<T extends THREE.Material>(
    key: string,
    factory: () => T
  ): T {
    const existing = this.materials.get(key);
    if (existing) {
      existing.refCount++;
      return existing.resource as T;
    }
    const resource = factory();
    this.materials.set(key, { resource, refCount: 1 });
    return resource;
  }

  public getOrCreateTexture(
    key: string,
    factory: () => THREE.Texture
  ): THREE.Texture {
    const existing = this.textures.get(key);
    if (existing) {
      existing.refCount++;
      return existing.resource;
    }
    const resource = factory();
    this.textures.set(key, { resource, refCount: 1 });
    return resource;
  }

  public releaseGeometry(key: string): void {
    const entry = this.geometries.get(key);
    if (!entry) return;
    entry.refCount--;
    if (entry.refCount <= 0) {
      entry.resource.dispose();
      this.geometries.delete(key);
    }
  }

  public releaseMaterial(key: string): void {
    const entry = this.materials.get(key);
    if (!entry) return;
    entry.refCount--;
    if (entry.refCount <= 0) {
      entry.resource.dispose();
      this.materials.delete(key);
    }
  }

  public releaseTexture(key: string): void {
    const entry = this.textures.get(key);
    if (!entry) return;
    entry.refCount--;
    if (entry.refCount <= 0) {
      entry.resource.dispose();
      this.textures.delete(key);
    }
  }

  public getStats(): { geometries: number; materials: number; textures: number } {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
    };
  }

  public disposeAll(): void {
    for (const entry of this.geometries.values()) entry.resource.dispose();
    for (const entry of this.materials.values()) entry.resource.dispose();
    for (const entry of this.textures.values()) entry.resource.dispose();
    this.geometries.clear();
    this.materials.clear();
    this.textures.clear();
  }
}

export const sharedAssetCache = new SharedAssetCache();

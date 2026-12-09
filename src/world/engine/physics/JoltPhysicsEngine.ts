import type JoltNS from 'jolt-physics';
import { COLLISION_LAYERS, configureJoltLayerFilters, JoltLayerSetup } from './CollisionLayers';
import { buildWorldCollisionDescriptors } from './ColliderFactory';
import { IPhysicsEngine } from './PhysicsEngine';
import { PhysicsBodyRegistry } from './PhysicsBodyRegistry';
import { PhysicsBodyDescriptor, PhysicsRaycastHit, PhysicsTelemetry } from './PhysicsTypes';

let cachedJoltModulePromise: Promise<typeof JoltNS> | null = null;

/**
 * Loads the single-threaded JoltPhysics.js WASM module once per runtime.
 * Uses `jolt-physics/wasm-compat` (embedded base64 WASM) so Next.js and Vercel
 * require no custom .wasm static asset routing or COOP/COEP headers.
 */
export async function loadJoltWasm(): Promise<typeof JoltNS> {
  if (!cachedJoltModulePromise) {
    cachedJoltModulePromise = import('jolt-physics/wasm-compat').then((mod) => {
      const initFn = (mod.default ?? mod) as unknown as () => Promise<typeof JoltNS>;
      return initFn();
    });
  }
  return cachedJoltModulePromise;
}

export class JoltPhysicsEngine implements IPhysicsEngine {
  private Jolt: typeof JoltNS | null = null;
  private joltInterface: JoltNS.JoltInterface | null = null;
  private physicsSystem: JoltNS.PhysicsSystem | null = null;
  private bodyInterface: JoltNS.BodyInterface | null = null;
  private layerSetup: JoltLayerSetup | null = null;
  private registry: PhysicsBodyRegistry | null = null;

  private wasmInitMs = 0;
  private stepMs = 0;
  private initialized = false;
  private disposed = false;
  private worldCollidersRegistered = false;
  private errorMessage: string | null = null;
  private readonly chunkBodies = new Map<string, string[]>();
  private readonly npcBodies = new Map<string, JoltNS.BodyID>();
  private npcScratchPos: JoltNS.RVec3 | null = null;

  // Fixed-timestep accumulator (60Hz target with bounded substeps)
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private readonly maxSubsteps = 4;

  public async init(): Promise<void> {
    if (this.initialized || this.disposed) return;

    const t0 = performance.now();
    try {
      const Jolt = await loadJoltWasm();
      if (this.disposed) return;

      this.Jolt = Jolt;
      const layerSetup = configureJoltLayerFilters(Jolt);
      this.layerSetup = layerSetup;

      const settings = new Jolt.JoltSettings();
      settings.mMaxBodies = 1024;
      settings.mMaxBodyPairs = 2048;
      settings.mMaxContactConstraints = 1024;
      settings.mObjectLayerPairFilter = layerSetup.objectFilter;
      settings.mBroadPhaseLayerInterface = layerSetup.bpInterface;
      settings.mObjectVsBroadPhaseLayerFilter = layerSetup.objectVsBpFilter;

      const joltInterface = new Jolt.JoltInterface(settings);
      Jolt.destroy(settings);

      this.joltInterface = joltInterface;
      const physicsSystem = joltInterface.GetPhysicsSystem();
      this.physicsSystem = physicsSystem;

      // Standard world gravity (-18 m/s^2 for responsive character grounding)
      const gravity = new Jolt.Vec3(0, -18.0, 0);
      physicsSystem.SetGravity(gravity);
      Jolt.destroy(gravity);

      const bodyInterface = physicsSystem.GetBodyInterface();
      this.bodyInterface = bodyInterface;
      this.registry = new PhysicsBodyRegistry(Jolt, bodyInterface);

      this.initialized = true;
      this.wasmInitMs = parseFloat((performance.now() - t0).toFixed(2));
    } catch (err) {
      this.errorMessage = err instanceof Error ? err.message : String(err);
      throw err;
    }
  }

  public registerWorldColliders(): void {
    if (!this.initialized || !this.registry || this.worldCollidersRegistered) return;
    const descriptors = buildWorldCollisionDescriptors();
    for (const desc of descriptors) {
      this.registry.addBody(desc);
    }
    this.physicsSystem?.OptimizeBroadPhase();
    this.worldCollidersRegistered = true;
  }

  public addBody(desc: PhysicsBodyDescriptor): void {
    if (!this.initialized || !this.registry) return;
    this.registry.addBody(desc);
  }

  public addChunkBodies(chunkId: string, descriptors: PhysicsBodyDescriptor[]): void {
    if (!this.initialized || !this.registry || descriptors.length === 0) return;
    const existing = this.chunkBodies.get(chunkId) ?? [];
    for (const desc of descriptors) {
      this.registry.addBody(desc);
      if (!existing.includes(desc.id)) {
        existing.push(desc.id);
      }
    }
    this.chunkBodies.set(chunkId, existing);
  }

  public removeChunkBodies(chunkId: string): number {
    if (!this.initialized || !this.registry) return 0;
    const ids = this.chunkBodies.get(chunkId);
    if (!ids) return 0;
    let removed = 0;
    for (const id of ids) {
      if (this.registry.removeBody(id)) {
        removed++;
      }
    }
    this.chunkBodies.delete(chunkId);
    return removed;
  }

  public getStreamedBodyCount(): number {
    let total = 0;
    for (const ids of this.chunkBodies.values()) {
      total += ids.length;
    }
    return total;
  }

  public getCollisionLayerById(id: string | null): number | null {
    return id && this.registry ? this.registry.getLayerById(id) : null;
  }

  /**
   * Synchronizes kinematic Jolt capsule bodies on COLLISION_LAYERS.PEDESTRIAN
   * for nearby active civilian NPCs so CharacterVirtual physically collides with them.
   */
  public syncNpcBodies(
    npcs: ReadonlyArray<{ id: string; x: number; y: number; z: number; active: boolean }>
  ): void {
    if (!this.initialized || !this.Jolt || !this.bodyInterface || !this.registry || this.disposed) {
      return;
    }
    const { Jolt, bodyInterface, registry } = this;
    if (!this.npcScratchPos) {
      this.npcScratchPos = new Jolt.RVec3(0, 0, 0);
    }

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      let bodyId = this.npcBodies.get(npc.id);

      if (!npc.active) {
        if (bodyId) {
          this.npcScratchPos.Set(npc.x, -50, npc.z);
          bodyInterface.SetPosition(bodyId, this.npcScratchPos, Jolt.EActivation_DontActivate);
        }
        continue;
      }

      if (!bodyId) {
        const entry = registry.addBody({
          id: npc.id,
          name: `Civilian NPC (${npc.id})`,
          zone: 'exterior',
          layer: COLLISION_LAYERS.PEDESTRIAN,
          motionType: 'kinematic',
          position: [npc.x, npc.y + 0.87, npc.z],
          shape: { type: 'capsule', radius: 0.32, halfHeight: 0.55 },
        });
        bodyId = entry.bodyId;
        this.npcBodies.set(npc.id, bodyId);
      } else {
        this.npcScratchPos.Set(npc.x, npc.y + 0.87, npc.z);
        bodyInterface.SetPosition(bodyId, this.npcScratchPos, Jolt.EActivation_DontActivate);
      }
    }
  }

  public step(dt: number): void {
    if (!this.initialized || !this.joltInterface || this.disposed) return;

    const t0 = performance.now();
    const clampedDt = Math.min(Math.max(dt, 0), this.fixedDt * this.maxSubsteps);
    this.accumulator += clampedDt;

    let substeps = 0;
    while (this.accumulator >= this.fixedDt && substeps < this.maxSubsteps) {
      this.joltInterface.Step(this.fixedDt, 1);
      this.accumulator -= this.fixedDt;
      substeps++;
    }
    this.stepMs = parseFloat((performance.now() - t0).toFixed(3));
  }

  public castRay(
    origin: [number, number, number],
    direction: [number, number, number],
    maxDistance: number
  ): PhysicsRaycastHit {
    if (!this.initialized || !this.Jolt || !this.physicsSystem || !this.registry) {
      return { hit: false, fraction: 1, position: origin, normal: [0, 1, 0], bodyId: null };
    }

    const { Jolt, physicsSystem, registry } = this;
    const rOrigin = new Jolt.RVec3(origin[0], origin[1], origin[2]);
    const rDir = new Jolt.Vec3(
      direction[0] * maxDistance,
      direction[1] * maxDistance,
      direction[2] * maxDistance
    );
    const ray = new Jolt.RRayCast(rOrigin, rDir);
    const raySettings = new Jolt.RayCastSettings();
    const collector = new Jolt.CastRayClosestHitCollisionCollector();
    const bpFilter = new Jolt.BroadPhaseLayerFilter();
    const objFilter = new Jolt.ObjectLayerFilter();
    const bodyFilter = new Jolt.BodyFilter();
    const shapeFilter = new Jolt.ShapeFilter();

    physicsSystem
      .GetNarrowPhaseQuery()
      .CastRay(ray, raySettings, collector, bpFilter, objFilter, bodyFilter, shapeFilter);

    let hit: PhysicsRaycastHit;
    if (collector.HadHit()) {
      const result = collector.mHit;
      const f = result.mFraction;
      const bodyId = registry.getIdByBodyIndex(result.mBodyID.GetIndexAndSequenceNumber());
      hit = {
        hit: true,
        fraction: f,
        position: [
          origin[0] + direction[0] * maxDistance * f,
          origin[1] + direction[1] * maxDistance * f,
          origin[2] + direction[2] * maxDistance * f,
        ],
        normal: [0, 1, 0],
        bodyId,
      };
    } else {
      hit = { hit: false, fraction: 1, position: origin, normal: [0, 1, 0], bodyId: null };
    }

    Jolt.destroy(shapeFilter);
    Jolt.destroy(bodyFilter);
    Jolt.destroy(objFilter);
    Jolt.destroy(bpFilter);
    Jolt.destroy(collector);
    Jolt.destroy(raySettings);
    Jolt.destroy(ray);
    Jolt.destroy(rDir);
    Jolt.destroy(rOrigin);

    return hit;
  }

  public getJoltHandles(): {
    Jolt: typeof JoltNS;
    joltInterface: JoltNS.JoltInterface;
    physicsSystem: JoltNS.PhysicsSystem;
    registry: PhysicsBodyRegistry;
  } | null {
    if (!this.initialized || !this.Jolt || !this.joltInterface || !this.physicsSystem || !this.registry) {
      return null;
    }
    return {
      Jolt: this.Jolt,
      joltInterface: this.joltInterface,
      physicsSystem: this.physicsSystem,
      registry: this.registry,
    };
  }

  public getAllDescriptors(): PhysicsBodyDescriptor[] {
    return this.registry?.getAllDescriptors() ?? [];
  }

  public getTelemetry(): PhysicsTelemetry {
    return {
      backend: 'jolt',
      status: this.errorMessage ? 'error' : this.initialized ? 'ready' : 'idle',
      wasmInitMs: this.wasmInitMs,
      stepMs: this.stepMs,
      bodyCount: this.registry?.getCount() ?? 0,
      activeContacts: 0,
      grounded: true,
      errorMessage: this.errorMessage,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.initialized = false;

    this.chunkBodies.clear();
    this.npcBodies.clear();
    if (this.npcScratchPos && this.Jolt) {
      this.Jolt.destroy(this.npcScratchPos);
      this.npcScratchPos = null;
    }
    if (this.registry) {
      this.registry.dispose();
      this.registry = null;
    }
    if (this.joltInterface && this.Jolt) {
      this.Jolt.destroy(this.joltInterface);
      this.joltInterface = null;
      // JoltInterface owns and destroys the layer filters passed via JoltSettings
      this.layerSetup = null;
    } else if (this.layerSetup) {
      this.layerSetup.destroy();
      this.layerSetup = null;
    }

    this.physicsSystem = null;
    this.bodyInterface = null;
    this.Jolt = null;
  }
}

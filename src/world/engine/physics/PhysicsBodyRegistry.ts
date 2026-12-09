import type JoltNS from 'jolt-physics';
import { PhysicsBodyDescriptor } from './PhysicsTypes';
import { createJoltShape } from './ColliderFactory';

export interface RegisteredBodyEntry {
  descriptor: PhysicsBodyDescriptor;
  bodyId: JoltNS.BodyID;
  bodyIndexAndSeq: number;
}

/**
 * Tracks all Jolt Physics bodies registered in the active PhysicsSystem
 * and handles clean removal & destruction on disposal.
 */
export class PhysicsBodyRegistry {
  private readonly Jolt: typeof JoltNS;
  private readonly bodyInterface: JoltNS.BodyInterface;
  private readonly bodies = new Map<string, RegisteredBodyEntry>();
  private readonly indexToId = new Map<number, string>();

  constructor(Jolt: typeof JoltNS, bodyInterface: JoltNS.BodyInterface) {
    this.Jolt = Jolt;
    this.bodyInterface = bodyInterface;
  }

  public addBody(desc: PhysicsBodyDescriptor): RegisteredBodyEntry {
    if (this.bodies.has(desc.id)) {
      return this.bodies.get(desc.id)!;
    }

    const { Jolt, bodyInterface } = this;
    const shape = createJoltShape(Jolt, desc.shape);
    const pos = new Jolt.RVec3(desc.position[0], desc.position[1], desc.position[2]);
    const rot = desc.rotation
      ? new Jolt.Quat(desc.rotation[0], desc.rotation[1], desc.rotation[2], desc.rotation[3])
      : new Jolt.Quat(0, 0, 0, 1);

    const motionType =
      desc.motionType === 'dynamic'
        ? Jolt.EMotionType_Dynamic
        : desc.motionType === 'kinematic'
          ? Jolt.EMotionType_Kinematic
          : Jolt.EMotionType_Static;

    const activation =
      desc.motionType === 'static' ? Jolt.EActivation_DontActivate : Jolt.EActivation_Activate;

    const settings = new Jolt.BodyCreationSettings(shape, pos, rot, motionType, desc.layer);
    if (desc.friction !== undefined) settings.mFriction = desc.friction;
    if (desc.restitution !== undefined) settings.mRestitution = desc.restitution;
    if (desc.isSensor) settings.mIsSensor = true;

    const body = bodyInterface.CreateBody(settings);
    const bodyId = body.GetID();
    const indexAndSeq = bodyId.GetIndexAndSequenceNumber();
    bodyInterface.AddBody(bodyId, activation);

    Jolt.destroy(settings);
    Jolt.destroy(pos);
    Jolt.destroy(rot);

    const entry: RegisteredBodyEntry = {
      descriptor: desc,
      bodyId,
      bodyIndexAndSeq: indexAndSeq,
    };
    this.bodies.set(desc.id, entry);
    this.indexToId.set(indexAndSeq, desc.id);
    return entry;
  }

  public removeBody(id: string): boolean {
    const entry = this.bodies.get(id);
    if (!entry) return false;
    const { Jolt, bodyInterface } = this;
    bodyInterface.RemoveBody(entry.bodyId);
    bodyInterface.DestroyBody(entry.bodyId);
    Jolt.destroy(entry.bodyId);
    this.bodies.delete(id);
    this.indexToId.delete(entry.bodyIndexAndSeq);
    return true;
  }

  public getIdByBodyIndex(indexAndSeq: number): string | null {
    return this.indexToId.get(indexAndSeq) ?? null;
  }

  public getLayerById(id: string): number | null {
    return this.bodies.get(id)?.descriptor.layer ?? null;
  }

  public getAllDescriptors(): PhysicsBodyDescriptor[] {
    return Array.from(this.bodies.values(), (e) => e.descriptor);
  }

  public getCount(): number {
    return this.bodies.size;
  }

  public dispose(): void {
    const { Jolt, bodyInterface } = this;
    for (const entry of this.bodies.values()) {
      bodyInterface.RemoveBody(entry.bodyId);
      bodyInterface.DestroyBody(entry.bodyId);
      Jolt.destroy(entry.bodyId);
    }
    this.bodies.clear();
    this.indexToId.clear();
  }
}

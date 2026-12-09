import type JoltNS from 'jolt-physics';
import { COLLISION_LAYERS } from './CollisionLayers';
import { JoltPhysicsEngine } from './JoltPhysicsEngine';
import { CharacterStepInput, CharacterStepResult } from './PhysicsTypes';

/**
 * Capsule-based Jolt CharacterVirtual controller supporting:
 * - Fixed-timestep horizontal locomotion & smooth wall sliding
 * - Gravity & ground snapping
 * - Stair/curb step-up (0.25m)
 * - Slope clamping (45 deg)
 * - Zone-filtered collisions (exterior vs HQ interior vs Skills interior)
 * - Zero per-frame JS/WASM object allocations
 */
export class JoltCharacterController {
  private readonly Jolt: typeof JoltNS;
  private readonly engine: JoltPhysicsEngine;
  private readonly character: JoltNS.CharacterVirtual;
  private readonly updateSettings: JoltNS.ExtendedUpdateSettings;
  private readonly bpFilter: JoltNS.DefaultBroadPhaseLayerFilter;
  private readonly bodyFilter: JoltNS.BodyFilter;
  private readonly shapeFilter: JoltNS.ShapeFilter;
  private readonly exteriorLayerFilter: JoltNS.DefaultObjectLayerFilter;
  private readonly hqInteriorLayerFilter: JoltNS.DefaultObjectLayerFilter;
  private readonly skillsInteriorLayerFilter: JoltNS.DefaultObjectLayerFilter;

  // Pre-allocated scratch vectors to prevent per-frame WASM heap churn
  private readonly scratchGravity: JoltNS.Vec3;
  private readonly scratchVelocity: JoltNS.Vec3;
  private readonly scratchPos: JoltNS.RVec3;

  public readonly radius = 0.35;
  public readonly totalHeight = 1.75;
  private readonly halfCylinderHeight = 0.525; // 2*0.525 + 2*0.35 = 1.75m

  private verticalVelocity = 0;
  private disposed = false;

  constructor(
    engine: JoltPhysicsEngine,
    initialPosition: [number, number, number] = [0, 0.22, 13.8]
  ) {
    const handles = engine.getJoltHandles();
    if (!handles) {
      throw new Error('JoltCharacterController requires an initialized JoltPhysicsEngine');
    }

    const { Jolt, joltInterface, physicsSystem } = handles;
    this.Jolt = Jolt;
    this.engine = engine;

    // Capsule centered at (0, 0.875, 0) via mShapeOffset so CharacterVirtual position is at feet
    const capsuleSettings = new Jolt.CapsuleShapeSettings(this.halfCylinderHeight, this.radius);
    const capsuleShape = capsuleSettings.Create().Get();
    const shapeOffset = new Jolt.Vec3(0, this.halfCylinderHeight + this.radius, 0);

    const charSettings = new Jolt.CharacterVirtualSettings();
    charSettings.mShape = capsuleShape;
    charSettings.mShapeOffset = shapeOffset;
    const planeNormal = new Jolt.Vec3(0, 1, 0);
    const supportPlane = new Jolt.Plane(planeNormal, -this.radius);
    charSettings.mSupportingVolume = supportPlane;
    charSettings.mMaxSlopeAngle = (45 * Math.PI) / 180;
    charSettings.mMass = 70;
    charSettings.mMaxStrength = 100;
    charSettings.mCharacterPadding = 0.02;
    charSettings.mPenetrationRecoverySpeed = 1.0;
    charSettings.mPredictiveContactDistance = 0.1;

    const initPos = new Jolt.RVec3(initialPosition[0], initialPosition[1], initialPosition[2]);
    const initRot = new Jolt.Quat(0, 0, 0, 1);
    this.character = new Jolt.CharacterVirtual(charSettings, initPos, initRot, physicsSystem);

    Jolt.destroy(initPos);
    Jolt.destroy(initRot);
    Jolt.destroy(supportPlane);
    Jolt.destroy(planeNormal);
    Jolt.destroy(shapeOffset);
    Jolt.destroy(charSettings);
    Jolt.destroy(capsuleSettings);

    // ExtendedUpdate settings for ground snapping & 0.25m step-up
    const ext = new Jolt.ExtendedUpdateSettings();
    const stepDown = new Jolt.Vec3(0, -0.35, 0);
    const stepUp = new Jolt.Vec3(0, 0.25, 0);
    ext.mStickToFloorStepDown = stepDown;
    ext.mWalkStairsStepUp = stepUp;
    ext.mWalkStairsMinStepForward = 0.02;
    ext.mWalkStairsStepForwardTest = 0.15;
    Jolt.destroy(stepDown);
    Jolt.destroy(stepUp);
    this.updateSettings = ext;

    // Reusable layer filters per zone
    this.bpFilter = new Jolt.DefaultBroadPhaseLayerFilter(
      joltInterface.GetObjectVsBroadPhaseLayerFilter(),
      COLLISION_LAYERS.PLAYER_CHARACTER
    );
    this.bodyFilter = new Jolt.BodyFilter();
    this.shapeFilter = new Jolt.ShapeFilter();

    this.exteriorLayerFilter = new Jolt.DefaultObjectLayerFilter(
      joltInterface.GetObjectLayerPairFilter(),
      COLLISION_LAYERS.PLAYER_CHARACTER
    );
    this.hqInteriorLayerFilter = new Jolt.DefaultObjectLayerFilter(
      joltInterface.GetObjectLayerPairFilter(),
      COLLISION_LAYERS.PLAYER_HQ_INTERIOR
    );
    this.skillsInteriorLayerFilter = new Jolt.DefaultObjectLayerFilter(
      joltInterface.GetObjectLayerPairFilter(),
      COLLISION_LAYERS.PLAYER_SKILLS_INTERIOR
    );

    this.scratchGravity = new Jolt.Vec3(0, -18.0, 0);
    this.scratchVelocity = new Jolt.Vec3(0, 0, 0);
    this.scratchPos = new Jolt.RVec3(0, 0, 0);
  }

  private getLayerFilter(zone: CharacterStepInput['zone']): JoltNS.ObjectLayerFilter {
    if (zone === 'hq_interior') return this.hqInteriorLayerFilter;
    if (zone === 'skills_interior') return this.skillsInteriorLayerFilter;
    return this.exteriorLayerFilter;
  }

  public teleport(x: number, y: number, z: number, zone: CharacterStepInput['zone'] = 'exterior'): void {
    if (this.disposed) return;
    const handles = this.engine.getJoltHandles();
    if (!handles) return;

    this.scratchPos.Set(x, y, z);
    this.character.SetPosition(this.scratchPos);
    this.verticalVelocity = 0;
    this.scratchVelocity.Set(0, 0, 0);
    this.character.SetLinearVelocity(this.scratchVelocity);
    this.character.RefreshContacts(
      this.bpFilter,
      this.getLayerFilter(zone),
      this.bodyFilter,
      this.shapeFilter,
      handles.joltInterface.GetTempAllocator()
    );
  }

  public step(input: CharacterStepInput): CharacterStepResult {
    const handles = this.engine.getJoltHandles();
    if (this.disposed || !handles) {
      return {
        x: 0,
        y: 0.22,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: true,
        isBlocked: false,
        contactCount: 0,
        colliderId: null,
        colliderLayer: null,
        contactX: 0,
        contactY: 0,
        contactZ: 0,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
      };
    }

    const { Jolt, joltInterface, registry } = handles;
    const dt = Math.max(1 / 240, Math.min(input.dt, 0.05));
    const layerFilter = this.getLayerFilter(input.zone);

    const isGrounded = this.character.GetGroundState() === Jolt.EGroundState_OnGround;
    if (isGrounded) {
      this.verticalVelocity = input.jumpRequested ? 5.8 : -0.5;
    } else {
      this.verticalVelocity = Math.max(-25.0, this.verticalVelocity - 18.0 * dt);
    }

    this.scratchVelocity.Set(input.desiredVx, this.verticalVelocity, input.desiredVz);
    this.character.SetLinearVelocity(this.scratchVelocity);

    this.character.ExtendedUpdate(
      dt,
      this.scratchGravity,
      this.updateSettings,
      this.bpFilter,
      layerFilter,
      this.bodyFilter,
      this.shapeFilter,
      joltInterface.GetTempAllocator()
    );

    const pos = this.character.GetPosition();
    const vel = this.character.GetLinearVelocity();
    this.verticalVelocity = vel.GetY();

    const contacts = this.character.GetActiveContacts();
    const contactCount = contacts.size();
    let isBlocked = false;
    let colliderId: string | null = null;
    let colliderLayer: number | null = null;
    let contactX = 0;
    let contactY = 0;
    let contactZ = 0;
    let normalX = 0;
    let normalY = 1;
    let normalZ = 0;

    for (let i = 0; i < contactCount; i++) {
      const c = contacts.at(i);
      const n = c.mContactNormal;
      const ny = n.GetY();
      // Wall/obstacle contact if normal has significant horizontal component
      if (Math.abs(ny) < 0.7) {
        isBlocked = true;
        normalX = n.GetX();
        normalY = ny;
        normalZ = n.GetZ();
        contactX = c.mPosition.GetX();
        contactY = c.mPosition.GetY();
        contactZ = c.mPosition.GetZ();
        colliderId = registry.getIdByBodyIndex(c.mBodyB.GetIndexAndSequenceNumber());
        colliderLayer = this.engine.getCollisionLayerById(colliderId);
        break;
      }
    }

    return {
      x: pos.GetX(),
      y: pos.GetY(),
      z: pos.GetZ(),
      vx: vel.GetX(),
      vy: vel.GetY(),
      vz: vel.GetZ(),
      grounded: this.character.GetGroundState() === Jolt.EGroundState_OnGround,
      isBlocked,
      contactCount,
      colliderId,
      colliderLayer,
      contactX,
      contactY,
      contactZ,
      normalX,
      normalY,
      normalZ,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const { Jolt } = this;
    Jolt.destroy(this.scratchPos);
    Jolt.destroy(this.scratchVelocity);
    Jolt.destroy(this.scratchGravity);
    Jolt.destroy(this.skillsInteriorLayerFilter);
    Jolt.destroy(this.hqInteriorLayerFilter);
    Jolt.destroy(this.exteriorLayerFilter);
    Jolt.destroy(this.shapeFilter);
    Jolt.destroy(this.bodyFilter);
    Jolt.destroy(this.bpFilter);
    Jolt.destroy(this.updateSettings);
    Jolt.destroy(this.character);
  }
}

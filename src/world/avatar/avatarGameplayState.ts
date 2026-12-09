import * as THREE from 'three';

// Static scratch vectors for zero-allocation performance
const _fwd = new THREE.Vector3();
const _rgt = new THREE.Vector3();

export class AvatarGameplayState {
  // Authoritative Camera Orbit Angles (Radians)
  public cameraYaw: number = 0;
  public cameraPitch: number = 0.2618; // 15° downward tilt per Section 2
  public cameraDistance: number = 3.5; // 3.5m follow distance per Section 2
  public targetDistance: number = 3.5;

  // Limits
  public minPitch: number = -0.25; // ~14° upward
  public maxPitch: number = 1.15; // ~66° downward
  public minDistance: number = 2.0;
  public maxDistance: number = 7.5;

  // Telemetry & Alignment
  public lastMouseInputTime: number = 0;
  public isMoving: boolean = false;
  public isMovingForward: boolean = false;
  public currentSpeed: number = 0;
  public hasInitialized: boolean = false;

  // Collision Debug Telemetry (mutated in-place, zero GC)
  public isColliding: boolean = false;
  public contactCount: number = 0;
  public isGrounded: boolean = true;
  public isSprinting: boolean = false;
  public groundElevation: number = 0.22;
  public posX: number = 0;
  public posY: number = 0.22;
  public posZ: number = 13.8;
  public lastColliderId: string | null = null;
  public lastContactX: number = 0;
  public lastContactZ: number = 0;
  public lastNormalX: number = 0;
  public lastNormalZ: number = 0;
  public lastMoveDirX: number = 0;
  public lastMoveDirZ: number = 0;

  // Phase 3.7.9: Runtime Freeze & Timing Telemetry (zero GC, mutated in-place)
  public desiredVx: number = 0;
  public desiredVz: number = 0;
  public actualVx: number = 0;
  public actualVz: number = 0;
  public posDeltaMag: number = 0;
  public frameDeltaMs: number = 0;
  public physicsDurationMs: number = 0;
  public cameraDurationMs: number = 0;
  public isPointerLocked: boolean = false;
  public controlsEnabled: boolean = false;
  public activeKeysSummary: string = 'none';
  public webglContextLost: boolean = false;
  public freezeDiagnosis: string = 'OK';
  public cameraObstructed: boolean = false;

  /**
   * Initialize camera directly behind the avatar on spawn or mode reset.
   * When avatar faces heading theta, camera is positioned at theta + PI, looking along theta.
   */
  public initializeSpawn(avatarHeading: number) {
    this.cameraYaw = avatarHeading + Math.PI;
    this.cameraPitch = 0.2618; // 15° downward
    this.cameraDistance = 3.5;
    this.targetDistance = 3.5;
    this.lastMouseInputTime = performance.now();
    this.hasInitialized = true;
  }

  /**
   * Handle mouse look with sensitivity.
   */
  public handleMouseMove(
    movementX: number,
    movementY: number,
    sensitivity: number = 0.0022,
    isFirstPerson: boolean = false
  ) {
    this.cameraYaw -= movementX * sensitivity;
    const minP = isFirstPerson ? -0.95 : this.minPitch;
    const maxP = isFirstPerson ? 0.95 : this.maxPitch;
    this.cameraPitch = Math.max(
      minP,
      Math.min(maxP, this.cameraPitch - movementY * sensitivity)
    );
    this.lastMouseInputTime = performance.now();
  }

  /**
   * Handle mouse wheel zoom.
   */
  public handleWheelZoom(deltaY: number) {
    const zoomDelta = deltaY * 0.0025;
    this.targetDistance = Math.max(
      this.minDistance,
      Math.min(this.maxDistance, this.targetDistance + zoomDelta)
    );
    this.lastMouseInputTime = performance.now();
  }

  /**
   * Get exact ground-projected horizontal camera forward and right vectors.
   * Analytical formula with zero pitch distortion and zero scene graph matrix latency:
   *   forward = (-sin(yaw), 0, -cos(yaw))
   *   right   = (cos(yaw), 0, -sin(yaw))
   */
  public getCameraVectors(): { forward: THREE.Vector3; right: THREE.Vector3 } {
    const y = this.cameraYaw;
    _fwd.set(-Math.sin(y), 0, -Math.cos(y));
    _rgt.set(Math.cos(y), 0, -Math.sin(y));
    return { forward: _fwd, right: _rgt };
  }

  /**
   * GTA-Style Automatic Camera Alignment:
   * When avatar is moving forward continuously and no mouse input for 1.5s,
   * gradually align camera directly behind the avatar's travel direction.
   * Auto-alignment is strictly bypassed during backward (S) or neutral motion to prevent camera flip.
   */
  public updateAutoAlignment(avatarHeading: number, dt: number) {
    if (!this.isMoving || !this.isMovingForward) return;

    const timeSinceMouse = (performance.now() - this.lastMouseInputTime) / 1000;
    if (timeSinceMouse <= 1.5) return;

    const targetBehindYaw = avatarHeading + Math.PI;

    // Shortest-angle difference interpolation
    let diffYaw = (targetBehindYaw - this.cameraYaw) % (2 * Math.PI);
    if (diffYaw > Math.PI) diffYaw -= 2 * Math.PI;
    if (diffYaw < -Math.PI) diffYaw += 2 * Math.PI;

    // Phase 3.0.6: Only auto-align for forward/steering motion (within 115°).
    // Never flip camera 180° when backing up or holding S.
    if (Math.abs(diffYaw) > Math.PI * 0.65) return;

    if (Math.abs(diffYaw) > 0.002) {
      const alignSpeed = 2.0; // 2.0 rad/s gentle follow
      const step = Math.sign(diffYaw) * Math.min(Math.abs(diffYaw), alignSpeed * dt);
      this.cameraYaw += step;
    }
  }
}

// Module-level singleton instance shared across gameplay components
export const avatarGameplayState = new AvatarGameplayState();

if (typeof window !== 'undefined') {
  (window as any).__avatarGameplayState = avatarGameplayState;
}

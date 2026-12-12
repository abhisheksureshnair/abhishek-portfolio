import * as THREE from 'three';
import { FLIGHT_KEYFRAMES } from '@/story/config/flightKeyframes';

export interface FlightSample {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  engineIntensity: number;
}

export class FlightPathController {
  private readonly positionCurve: THREE.CatmullRomCurve3;
  private readonly keyQuaternions: THREE.Quaternion[];
  private readonly currentPos = new THREE.Vector3();
  private readonly currentQuat = new THREE.Quaternion();
  private readonly targetPos = new THREE.Vector3();
  private readonly targetQuat = new THREE.Quaternion();
  private readonly bankQuat = new THREE.Quaternion();
  private readonly bankEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  private currentEngine = 0.35;
  private initialized = false;

  constructor() {
    const points = FLIGHT_KEYFRAMES.map(
      (kf) => new THREE.Vector3(kf.position[0], kf.position[1], kf.position[2])
    );
    this.positionCurve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
    this.keyQuaternions = FLIGHT_KEYFRAMES.map((kf) =>
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(kf.euler[0], kf.euler[1], kf.euler[2], 'YXZ')
      )
    );
  }

  public update(
    totalProgress: number,
    deltaSec: number,
    elapsedSec: number,
    aspectRatio: number,
    spacecraftGroup: THREE.Group,
    reducedMotion: boolean
  ): number {
    const t = Math.min(Math.max(totalProgress, 0), 1);
    this.positionCurve.getPoint(t, this.targetPos);

    // Responsive framing: on narrow portrait screens, scale & tuck vessel into the reserved lower orbital band
    let targetScale = 1.0;
    if (aspectRatio < 0.85) {
      targetScale = 0.62;
      this.targetPos.x *= 0.1;
      this.targetPos.y -= 1.95;
      this.targetPos.z -= 1.2;
    } else if (aspectRatio < 1.25) {
      targetScale = 0.85;
      this.targetPos.x *= 0.72;
    }
    spacecraftGroup.scale.setScalar(targetScale);

    // Interpolate segment quaternion & engine intensity deterministically from progress
    const segCount = FLIGHT_KEYFRAMES.length - 1;
    const scaled = t * segCount;
    const idx = Math.min(Math.floor(scaled), Math.max(segCount - 1, 0));
    const localT = Math.min(Math.max(scaled - idx, 0), 1);
    const smoothLocal = localT * localT * (3 - 2 * localT);

    const qA = this.keyQuaternions[idx];
    const qB = this.keyQuaternions[Math.min(idx + 1, segCount)];
    this.targetQuat.copy(qA).slerp(qB, smoothLocal);

    // Subtle orbital idle & flight stabilization + gentle banking along curve tangent
    const isIdle = t < 0.02;
    const bankAmount = Math.sin(localT * Math.PI) * (idx % 2 === 0 ? -0.06 : 0.06);
    const microRoll = reducedMotion ? 0 : Math.sin(elapsedSec * 0.42) * (isIdle ? 0.012 : 0.018);
    const microBob = reducedMotion ? 0 : Math.sin(elapsedSec * 0.58) * (isIdle ? 0.018 : 0.026);

    this.targetPos.y += microBob;
    this.bankEuler.set(0, 0, bankAmount + microRoll);
    this.bankQuat.setFromEuler(this.bankEuler);
    this.targetQuat.multiply(this.bankQuat);

    const engineA = FLIGHT_KEYFRAMES[idx].engineIntensity;
    const engineB = FLIGHT_KEYFRAMES[Math.min(idx + 1, segCount)].engineIntensity;
    // Engine activation ramp as visitor begins scrolling out of orbital idle
    const activationBoost = smoothLocal * 0.12 * (t > 0.01 && t < 0.16 ? 1 : 0);
    const targetEngine = (isIdle ? 0.22 : engineA + (engineB - engineA) * smoothLocal) + activationBoost;

    if (!this.initialized || reducedMotion) {
      this.currentPos.copy(this.targetPos);
      this.currentQuat.copy(this.targetQuat);
      this.currentEngine = targetEngine;
      this.initialized = true;
    } else {
      const alpha = 1 - Math.exp(-Math.min(deltaSec, 0.1) * 5.2);
      this.currentPos.lerp(this.targetPos, alpha);
      this.currentQuat.slerp(this.targetQuat, alpha);
      this.currentEngine += (targetEngine - this.currentEngine) * alpha;
    }

    spacecraftGroup.position.copy(this.currentPos);
    spacecraftGroup.quaternion.copy(this.currentQuat);

    return this.currentEngine;
  }
}

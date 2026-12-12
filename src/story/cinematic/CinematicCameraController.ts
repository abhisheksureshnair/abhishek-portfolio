import * as THREE from 'three';
import { CAMERA_KEYFRAMES } from '@/story/config/cameraKeyframes';

export interface CameraFocusTarget {
  position: THREE.Vector3;
  radius: number;
  kind?: 'planet' | 'research-module';
}

export class CinematicCameraController {
  private readonly positionCurve: THREE.CatmullRomCurve3;
  private readonly targetCurve: THREE.CatmullRomCurve3;
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private readonly currentPos = new THREE.Vector3();
  private readonly currentTarget = new THREE.Vector3();
  private currentFov = 48;
  private initialized = false;

  constructor() {
    this.positionCurve = new THREE.CatmullRomCurve3(
      CAMERA_KEYFRAMES.map((kf) => new THREE.Vector3(...kf.position)),
      false,
      'catmullrom',
      0.45
    );
    this.targetCurve = new THREE.CatmullRomCurve3(
      CAMERA_KEYFRAMES.map((kf) => new THREE.Vector3(...kf.target)),
      false,
      'catmullrom',
      0.45
    );
  }

  public getCurrentTarget(): THREE.Vector3 {
    return this.currentTarget;
  }

  public update(
    totalProgress: number,
    deltaSec: number,
    aspectRatio: number,
    camera: THREE.PerspectiveCamera,
    reducedMotion: boolean,
    focusTarget: CameraFocusTarget | null = null
  ): void {
    const t = Math.min(Math.max(totalProgress, 0), 1);

    this.positionCurve.getPoint(t, this.desiredPos);
    this.targetCurve.getPoint(t, this.desiredTarget);

    // Interpolate FOV smoothly across chapters
    const segCount = CAMERA_KEYFRAMES.length - 1;
    const scaled = t * segCount;
    const idx = Math.min(Math.floor(scaled), Math.max(segCount - 1, 0));
    const localT = Math.min(Math.max(scaled - idx, 0), 1);
    const fovA = CAMERA_KEYFRAMES[idx].fov;
    const fovB = CAMERA_KEYFRAMES[Math.min(idx + 1, segCount)].fov;
    let desiredFov = fovA + (fovB - fovA) * localT;

    // Temporary interaction-driven camera focus (only passed when chapter-local exploration is active)
    if (focusTarget) {
      const isModule = focusTarget.kind === 'research-module';
      const dist = isModule
        ? Math.max(focusTarget.radius * 6.8 + 4.2, 6.8)
        : Math.max(focusTarget.radius * 4.4 + 1.9, 3.6);
      const sideOffset =
        aspectRatio >= 1.1
          ? isModule
            ? -2.15
            : -focusTarget.radius * 1.45
          : 0;
      this.desiredPos.set(
        focusTarget.position.x + sideOffset * 0.85,
        focusTarget.position.y + focusTarget.radius * 0.75 + (isModule ? 0.65 : 0.35),
        focusTarget.position.z + dist
      );
      this.desiredTarget.set(
        focusTarget.position.x + sideOffset,
        focusTarget.position.y,
        focusTarget.position.z
      );
      desiredFov = aspectRatio < 0.85 ? 52 : isModule ? 44 : 42;
    } else {
      // Responsive framing: widen FOV on portrait viewports and keep vessel centered in lower orbital band
      if (aspectRatio < 0.85) {
        desiredFov += 12;
        this.desiredTarget.x *= 0.15;
        this.desiredTarget.y -= 0.45;
      } else if (aspectRatio < 1.25) {
        desiredFov += 4;
        this.desiredTarget.x *= 0.72;
      }
    }

    if (!this.initialized || reducedMotion) {
      this.currentPos.copy(this.desiredPos);
      this.currentTarget.copy(this.desiredTarget);
      this.currentFov = desiredFov;
      this.initialized = true;
    } else {
      const alpha = 1 - Math.exp(-Math.min(deltaSec, 0.1) * 4.2);
      this.currentPos.lerp(this.desiredPos, alpha);
      this.currentTarget.lerp(this.desiredTarget, alpha);
      this.currentFov += (desiredFov - this.currentFov) * alpha;
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentTarget);

    if (Math.abs(camera.fov - this.currentFov) > 0.05) {
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }
  }
}

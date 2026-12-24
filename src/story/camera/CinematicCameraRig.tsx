'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_KEYFRAMES } from '../config/kingdomConfig';
import { storyStore } from '../state/storyStore';

/**
 * Smoothstep helper that guarantees edge0 < edge1.
 */
function smoothEase(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/**
 * Preserves horizontal gateway framing on narrower viewports (e.g. 1150x1048,
 * 390x844) while leaving 16:9 desktop (1920x1080, 1280x720) unchanged.
 */
function computeResponsiveFov(baseFovDeg: number, aspect: number): number {
  if (!Number.isFinite(aspect) || aspect <= 0) return baseFovDeg;
  const minHfovRad = THREE.MathUtils.degToRad(58);
  const neededVfovDeg = THREE.MathUtils.radToDeg(
    2 * Math.atan(Math.tan(minHfovRad * 0.5) / Math.max(0.35, aspect))
  );
  return Math.min(76, Math.max(baseFovDeg, neededVfovDeg));
}

const INTRO_KEYFRAMES: readonly { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number }[] = [
  { t: 0.0, pos: [0, 26.0, 92.0], look: [0, 9.0, -8.0], fov: 50 },
  { t: 0.42, pos: [-11.0, 12.5, 58.0], look: [-1.0, 9.0, -4.0], fov: 47 },
  { t: 0.78, pos: [-5.8, 6.3, 45.0], look: [-2.0, 9.4, -3.0], fov: 46 },
  { t: 1.0, pos: [-4.5, 5.4, 39.0], look: [-2.0, 9.7, -3.0], fov: 45 },
];

function sampleIntro(
  p: number,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3
): number {
  const clamped = Math.max(0, Math.min(1, p));
  for (let i = 0; i < INTRO_KEYFRAMES.length - 1; i++) {
    const a = INTRO_KEYFRAMES[i];
    const b = INTRO_KEYFRAMES[i + 1];
    if (clamped >= a.t && clamped <= b.t) {
      const local = smoothEase((clamped - a.t) / Math.max(0.0001, b.t - a.t));
      outPos.set(
        a.pos[0] + (b.pos[0] - a.pos[0]) * local,
        a.pos[1] + (b.pos[1] - a.pos[1]) * local,
        a.pos[2] + (b.pos[2] - a.pos[2]) * local
      );
      outLook.set(
        a.look[0] + (b.look[0] - a.look[0]) * local,
        a.look[1] + (b.look[1] - a.look[1]) * local,
        a.look[2] + (b.look[2] - a.look[2]) * local
      );
      return a.fov + (b.fov - a.fov) * local;
    }
  }
  const last = INTRO_KEYFRAMES[INTRO_KEYFRAMES.length - 1];
  outPos.set(...last.pos);
  outLook.set(...last.look);
  return last.fov;
}

/**
 * Builds an arc-length lookup per keyframe interval, preserving each authored
 * keyframe position while avoiding spline-speed changes within that interval.
 */
function buildArcProgress(
  curve: THREE.CatmullRomCurve3,
  count: number,
  samplesPerSegment = 32
): { parameters: Float32Array; distances: Float32Array }[] {
  const segmentCount = Math.max(1, count - 1);
  const segments: { parameters: Float32Array; distances: Float32Array }[] = [];

  for (let segment = 0; segment < segmentCount; segment++) {
    const parameters = new Float32Array(samplesPerSegment + 1);
    const distances = new Float32Array(samplesPerSegment + 1);
    const previous = new THREE.Vector3();
    const current = new THREE.Vector3();
    let length = 0;
    curve.getPoint(segment / segmentCount, previous);

    for (let sample = 0; sample <= samplesPerSegment; sample++) {
      const parameter = (segment + sample / samplesPerSegment) / segmentCount;
      parameters[sample] = parameter;
      if (sample > 0) {
        curve.getPoint(parameter, current);
        length += current.distanceTo(previous);
        distances[sample] = length;
        previous.copy(current);
      }
    }

    if (length > 0) {
      for (let sample = 1; sample <= samplesPerSegment; sample++) {
        distances[sample] /= length;
      }
    }
    segments.push({ parameters, distances });
  }
  return segments;
}

/**
 * Linearly interpolates keyframe FOV across the current progress `p`.
 */
function sampleFov(p: number): number {
  if (p <= CAMERA_KEYFRAMES[0].t) return CAMERA_KEYFRAMES[0].fov ?? 46;
  const last = CAMERA_KEYFRAMES[CAMERA_KEYFRAMES.length - 1];
  if (p >= last.t) return last.fov ?? 44;

  for (let i = 0; i < CAMERA_KEYFRAMES.length - 1; i++) {
    const a = CAMERA_KEYFRAMES[i];
    const b = CAMERA_KEYFRAMES[i + 1];
    if (p >= a.t && p <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const localT = smoothEase((p - a.t) / span);
      const fa = a.fov ?? 46;
      const fb = b.fov ?? 46;
      return fa + (fb - fa) * localT;
    }
  }
  return 45;
}

export const CinematicCameraRig: React.FC = () => {
  const curves = useMemo(() => {
    const posPoints = CAMERA_KEYFRAMES.map(
      (k) => new THREE.Vector3(k.position[0], k.position[1], k.position[2])
    );
    const lookPoints = CAMERA_KEYFRAMES.map(
      (k) => new THREE.Vector3(k.lookAt[0], k.lookAt[1], k.lookAt[2])
    );

    const positionCurve = new THREE.CatmullRomCurve3(posPoints, false, 'centripetal', 0.45);
    const lookCurve = new THREE.CatmullRomCurve3(lookPoints, false, 'centripetal', 0.45);
    const keyTs = CAMERA_KEYFRAMES.map((k) => k.t);

    // Precompute curve u parameter corresponding to each keyframe's authored `t`
    const arcSamples = buildArcProgress(positionCurve, CAMERA_KEYFRAMES.length);
    return { positionCurve, lookCurve, keyTs, arcSamples };
  }, []);

  // Reusable temporaries — zero per-frame allocations inside useFrame
  const smoothedProgress = useRef(0);
  const currentPos = useRef(
    new THREE.Vector3(
      CAMERA_KEYFRAMES[0].position[0],
      CAMERA_KEYFRAMES[0].position[1],
      CAMERA_KEYFRAMES[0].position[2]
    )
  );
  const currentLook = useRef(
    new THREE.Vector3(
      CAMERA_KEYFRAMES[0].lookAt[0],
      CAMERA_KEYFRAMES[0].lookAt[1],
      CAMERA_KEYFRAMES[0].lookAt[2]
    )
  );
  const targetPos = useRef(new THREE.Vector3());
  const targetLook = useRef(new THREE.Vector3());
  const driftOffset = useRef(new THREE.Vector3());
  const lookMat = useRef(new THREE.Matrix4());
  const targetQuat = useRef(new THREE.Quaternion());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));
  const elapsedRef = useRef(0);
  const initializedRef = useRef(false);

  const mapProgressToCurveU = (p: number): number => {
    const { keyTs, arcSamples } = curves;
    if (p <= keyTs[0]) return 0;
    const lastIdx = keyTs.length - 1;
    if (p >= keyTs[lastIdx]) return 1;

    for (let i = 0; i < lastIdx; i++) {
      const a = keyTs[i];
      const b = keyTs[i + 1];
      if (p >= a && p <= b) {
        const span = Math.max(0.0001, b - a);
        const local = (p - a) / span;
        // Keep authored progress landmarks fixed, easing distance within each span.
        const distance = local * 0.65 + smoothEase(local) * 0.35;
        const segment = arcSamples[i];
        let upper = 1;
        while (upper < segment.distances.length - 1 && segment.distances[upper] < distance) upper++;
        const lower = upper - 1;
        const distanceSpan = segment.distances[upper] - segment.distances[lower];
        const segmentT =
          distanceSpan > 0
            ? (distance - segment.distances[lower]) / distanceSpan
            : 0;
        return segment.parameters[lower] + (segment.parameters[upper] - segment.parameters[lower]) * segmentT;
      }
    }
    return p;
  };

  useFrame((state, rawDelta) => {
    const camera = state.camera;
    if (!(camera instanceof THREE.Camera)) return;

    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    const reducedMotion = storyStore.getReducedMotion();
    const rawTarget = storyStore.getProgress();

    // Advance or skip the 4.2s cinematic opening sequence
    if (reducedMotion || rawTarget > 0.004) {
      if (!storyStore.isIntroComplete()) storyStore.skipIntro();
    } else if (storyStore.isSceneReady() && !storyStore.isIntroComplete()) {
      storyStore.setIntroProgress(storyStore.getIntroProgress() + dt / 4.2);
    }

    const introPlaying = !storyStore.isIntroComplete() && !reducedMotion && rawTarget <= 0.004;

    if (!initializedRef.current) {
      initializedRef.current = true;
      smoothedProgress.current = rawTarget;
      let initFov = 45;
      if (introPlaying) {
        initFov = sampleIntro(storyStore.getIntroProgress(), currentPos.current, currentLook.current);
      } else {
        const u0 = Math.max(0, Math.min(1, mapProgressToCurveU(rawTarget)));
        curves.positionCurve.getPoint(u0, currentPos.current);
        curves.lookCurve.getPoint(u0, currentLook.current);
        initFov = sampleFov(rawTarget);
      }
      if (
        Number.isFinite(currentPos.current.x) &&
        Number.isFinite(currentPos.current.y) &&
        Number.isFinite(currentPos.current.z) &&
        Number.isFinite(currentLook.current.x) &&
        Number.isFinite(currentLook.current.y) &&
        Number.isFinite(currentLook.current.z)
      ) {
        camera.position.copy(currentPos.current);
        lookMat.current.lookAt(currentPos.current, currentLook.current, upVec.current);
        camera.quaternion.setFromRotationMatrix(lookMat.current);
        if (camera instanceof THREE.PerspectiveCamera) {
          camera.fov = computeResponsiveFov(initFov, camera.aspect);
          camera.updateProjectionMatrix();
        }
      }
      return;
    }

    let targetFov = 45;
    if (introPlaying) {
      targetFov = sampleIntro(storyStore.getIntroProgress(), targetPos.current, targetLook.current);
    } else {
      // Frame-rate-independent exponential smoothing (camera-systems skill pattern)
      const progressRate = reducedMotion ? 18 : 4.2;
      const tProgress = 1 - Math.exp(-progressRate * dt);
      smoothedProgress.current += (rawTarget - smoothedProgress.current) * tProgress;

      const u = Math.max(0, Math.min(1, mapProgressToCurveU(smoothedProgress.current)));
      curves.positionCurve.getPoint(u, targetPos.current);
      curves.lookCurve.getPoint(u, targetLook.current);
      targetFov = sampleFov(smoothedProgress.current);
    }

    if (
      !Number.isFinite(targetPos.current.x) ||
      !Number.isFinite(targetPos.current.y) ||
      !Number.isFinite(targetPos.current.z) ||
      !Number.isFinite(targetLook.current.x) ||
      !Number.isFinite(targetLook.current.y) ||
      !Number.isFinite(targetLook.current.z)
    ) {
      return;
    }

    // Subtle filmic breathing drift (disabled during intro & reduced-motion mode)
    if (!reducedMotion && !introPlaying) {
      elapsedRef.current += dt;
      const e = elapsedRef.current;
      driftOffset.current.set(
        Math.sin(e * 0.34) * 0.18,
        Math.cos(e * 0.26) * 0.14,
        Math.sin(e * 0.21) * 0.08
      );
      targetPos.current.add(driftOffset.current);
    }

    const spatialRate = reducedMotion ? 20 : introPlaying ? 6.5 : 5.5;
    const tSpatial = 1 - Math.exp(-spatialRate * dt);
    currentPos.current.lerp(targetPos.current, tSpatial);
    currentLook.current.lerp(targetLook.current, tSpatial);

    camera.position.copy(currentPos.current);
    lookMat.current.lookAt(currentPos.current, currentLook.current, upVec.current);
    targetQuat.current.setFromRotationMatrix(lookMat.current);
    camera.quaternion.slerp(targetQuat.current, tSpatial);

    if (camera instanceof THREE.PerspectiveCamera) {
      const responsiveTargetFov = computeResponsiveFov(targetFov, camera.aspect);
      const nextFov = camera.fov + (responsiveTargetFov - camera.fov) * tSpatial;
      if (Math.abs(nextFov - camera.fov) > 0.01) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
};

import * as THREE from 'three';
import { DestinationLandmarkHandle } from '@/story/environment/destinations/DestinationEnvironment';
import { createEarthLayers, EarthLayersHandle } from '@/story/environment/EarthLayers';
import { ORIGIN_COORDINATES } from '@/story/environment/earth/EarthGeography';
import {
  EarthLocationMarker,
  MarkerScreenProjection,
} from '@/story/environment/earth/EarthLocationMarker';
import { computeEarthOrbitState } from '@/story/environment/earth/EarthOrbitController';

export interface EarthLandmarkHandle extends DestinationLandmarkHandle {
  projectOriginMarker: (
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number
  ) => MarkerScreenProjection;
  setOrbitState: (originLocalProgress: number, reducedMotion: boolean) => void;
}

const PLANET_VERT = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec3 toCam = cameraPosition - worldPos.xyz;
    float len = max(length(toCam), 1e-5);
    vViewDir = toCam / len;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const EXOPLANET_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    vec3 l = normalize(uSunDir);

    float ndotl = clamp(dot(n, l), 0.0, 1.0);
    float fresnel = pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 3.6);

    vec3 darkBody = vec3(0.016, 0.024, 0.044);
    vec3 orbitalBlue = vec3(0.392, 0.600, 0.788);
    vec3 solarGold = vec3(0.776, 0.612, 0.388);

    vec3 col = darkBody;
    col += orbitalBlue * fresnel * (0.24 + 0.42 * ndotl);
    col += solarGold * pow(ndotl, 2.8) * fresnel * 0.78;

    gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
  }
`;

const ATMO_HALO_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uAtmoColor;
  uniform vec3 uSolarTint;
  uniform float uOpacity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    vec3 l = normalize(uSunDir);

    float viewDot = clamp(abs(dot(n, v)), 0.0, 1.0);
    float limb = pow(clamp(1.0 - viewDot, 0.0, 1.0), 2.8);
    float sunAlign = clamp(dot(n, l) * 0.5 + 0.5, 0.0, 1.0);
    float solarFocus = pow(sunAlign, 4.0);

    vec3 col = mix(uAtmoColor, uSolarTint, solarFocus * 0.62);
    float alpha = clamp(limb * (0.22 + 0.62 * sunAlign) * uOpacity, 0.0, 0.85);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export type PlanetaryVariant = 'earth' | 'system' | 'exoplanet';

export function createPlanetaryLandmark(
  id: string,
  variant: PlanetaryVariant,
  worldPosition: [number, number, number],
  lowQuality: boolean
): DestinationLandmarkHandle | EarthLandmarkHandle {
  const group = new THREE.Group();
  group.position.set(...worldPosition);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const shaderUniformMats: THREE.ShaderMaterial[] = [];
  const rotatingMeshes: { mesh: THREE.Object3D; speed: number }[] = [];

  const segs = lowQuality ? 28 : 48;
  let earthLayers: EarthLayersHandle | null = null;
  let originMarker: EarthLocationMarker | null = null;
  let currentVisibility = 0;
  let currentOriginProgress = 0;
  let currentReducedMotion = false;

  if (variant === 'earth') {
    const earthRadius = 4.6;
    earthLayers = createEarthLayers(earthRadius, segs, !lowQuality);
    originMarker = new EarthLocationMarker(ORIGIN_COORDINATES, earthRadius);
    earthLayers.surfaceMesh.add(originMarker.anchor);
    group.add(earthLayers.group);
  } else if (variant === 'exoplanet') {
    const radius = 11.8;
    const bodyGeo = new THREE.SphereGeometry(radius, segs, Math.floor(segs * 0.75));
    const bodyMat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: EXOPLANET_FRAG,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      transparent: true,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(body);
    geometries.push(bodyGeo);
    materials.push(bodyMat);
    shaderUniformMats.push(bodyMat);
    rotatingMeshes.push({ mesh: body, speed: 0.006 });

    const atmoGeo = new THREE.SphereGeometry(radius * 1.045, segs, Math.floor(segs * 0.75));
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: ATMO_HALO_FRAG,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
        uAtmoColor: { value: new THREE.Color('#6499C9') },
        uSolarTint: {
          value: new THREE.Color('#C69C63'),
        },
        uOpacity: { value: 1 },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const atmo = new THREE.Mesh(atmoGeo, atmoMat);
    group.add(atmo);
    geometries.push(atmoGeo);
    materials.push(atmoMat);
    shaderUniformMats.push(atmoMat);
  } else {
    // Planetary Technology System: 3 distant bodies + 2 subtle orbital rings
    const bodies: { pos: [number, number, number]; r: number; color: string }[] = [
      { pos: [0, 0, 0], r: 1.55, color: '#1B2D47' },
      { pos: [-3.4, 0.9, -1.8], r: 0.72, color: '#334863' },
      { pos: [3.6, -0.8, 1.5], r: 0.54, color: '#4A433B' },
    ];

    bodies.forEach((b, idx) => {
      const geo = new THREE.SphereGeometry(b.r, lowQuality ? 20 : 32, lowQuality ? 16 : 24);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.color),
        roughness: 0.72,
        metalness: 0.15,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...b.pos);
      group.add(mesh);
      geometries.push(geo);
      materials.push(mat);
      rotatingMeshes.push({ mesh, speed: 0.015 + idx * 0.008 });
    });

    const ringRadii = [3.6, 5.2];
    ringRadii.forEach((r, idx) => {
      const ringGeo = new THREE.RingGeometry(r, r + 0.022, lowQuality ? 48 : 84);
      const ringMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? '#6499C9' : '#C69C63',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.42 + idx * 0.08;
      ring.rotation.y = 0.18;
      group.add(ring);
      geometries.push(ringGeo);
      materials.push(ringMat);
    });
  }

  const update = (
    elapsedSec: number,
    sunDirection: THREE.Vector3,
    visibility: number
  ) => {
    const v = Math.min(Math.max(visibility, 0), 1);
    currentVisibility = v;
    group.visible = v > 0.01;
    if (!group.visible) return;

    if (earthLayers) {
      const orbit = computeEarthOrbitState(
        currentOriginProgress,
        elapsedSec,
        currentReducedMotion
      );
      earthLayers.update(
        elapsedSec,
        sunDirection,
        0.92,
        0.72,
        v,
        orbit.rotationY,
        orbit.cloudRotationY
      );
      return;
    }

    rotatingMeshes.forEach(({ mesh, speed }) => {
      mesh.rotation.y = elapsedSec * speed;
    });

    shaderUniformMats.forEach((mat) => {
      if (mat.uniforms.uSunDir) mat.uniforms.uSunDir.value.copy(sunDirection);
      if (mat.uniforms.uTime) mat.uniforms.uTime.value = elapsedSec;
      if (mat.uniforms.uOpacity) mat.uniforms.uOpacity.value = v;
    });

    if (variant === 'system') {
      materials.forEach((mat, idx) => {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.opacity = v;
        } else if (mat instanceof THREE.MeshBasicMaterial) {
          mat.opacity = v * (idx % 2 === 0 ? 0.22 : 0.28);
        }
      });
    }
  };

  const setOrbitState = (originLocalProgress: number, reducedMotion: boolean) => {
    currentOriginProgress = originLocalProgress;
    currentReducedMotion = reducedMotion;
  };

  const projectOriginMarker = (
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number
  ): MarkerScreenProjection => {
    if (!originMarker || !earthLayers) {
      return {
        visible: false,
        x: 0,
        y: 0,
        facingDot: 0,
        coord: ORIGIN_COORDINATES,
      };
    }
    return originMarker.project(
      earthLayers.group,
      camera,
      width,
      height,
      currentVisibility
    );
  };

  const dispose = () => {
    earthLayers?.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  if (variant === 'earth') {
    return {
      id,
      group,
      update,
      dispose,
      setOrbitState,
      projectOriginMarker,
    } as EarthLandmarkHandle;
  }

  return { id, group, update, dispose };
}

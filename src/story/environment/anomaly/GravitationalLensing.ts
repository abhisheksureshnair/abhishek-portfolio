import * as THREE from 'three';

const LENSING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LENSING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uQuality;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    vec2 p = (vUv - vec2(0.5)) * 2.0;
    float r = max(length(p), 1e-4);
    float angle = atan(p.y, p.x);

    // Shadow radius and Einstein photon ring radius in normalized billboard coords
    float rShadow = 0.255;
    float rPhoton = 0.268;

    // Bounded radial gravitational lensing deflection (no singularity at r -> 0)
    float safeR = max(r, rShadow * 0.92);
    float bendStrength = 0.075 / (safeR * safeR + 0.035);
    vec2 dir = p / r;
    vec2 lensedUv = p - dir * min(bendStrength, 0.42);

    // Subtle lensed background starfield around Einstein ring
    float starLayer = 0.0;
    if (uQuality > 0.5) {
      vec2 starGrid = lensedUv * 26.0;
      vec2 cell = floor(starGrid);
      vec2 f = fract(starGrid) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.91) {
        float dStar = length(f - vec2((rnd - 0.91) * 4.0 - 0.2, fract(rnd * 17.3) - 0.5) * 0.5);
        float stretch = 1.0 + smoothstep(0.65, 0.26, r) * 2.2;
        starLayer = exp(-clamp(dStar * 18.0 / stretch, 0.0, 20.0)) * 0.55;
      }
    }

    // Crisp photon ring right outside the shadow
    float photonDist = abs(r - rPhoton);
    float photonRing = exp(-clamp(photonDist * 68.0, 0.0, 24.0)) * 1.15;
    float photonHalo = exp(-clamp(abs(r - 0.29) * 16.0, 0.0, 24.0)) * 0.42;

    // Upper & lower lensed accretion arcs (light from far side of disk bent over/under shadow)
    float verticalFactor = smoothstep(0.08, 0.42, abs(p.y));
    float lensedArcDist = abs(r - 0.305);
    float arcProfile = exp(-clamp(lensedArcDist * 26.0, 0.0, 24.0)) * verticalFactor;
    float arcTurbulence = 0.78 + 0.22 * noise2(vec2(angle * 3.0 - uTime * 0.45, r * 14.0));
    float lensedArc = arcProfile * arcTurbulence * 0.85;

    // Relativistic Doppler-inspired left-side boost
    float doppler = 0.86 + 0.22 * clamp(-p.x / max(r, 0.05), -1.0, 1.0);

    // Outer orbital-blue scattering & soft vignette fade at billboard edge
    float edgeFade = 1.0 - smoothstep(0.62, 0.98, r);
    float shadowCut = smoothstep(rShadow - 0.015, rShadow + 0.012, r);

    vec3 whiteHot = vec3(0.98, 0.94, 0.86);
    vec3 solarGold = vec3(0.776, 0.612, 0.388);
    vec3 orbitalBlue = vec3(0.392, 0.600, 0.788);

    vec3 col = vec3(0.0);
    col += mix(solarGold, whiteHot, clamp(photonRing, 0.0, 1.0)) * photonRing * doppler;
    col += mix(orbitalBlue, solarGold, 0.65) * (photonHalo + lensedArc) * doppler;
    col += vec3(0.86, 0.91, 0.98) * starLayer * shadowCut;

    float alpha = (photonRing + photonHalo + lensedArc + starLayer * 0.65) * shadowCut * edgeFade * uOpacity;
    alpha = clamp(alpha, 0.0, 0.96);
    if (alpha < 0.008) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export interface GravitationalLensingHandle {
  mesh: THREE.Mesh;
  update: (elapsedSec: number, camera: THREE.Camera, visibility: number, qualityTier: 'high' | 'medium' | 'low') => void;
  dispose: () => void;
}

export function createGravitationalLensing(): GravitationalLensingHandle {
  const geometry = new THREE.PlaneGeometry(9.6, 9.6);
  const material = new THREE.ShaderMaterial({
    vertexShader: LENSING_VERT,
    fragmentShader: LENSING_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uQuality: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geometry, material);

  const update = (
    elapsedSec: number,
    camera: THREE.Camera,
    visibility: number,
    qualityTier: 'high' | 'medium' | 'low'
  ) => {
    mesh.quaternion.copy(camera.quaternion);
    material.uniforms.uTime.value = elapsedSec;
    material.uniforms.uOpacity.value = visibility;
    material.uniforms.uQuality.value = qualityTier === 'low' ? 0.0 : 1.0;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { mesh, update, dispose };
}

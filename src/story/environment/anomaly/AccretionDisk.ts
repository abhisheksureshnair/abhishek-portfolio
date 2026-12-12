import * as THREE from 'three';

const DISK_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISK_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uQuality;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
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

  float fbm(vec2 p, float octaves) {
    float sum = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      if (float(i) >= octaves) break;
      sum += amp * noise2(p);
      p = rot * p * 2.05;
      amp *= 0.5;
    }
    return sum;
  }

  void main() {
    vec2 p = (vUv - vec2(0.5)) * 2.0;
    float r = max(length(p), 1e-4);
    float angle = atan(p.y, p.x);

    // ISCO inner boundary and outer accretion falloff
    float innerEdge = smoothstep(0.28, 0.34, r);
    float outerEdge = 1.0 - smoothstep(0.62, 0.98, r);
    float radialMask = innerEdge * outerEdge;
    if (radialMask < 0.005) discard;

    // Differential Keplerian-inspired angular shear
    float safeR = max(r, 0.22);
    float angularSpeed = 0.42 / pow(safeR, 1.25);
    float shearedAngle = angle - uTime * angularSpeed + 4.5 / safeR;

    float octaves = uQuality > 0.5 ? 4.0 : 2.0;
    vec2 polarSample = vec2(cos(shearedAngle), sin(shearedAngle)) * (2.2 + r * 3.5);
    float streaks = fbm(polarSample + vec2(r * 7.0, -uTime * 0.12), octaves);
    float fineRings = 0.72 + 0.28 * sin(r * 46.0 + streaks * 4.2);

    float density = radialMask * (0.45 + 0.75 * streaks) * fineRings;

    // Relativistic Doppler beaming: approaching left side brighter & slightly hotter
    float doppler = 0.80 + 0.28 * clamp(-p.x / safeR, -1.0, 1.0);
    float temp = clamp(1.0 - (r - 0.30) / 0.58, 0.0, 1.0);

    vec3 whiteHot = vec3(0.99, 0.95, 0.86);
    vec3 solarGold = vec3(0.82, 0.63, 0.38);
    vec3 deepAmber = vec3(0.56, 0.34, 0.16);
    vec3 copperEdge = vec3(0.24, 0.14, 0.09);

    vec3 col = mix(copperEdge, deepAmber, smoothstep(0.0, 0.35, temp));
    col = mix(col, solarGold, smoothstep(0.30, 0.72, temp));
    col = mix(col, whiteHot, smoothstep(0.72, 1.0, temp));
    col *= doppler * (0.75 + 0.6 * streaks);

    float alpha = clamp(density * 0.92 * uOpacity, 0.0, 0.95);
    if (alpha < 0.008) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export interface AccretionDiskHandle {
  mesh: THREE.Mesh;
  update: (elapsedSec: number, visibility: number, qualityTier: 'high' | 'medium' | 'low') => void;
  dispose: () => void;
}

export function createAccretionDisk(): AccretionDiskHandle {
  const geometry = new THREE.PlaneGeometry(9.2, 9.2);
  const material = new THREE.ShaderMaterial({
    vertexShader: DISK_VERT,
    fragmentShader: DISK_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uQuality: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geometry, material);
  // Tilted equatorial plane so upper/lower lensed arcs & disk depth read clearly
  mesh.rotation.set(-Math.PI * 0.41, 0.12, -0.18);

  const update = (
    elapsedSec: number,
    visibility: number,
    qualityTier: 'high' | 'medium' | 'low'
  ) => {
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

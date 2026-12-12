import * as THREE from 'three';

export interface AtmosphereLayerHandle {
  mesh: THREE.Mesh;
  update: (
    elapsedSec: number,
    nebulaDensity: number,
    solarGlow: number,
    cameraZ: number
  ) => void;
  dispose: () => void;
}

const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDensity;
  uniform float uSolarGlow;
  varying vec2 vUv;

  // Lightweight procedural value noise for subtle interstellar dust
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    vec2 uv = vUv;
    float n1 = noise(uv * 3.2 + vec2(uTime * 0.012, -uTime * 0.008));
    float n2 = noise(uv * 6.5 - vec2(uTime * 0.008, uTime * 0.01));
    float dust = clamp(n1 * 0.65 + n2 * 0.35, 0.0, 1.0);

    // Restrained nebula band across mid-sky
    float band = exp(-pow((uv.y - 0.45) * 3.2, 2.0));
    vec3 deepNebula = vec3(0.078, 0.133, 0.220); // #142238
    vec3 orbitalScatter = vec3(0.392, 0.600, 0.788); // #6499C9
    vec3 solarScatter = vec3(0.776, 0.612, 0.388); // #C69C63

    // Subtle solar scattering near lower-right horizon
    float sunDist = length(uv - vec2(0.68, 0.22));
    float sunHalo = exp(-sunDist * 4.5) * uSolarGlow * 0.28;

    vec3 col = mix(deepNebula, orbitalScatter, dust * 0.28) * band * dust * uDensity;
    col += solarScatter * sunHalo;

    float alpha = clamp(band * dust * 0.38 * uDensity + sunHalo, 0.0, 0.48);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createAtmosphereLayer(): AtmosphereLayerHandle {
  const geometry = new THREE.PlaneGeometry(76, 46);
  const material = new THREE.ShaderMaterial({
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: NEBULA_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uDensity: { value: 0.36 },
      uSolarGlow: { value: 0.92 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0, -34);

  const update = (
    elapsedSec: number,
    nebulaDensity: number,
    solarGlow: number,
    cameraZ: number
  ) => {
    mesh.position.z = cameraZ - 34;
    material.uniforms.uTime.value = elapsedSec;
    material.uniforms.uDensity.value = nebulaDensity;
    material.uniforms.uSolarGlow.value = solarGlow;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { mesh, update, dispose };
}

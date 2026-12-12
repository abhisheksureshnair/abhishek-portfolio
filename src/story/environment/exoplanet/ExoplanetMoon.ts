import * as THREE from 'three';

const MOON_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormalWorld;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const MOON_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec3 vLocalPos;
  varying vec3 vNormalWorld;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 l = normalize(uSunDir);
    float regolith = hash31(floor(vLocalPos * 14.0));
    float ndotl = smoothstep(-0.08, 0.25, dot(n, l));
    vec3 baseCol = mix(vec3(0.28, 0.30, 0.34), vec3(0.46, 0.48, 0.52), regolith);
    vec3 col = baseCol * (0.04 + 0.96 * ndotl);
    gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
  }
`;

export interface ExoplanetMoonHandle {
  mesh: THREE.Mesh;
  update: (elapsedSec: number, sunDirection: THREE.Vector3, visibility: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function createExoplanetMoon(planetRadius: number): ExoplanetMoonHandle {
  const geo = new THREE.SphereGeometry(0.95, 20, 16);
  const mat = new THREE.ShaderMaterial({
    vertexShader: MOON_VERT,
    fragmentShader: MOON_FRAG,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.52, 0.34, -0.78).normalize() },
      uOpacity: { value: 1 },
    },
    transparent: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  const orbitRadius = planetRadius + 4.4;

  const update = (
    elapsedSec: number,
    sunDirection: THREE.Vector3,
    visibility: number,
    reducedMotion: boolean
  ) => {
    const angle = (reducedMotion ? 0 : elapsedSec * 0.04) + 0.95;
    mesh.position.set(
      Math.cos(angle) * orbitRadius * 0.65,
      planetRadius + 2.4 + Math.sin(angle) * 0.65,
      Math.sin(angle) * orbitRadius * 0.45
    );
    mat.uniforms.uSunDir.value.copy(sunDirection);
    mat.uniforms.uOpacity.value = visibility;
  };

  const dispose = () => {
    geo.dispose();
    mat.dispose();
  };

  return { mesh, update, dispose };
}

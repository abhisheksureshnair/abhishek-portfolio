import * as THREE from 'three';

const ATMO_VERT = /* glsl */ `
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

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uStarDir;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSelected;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    vec3 l = normalize(uStarDir);

    float viewDot = clamp(abs(dot(n, v)), 0.0, 1.0);
    float limb = pow(clamp(1.0 - viewDot, 0.0, 1.0), 3.0);
    float sunAlign = clamp(dot(n, l) * 0.5 + 0.5, 0.0, 1.0);

    float alpha = limb * (0.18 + 0.52 * sunAlign + 0.25 * uSelected) * uOpacity;
    alpha = clamp(alpha, 0.0, 0.82);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createPlanetAtmosphereMaterial(
  color: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
    uniforms: {
      uStarDir: { value: new THREE.Vector3(1, 0, 0) },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 1 },
      uSelected: { value: 0 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

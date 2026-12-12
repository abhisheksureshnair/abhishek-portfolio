import * as THREE from 'three';

const ATMO_VERT = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec3 toCam = cameraPosition - worldPos.xyz;
    float len = max(length(toCam), 1e-4);
    vViewDir = toCam / len;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    vec3 l = normalize(uSunDir);

    float viewDot = clamp(abs(dot(n, v)), 0.0, 1.0);
    float limb = pow(clamp(1.0 - viewDot, 0.0, 1.0), 3.0);
    float sunAlign = clamp(dot(n, l) * 0.5 + 0.5, 0.0, 1.0);
    float sunriseScatter = pow(sunAlign, 4.5);

    vec3 rayleighBlue = vec3(0.392, 0.62, 0.85);
    vec3 mieGold = vec3(0.92, 0.68, 0.40);
    vec3 col = mix(rayleighBlue, mieGold, sunriseScatter * 0.68);

    float alpha = clamp(limb * (0.20 + 0.68 * sunAlign) * uOpacity, 0.0, 0.86);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function createExoplanetAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.52, 0.34, -0.78).normalize() },
      uOpacity: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
  });
}

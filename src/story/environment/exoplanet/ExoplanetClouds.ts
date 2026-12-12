import * as THREE from 'three';

const CLOUDS_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormalWorld;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CLOUDS_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec3 vLocalPos;
  varying vec3 vNormalWorld;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);
    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
  }

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 l = normalize(uSunDir);

    // Zonal wind-band stretched 3D weather systems
    vec3 p = vec3(vLocalPos.x * 2.4, vLocalPos.y * 4.6, vLocalPos.z * 2.4);
    float swirl = noise3(p * 1.15);
    float bands = 0.55 * noise3(p * 1.8 + vec3(swirl * 0.9)) + 0.45 * noise3(p * 3.4);
    float cloudMask = smoothstep(0.50, 0.78, bands);

    float ndotl = dot(n, l);
    float day = smoothstep(-0.12, 0.28, ndotl);
    float sunrise = smoothstep(-0.14, 0.14, ndotl) * (1.0 - smoothstep(0.14, 0.46, ndotl));

    vec3 cloudCol = mix(vec3(0.86, 0.91, 0.97), vec3(0.95, 0.74, 0.48), sunrise * 0.72);
    float alpha = clamp(cloudMask * (0.08 + 0.64 * day) * uOpacity, 0.0, 0.72);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(cloudCol, alpha);
  }
`;

export function createExoplanetCloudsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: CLOUDS_VERT,
    fragmentShader: CLOUDS_FRAG,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.52, 0.34, -0.78).normalize() },
      uOpacity: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
  });
}

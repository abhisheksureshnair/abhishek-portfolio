import * as THREE from 'three';
import { PlanetArchetype } from '@/story/config/technologyPlanetPresets';

const PLANET_VERT = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec3 toCam = cameraPosition - worldPos.xyz;
    float len = max(length(toCam), 1e-5);
    vViewDir = toCam / len;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PLANET_FRAG = /* glsl */ `
  uniform int uArchetype;
  uniform vec3 uStarDir;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSelected;
  uniform vec3 uAccent;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  float hash3(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash3(i);
    float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);
    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
  }

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    vec3 l = normalize(uStarDir);

    float posLen = max(length(vLocalPos), 1e-5);
    vec3 dir = vLocalPos / posLen;

    float n1 = noise3(dir * 3.2);
    float n2 = noise3(dir * 7.4);
    float fbm = n1 * 0.65 + n2 * 0.35;

    vec3 surface = vec3(0.2);
    float specBoost = 0.0;

    if (uArchetype == 0) {
      // Aether: deep blue atmospheric bands + cloud wisps
      float bands = sin(dir.y * 10.0 + n1 * 2.5) * 0.5 + 0.5;
      float clouds = smoothstep(0.54, 0.78, noise3(dir * 4.2 + vec3(uTime * 0.015, 0.0, 0.0)));
      surface = mix(vec3(0.07, 0.20, 0.38), vec3(0.28, 0.52, 0.76), bands * 0.7 + fbm * 0.3);
      surface = mix(surface, vec3(0.86, 0.91, 0.97), clouds * 0.45);
      specBoost = 0.25;
    } else if (uArchetype == 1) {
      // Meridian: blue-green terrestrial oceans & continents
      float landMask = smoothstep(0.49, 0.58, fbm);
      float clouds = smoothstep(0.58, 0.80, noise3(dir * 4.8 - vec3(uTime * 0.012, 0.0, 0.0)));
      vec3 ocean = vec3(0.05, 0.21, 0.34);
      vec3 land = mix(vec3(0.14, 0.34, 0.28), vec3(0.32, 0.42, 0.29), n2);
      surface = mix(ocean, land, landMask);
      surface = mix(surface, vec3(0.88, 0.93, 0.98), clouds * 0.48);
      specBoost = (1.0 - landMask) * 0.32;
    } else if (uArchetype == 2) {
      // Titan: rocky amber & graphite terrain
      surface = mix(vec3(0.14, 0.16, 0.20), vec3(0.58, 0.37, 0.19), smoothstep(0.35, 0.72, fbm));
    } else if (uArchetype == 3) {
      // Nexus: pale blue & silver gas giant bands
      float bands = sin(dir.y * 16.0 + n1 * 1.8) * 0.5 + 0.5;
      surface = mix(vec3(0.44, 0.56, 0.70), vec3(0.82, 0.87, 0.93), bands * 0.75 + n2 * 0.25);
    } else if (uArchetype == 4) {
      // Forge: dark basalt rock with muted copper geological fissures
      float fissure = 1.0 - smoothstep(0.0, 0.09, abs(fbm - 0.5));
      surface = mix(vec3(0.09, 0.11, 0.15), vec3(0.56, 0.34, 0.22), fissure * 0.85);
    } else {
      // Horizon: icy crust with subtle glacial fractures
      float fracture = 1.0 - smoothstep(0.0, 0.07, abs(n2 - 0.5));
      surface = mix(vec3(0.58, 0.74, 0.88), vec3(0.88, 0.93, 0.98), fbm);
      surface = mix(surface, vec3(0.32, 0.50, 0.68), fracture * 0.45);
      specBoost = 0.22;
    }

    float ndotl = dot(n, l);
    float diffuse = smoothstep(-0.08, 0.28, ndotl) * clamp(ndotl * 0.85 + 0.15, 0.0, 1.0);

    vec3 halfVec = l + v;
    float halfLen = max(length(halfVec), 1e-5);
    float spec = pow(clamp(dot(n, halfVec / halfLen), 0.0, 1.0), 32.0) * specBoost * smoothstep(0.0, 0.2, ndotl);

    float fresnel = pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 3.0);
    vec3 nightSide = vec3(0.020, 0.028, 0.048);
    vec3 col = mix(nightSide, surface * 1.06, diffuse) + vec3(1.0, 0.95, 0.88) * spec;
    col += uAccent * fresnel * (0.18 + 0.35 * uSelected);

    gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
  }
`;

const ARCHETYPE_INDEX: Record<PlanetArchetype, number> = {
  'ocean-banded': 0,
  terrestrial: 1,
  'rocky-amber': 2,
  'gas-ringed': 3,
  'volcanic-dark': 4,
  'ice-world': 5,
};

export function createPlanetMaterial(
  archetype: PlanetArchetype,
  accentColor: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    uniforms: {
      uArchetype: { value: ARCHETYPE_INDEX[archetype] },
      uStarDir: { value: new THREE.Vector3(1, 0, 0) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uSelected: { value: 0 },
      uAccent: { value: new THREE.Color(accentColor) },
    },
    transparent: true,
  });
}

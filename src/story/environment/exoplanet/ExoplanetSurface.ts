import * as THREE from 'three';

const SURFACE_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec3 toCam = cameraPosition - worldPos.xyz;
    float len = max(length(toCam), 1e-4);
    vViewDir = toCam / len;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SURFACE_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  uniform float uQuality;
  varying vec3 vLocalPos;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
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
    float nxy0 = mix(nx00, nx10, u.y);
    float nxy1 = mix(nx01, nx11, u.y);
    return mix(nxy0, nxy1, u.z);
  }

  float fbm3(vec3 p, float octaves) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= octaves) break;
      sum += amp * noise3(p);
      p = p * 2.07 + vec3(1.7, -2.3, 1.1);
      amp *= 0.5;
    }
    return sum;
  }

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    vec3 l = normalize(uSunDir);

    // Seeded 3D spherical coordinates (zero UV seams or polar artifacts)
    vec3 seedPos = vLocalPos * 2.6 + vec3(4.2, -1.7, 3.1);
    float oct = uQuality > 0.5 ? 4.0 : 2.0;
    float warp = fbm3(seedPos * 0.85, 2.0);
    float elevation = fbm3(seedPos + vec3(warp * 0.85), oct);
    float moisture = fbm3(seedPos * 1.45 + vec3(11.3, 5.1, -3.7), 2.0);
    float lat = abs(vLocalPos.y);

    float seaLevel = 0.51;
    float isLand = smoothstep(seaLevel - 0.015, seaLevel + 0.02, elevation);

    // Ocean: deep sapphire -> turquoise coastal shelf
    float coastal = smoothstep(seaLevel - 0.08, seaLevel, elevation);
    vec3 deepOcean = vec3(0.024, 0.085, 0.195);
    vec3 coastalTurquoise = vec3(0.08, 0.34, 0.44);
    vec3 oceanColor = mix(deepOcean, coastalTurquoise, coastal);

    // Land: temperate green -> dry continental ochre -> mountain granite
    float landAlt = clamp((elevation - seaLevel) / 0.35, 0.0, 1.0);
    vec3 temperateGreen = vec3(0.11, 0.25, 0.14);
    vec3 dryOchre = vec3(0.42, 0.34, 0.22);
    vec3 mountainRock = vec3(0.32, 0.31, 0.30);

    vec3 biome = mix(dryOchre, temperateGreen, smoothstep(0.32, 0.68, moisture));
    vec3 landColor = mix(biome, mountainRock, smoothstep(0.42, 0.82, landAlt));

    // Polar ice caps modulated by latitude and elevation
    float iceMask = smoothstep(0.74, 0.90, lat + landAlt * 0.18 + (warp - 0.5) * 0.08);
    vec3 iceColor = vec3(0.84, 0.89, 0.94);

    vec3 surfaceAlbedo = mix(oceanColor, landColor, isLand);
    surfaceAlbedo = mix(surfaceAlbedo, iceColor, iceMask);

    // Day/night terminator & sunrise illumination
    float ndotl = dot(n, l);
    float dayFactor = smoothstep(-0.14, 0.22, ndotl);
    float horizonWarmth = smoothstep(-0.12, 0.18, ndotl) * (1.0 - smoothstep(0.18, 0.55, ndotl));

    // Ocean specular reflection (masked strictly to ice-free ocean)
    vec3 h = normalize(l + v);
    float specBase = clamp(dot(n, h), 0.0, 1.0);
    float oceanSpec = pow(specBase, 42.0) * (1.0 - isLand) * (1.0 - iceMask) * dayFactor * 0.52;

    // Subtle Rayleigh rim
    float fresnel = pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 3.6);
    vec3 orbitalBlue = vec3(0.392, 0.600, 0.788);
    vec3 solarGold = vec3(0.85, 0.62, 0.36);

    vec3 nightAmbient = vec3(0.012, 0.020, 0.036);
    vec3 litSurface = surfaceAlbedo * (0.04 + 1.08 * dayFactor) + nightAmbient;
    litSurface += solarGold * horizonWarmth * 0.14;
    litSurface += mix(vec3(0.85, 0.92, 1.0), solarGold, 0.45) * oceanSpec;
    litSurface += orbitalBlue * fresnel * (0.18 + 0.48 * dayFactor);

    gl_FragColor = vec4(litSurface, clamp(uOpacity, 0.0, 1.0));
  }
`;

export function createExoplanetSurfaceMaterial(
  lowQuality: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SURFACE_VERT,
    fragmentShader: SURFACE_FRAG,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.52, 0.34, -0.78).normalize() },
      uOpacity: { value: 1 },
      uQuality: { value: lowQuality ? 0.0 : 1.0 },
    },
    transparent: true,
  });
}

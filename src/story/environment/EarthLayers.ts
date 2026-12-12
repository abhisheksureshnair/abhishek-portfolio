import * as THREE from 'three';

export interface EarthLayersHandle {
  group: THREE.Group;
  surfaceMesh: THREE.Mesh;
  update: (
    elapsedSec: number,
    sunDirection: THREE.Vector3,
    atmosphereIntensity: number,
    solarGlow: number,
    opacity: number,
    overrideRotationY?: number,
    overrideCloudRotationY?: number
  ) => void;
  dispose: () => void;
}

const EARTH_SURFACE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec3 toCam = cameraPosition - worldPos.xyz;
    float len = max(length(toCam), 1e-5);
    vViewDir = toCam / len;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const EARTH_SURFACE_FRAG = /* glsl */ `
  uniform sampler2D uDayMap;
  uniform sampler2D uSpecularMap;
  uniform sampler2D uLightsMap;
  uniform float uHasTextures;
  uniform vec3 uSunDir;
  uniform float uSolarGlow;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    vec3 l = normalize(uSunDir);

    float ndotl = dot(n, l);
    float diffuse = smoothstep(-0.08, 0.25, ndotl) * clamp(ndotl * 0.85 + 0.15, 0.0, 1.0);

    vec3 dayColor = vec3(0.06, 0.16, 0.30);
    float specMask = 0.4;
    vec3 nightLights = vec3(0.0);

    if (uHasTextures > 0.5) {
      dayColor = texture2D(uDayMap, vUv).rgb;
      specMask = texture2D(uSpecularMap, vUv).r;
      nightLights = texture2D(uLightsMap, vUv).rgb;
    }

    // Restrained ocean specular highlight
    vec3 halfVec = l + v;
    float halfLen = max(length(halfVec), 1e-5);
    vec3 h = halfVec / halfLen;
    float specAngle = clamp(dot(n, h), 0.0, 1.0);
    float oceanSpec = pow(specAngle, 42.0) * specMask * smoothstep(0.0, 0.2, ndotl) * 0.42 * uSolarGlow;

    // Subtle atmospheric ambient & limb scattering on day/terminator
    float fresnel = pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 3.4);
    vec3 atmoRim = vec3(0.32, 0.58, 0.86) * fresnel * (0.18 + 0.55 * clamp(ndotl + 0.3, 0.0, 1.0));

    // Night-side city lights appear only on the dark hemisphere (ordered smoothstep edges)
    float nightMask = 1.0 - smoothstep(-0.20, 0.10, ndotl);
    vec3 cityCol = nightLights * vec3(1.0, 0.78, 0.48) * nightMask * 0.85;

    vec3 darkSide = vec3(0.014, 0.028, 0.058);
    // Balance overly warm continental tones for natural orbital color
    float luma = dot(dayColor, vec3(0.299, 0.587, 0.114));
    vec3 balancedDay = mix(dayColor, vec3(luma), 0.14) * vec3(0.94, 0.99, 1.06);
    vec3 col = mix(darkSide, balancedDay * 1.06, diffuse);
    col += vec3(1.0, 0.94, 0.84) * oceanSpec;
    col += atmoRim + cityCol;

    gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
  }
`;

const EARTH_CLOUD_FRAG = /* glsl */ `
  uniform sampler2D uCloudMap;
  uniform float uHasCloudMap;
  uniform vec3 uSunDir;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalWorld;

  void main() {
    if (uHasCloudMap < 0.5) discard;
    vec4 cloudSample = texture2D(uCloudMap, vUv);
    float cloudAlpha = cloudSample.a * 0.78;
    if (cloudAlpha < 0.01) discard;

    vec3 n = normalize(vNormalWorld);
    vec3 l = normalize(uSunDir);
    float ndotl = dot(n, l);
    float dayFactor = smoothstep(-0.14, 0.28, ndotl);
    float terminatorWarm = exp(-pow(ndotl * 5.0, 2.0)) * 0.22;

    vec3 dayCloud = vec3(0.94, 0.96, 0.99);
    vec3 nightCloud = vec3(0.03, 0.05, 0.09);
    vec3 warmTint = vec3(0.88, 0.68, 0.44) * terminatorWarm;

    vec3 col = mix(nightCloud, dayCloud, dayFactor) + warmTint;
    gl_FragColor = vec4(col, clamp(cloudAlpha * uOpacity, 0.0, 0.85));
  }
`;

const EARTH_ATMO_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uAtmosphereIntensity;
  uniform float uSolarGlow;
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

    // Mie forward solar scattering near the sun-facing limb
    float sunView = clamp(dot(-v, l), 0.0, 1.0);
    float mie = pow(sunView, 6.0) * 0.45 * uSolarGlow;

    vec3 rayleighBlue = vec3(0.32, 0.58, 0.88);
    vec3 solarWarm = vec3(0.85, 0.66, 0.42);
    vec3 col = mix(rayleighBlue, solarWarm, clamp(mie, 0.0, 0.72));

    float alpha = limb * (0.20 + 0.65 * sunAlign + mie * 0.35) * uAtmosphereIntensity * uOpacity;
    alpha = clamp(alpha, 0.0, 0.88);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

// Shared texture cache so CH 01 and CH 02 reuse the same GPU textures without duplicate downloads
let cachedTextures: {
  day: THREE.Texture;
  spec: THREE.Texture;
  lights: THREE.Texture;
  clouds: THREE.Texture;
} | null = null;

function getEarthTextures(
  onReady?: () => void
): {
  day: THREE.Texture;
  spec: THREE.Texture;
  lights: THREE.Texture;
  clouds: THREE.Texture;
} {
  if (cachedTextures) return cachedTextures;

  const loader = new THREE.TextureLoader();
  let loadedCount = 0;
  const markLoaded = () => {
    loadedCount += 1;
    if (loadedCount >= 4) onReady?.();
  };

  const loadTex = (path: string, srgb: boolean) => {
    const tex = loader.load(
      path,
      () => markLoaded(),
      undefined,
      () => {
        // Fallback silently on texture failure
      }
    );
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  cachedTextures = {
    day: loadTex('/story/textures/earth/earth_atmos_2048.jpg', true),
    spec: loadTex('/story/textures/earth/earth_specular_2048.jpg', false),
    lights: loadTex('/story/textures/earth/earth_lights_2048.png', true),
    clouds: loadTex('/story/textures/earth/earth_clouds_1024.png', true),
  };

  return cachedTextures;
}

export function createEarthLayers(
  radius: number,
  segments: number,
  includeClouds: boolean
): EarthLayersHandle {
  const group = new THREE.Group();
  const textures = getEarthTextures();

  const surfaceGeo = new THREE.SphereGeometry(radius, segments, Math.floor(segments * 0.75));
  const surfaceMat = new THREE.ShaderMaterial({
    vertexShader: EARTH_SURFACE_VERT,
    fragmentShader: EARTH_SURFACE_FRAG,
    uniforms: {
      uDayMap: { value: textures.day },
      uSpecularMap: { value: textures.spec },
      uLightsMap: { value: textures.lights },
      uHasTextures: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.42, 0.58, -0.69).normalize() },
      uSolarGlow: { value: 0.95 },
      uOpacity: { value: 1.0 },
    },
    transparent: true,
  });
  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  // Subtle axial tilt so northern/tropical latitudes sit cleanly in view
  surfaceMesh.rotation.y = 3.1;
  surfaceMesh.rotation.z = 0.08;
  group.add(surfaceMesh);

  let cloudGeo: THREE.SphereGeometry | null = null;
  let cloudMat: THREE.ShaderMaterial | null = null;
  let cloudMesh: THREE.Mesh | null = null;

  if (includeClouds) {
    cloudGeo = new THREE.SphereGeometry(
      radius * 1.012,
      segments,
      Math.floor(segments * 0.75)
    );
    cloudMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_SURFACE_VERT,
      fragmentShader: EARTH_CLOUD_FRAG,
      uniforms: {
        uCloudMap: { value: textures.clouds },
        uHasCloudMap: { value: 1.0 },
        uSunDir: { value: new THREE.Vector3(0.42, 0.58, -0.69).normalize() },
        uOpacity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
    });
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.rotation.y = 3.1;
    cloudMesh.rotation.z = 0.08;
    group.add(cloudMesh);
  }

  const atmoGeo = new THREE.SphereGeometry(
    radius * 1.045,
    segments,
    Math.floor(segments * 0.75)
  );
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: EARTH_SURFACE_VERT,
    fragmentShader: EARTH_ATMO_FRAG,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.42, 0.58, -0.69).normalize() },
      uAtmosphereIntensity: { value: 1.0 },
      uSolarGlow: { value: 0.95 },
      uOpacity: { value: 1.0 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  group.add(atmoMesh);

  const update = (
    elapsedSec: number,
    sunDirection: THREE.Vector3,
    atmosphereIntensity: number,
    solarGlow: number,
    opacity: number,
    overrideRotationY?: number,
    overrideCloudRotationY?: number
  ) => {
    const texReady =
      textures.day.image && textures.lights.image && textures.spec.image ? 1.0 : 0.0;
    surfaceMat.uniforms.uHasTextures.value = texReady;
    surfaceMat.uniforms.uSunDir.value.copy(sunDirection);
    surfaceMat.uniforms.uSolarGlow.value = solarGlow;
    surfaceMat.uniforms.uOpacity.value = opacity;

    // Subtle planetary & independent cloud rotation
    surfaceMesh.rotation.y =
      overrideRotationY !== undefined
        ? overrideRotationY
        : 3.1 + elapsedSec * 0.004;

    if (cloudMesh && cloudMat) {
      cloudMesh.rotation.y =
        overrideCloudRotationY !== undefined
          ? overrideCloudRotationY
          : 3.1 + elapsedSec * 0.0065;
      cloudMat.uniforms.uHasCloudMap.value = textures.clouds.image ? 1.0 : 0.0;
      cloudMat.uniforms.uSunDir.value.copy(sunDirection);
      cloudMat.uniforms.uOpacity.value = opacity;
    }

    atmoMat.uniforms.uSunDir.value.copy(sunDirection);
    atmoMat.uniforms.uAtmosphereIntensity.value = atmosphereIntensity;
    atmoMat.uniforms.uSolarGlow.value = solarGlow;
    atmoMat.uniforms.uOpacity.value = opacity;
  };

  const dispose = () => {
    surfaceGeo.dispose();
    surfaceMat.dispose();
    cloudGeo?.dispose();
    cloudMat?.dispose();
    atmoGeo.dispose();
    atmoMat.dispose();
  };

  return { group, surfaceMesh, update, dispose };
}

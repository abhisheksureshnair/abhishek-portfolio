import * as THREE from 'three';
import { KINGDOM_PALETTE, SUN_POSITION } from '../config/kingdomConfig';

/**
 * Atmospheric golden-hour sky dome shader with high-altitude cirrus wisps,
 * rich three-stop gradient, warm Mie scattering, and soft radiant sun disc.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  const sunDir = new THREE.Vector3(SUN_POSITION[0], SUN_POSITION[1], SUN_POSITION[2]).normalize();

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color('#1F4678') },
      uMidColor: { value: new THREE.Color('#6FA4CE') },
      uHorizonColor: { value: new THREE.Color('#F5C88A') },
      uWarmGlowColor: { value: new THREE.Color('#F29E5E') },
      uSunColor: { value: new THREE.Color('#FFF2CE') },
      uSunDir: { value: sunDir },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uWarmGlowColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sun = normalize(uSunDir);
        float h = clamp(dir.y, -0.25, 1.0);

        // Smooth sunlit sky gradient
        float tHorizon = smoothstep(-0.04, 0.22, h);
        float tZenith = smoothstep(0.16, 0.82, h);
        vec3 col = mix(uHorizonColor, uMidColor, tHorizon);
        col = mix(col, uZenithColor, tZenith);

        // Warm golden-amber band toward the sun side near the horizon
        float sunDot = max(dot(dir, sun), 0.0);
        float horizonBand = 1.0 - smoothstep(-0.06, 0.34, abs(h - 0.04));
        col = mix(col, uWarmGlowColor, horizonBand * pow(sunDot, 2.0) * 0.52);

        // Soft drifting high-altitude golden cirrus clouds
        if (dir.y > 0.02) {
          vec2 skyUv = dir.xz / max(0.24, dir.y + 0.22);
          float cirrus = fbm(skyUv * 1.45 + vec2(uTime * 0.008, -uTime * 0.004));
          float cloudMask = smoothstep(0.46, 0.82, cirrus) * smoothstep(0.02, 0.18, dir.y) * (1.0 - smoothstep(0.68, 0.98, dir.y));
          vec3 cloudCol = mix(vec3(0.96, 0.92, 0.88), vec3(1.0, 0.84, 0.58), pow(sunDot, 2.5));
          col = mix(col, cloudCol, cloudMask * 0.55);
        }

        // Cool-warm twilight bounce below horizon
        float below = 1.0 - smoothstep(-0.22, 0.03, h);
        col = mix(col, mix(uHorizonColor, vec3(0.36, 0.46, 0.62), 0.55), below * 0.68);

        // Soft Mie scattering & restrained solar disc (avoids washing out right-edge UI)
        float wideGlow = pow(sunDot, 5.0) * 0.28;
        float tightGlow = pow(sunDot, 64.0) * 0.45;
        float disc = smoothstep(0.9985, 0.9995, sunDot) * 0.85;
        col += uSunColor * (wideGlow + tightGlow + disc);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Swirling luminous cloud-sea shader inspired by painterly fantasy skies.
 * Blends warm sunlit golden crests with deep cobalt-azure cloud troughs.
 */
export function createCloudSeaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uLitColor: { value: new THREE.Color('#FFF2DA') },
      uMidColor: { value: new THREE.Color('#C4D1E2') },
      uTroughColor: { value: new THREE.Color('#274E80') },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;

      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += sin(pos.x * 0.012 + uTime * 0.14) * 3.5 + cos(pos.y * 0.014 - uTime * 0.11) * 3.0;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uLitColor;
      uniform vec3 uMidColor;
      uniform vec3 uTroughColor;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vUv * 8.5 + vec2(uTime * 0.012, -uTime * 0.008);
        // Domain warp for painterly swirling cloud currents
        vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));
        float swirl = fbm(p + q * 2.25);

        vec3 col = mix(uTroughColor, uMidColor, smoothstep(0.24, 0.58, swirl));
        col = mix(col, uLitColor, smoothstep(0.56, 0.88, swirl));

        // Feather outer sea boundary smoothly into horizon sky
        float edge = length((vUv - 0.5) * 2.0);
        float alpha = (1.0 - smoothstep(0.55, 1.0, edge)) * (0.76 + swirl * 0.22);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Luminous layered waterfall shader with crisp vertical foam streaks,
 * cool cerulean shadows, sunlit crest highlights, rocky-ledge whitewater,
 * and smooth mist fade into the cloud sea below.
 */
export function createWaterfallMaterial(foamBoost = 1.0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uFoamBoost: { value: foamBoost },
      uShallowColor: { value: new THREE.Color('#8EDDF0') },
      uDeepColor: { value: new THREE.Color('#28679E') },
      uFoamColor: { value: new THREE.Color('#F8FCFF') },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying float vDistort;
      uniform float uTime;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float fall = 1.0 - uv.y;
        float waveA = sin(uv.y * 16.0 + uTime * 4.2 + uv.x * 6.5) * 0.14;
        float waveB = cos(uv.y * 29.0 + uTime * 6.1 - uv.x * 11.0) * 0.06;
        pos.z += (waveA + waveB) * (0.35 + fall * 0.65);
        pos.x += sin(uv.y * 9.0 + uTime * 2.4) * 0.08 * fall;
        vDistort = waveA + waveB;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying float vDistort;
      uniform float uTime;
      uniform float uFoamBoost;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // Irregular animated UV flow across 3 scales
        float warp = noise(vec2(vUv.x * 5.0, vUv.y * 3.0 + uTime * 0.9)) * 0.08;
        vec2 uv1 = vec2((vUv.x + warp) * 7.5, vUv.y * 2.2 + uTime * 1.45);
        vec2 uv2 = vec2((vUv.x - warp * 0.6) * 15.0, vUv.y * 4.4 + uTime * 2.25);
        vec2 uv3 = vec2(vUv.x * 26.0, vUv.y * 7.2 + uTime * 3.15);
        float streaks = noise(uv1) * 0.48 + noise(uv2) * 0.34 + noise(uv3) * 0.18;

        // Crest foam, mid-cascade rocky ledge burst, and bottom cloud mist
        float crestFoam = smoothstep(0.76, 0.98, vUv.y);
        float midBreak = exp(-pow((vUv.y - 0.54) * 9.0, 2.0)) * (0.45 + 0.55 * streaks);
        float bottomMist = 1.0 - smoothstep(0.0, 0.36, vUv.y);
        float foam = (smoothstep(0.46, 0.80, streaks) * 0.72 + crestFoam * 0.78 + midBreak * 0.45 + bottomMist * 0.68) * uFoamBoost;

        vec3 waterCol = mix(uDeepColor, uShallowColor, 0.28 + streaks * 0.62 + vDistort * 0.6);
        vec3 col = mix(waterCol, uFoamColor, clamp(foam, 0.0, 1.0));

        // Organic irregular edges and smooth dissolve into clouds below
        float edgeJitter = (noise(vec2(vUv.y * 6.0 + uTime * 1.2, vUv.x * 4.0)) - 0.5) * 0.08;
        float sideFade = smoothstep(0.0, 0.16, vUv.x + edgeJitter) * (1.0 - smoothstep(0.84, 1.0, vUv.x - edgeJitter));
        float topFade = smoothstep(1.0, 0.94, vUv.y);
        float bottomFade = smoothstep(0.0, 0.30, vUv.y);
        float alpha = sideFade * bottomFade * (0.72 + clamp(foam, 0.0, 1.0) * 0.24) * mix(0.85, 1.0, topFade);

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Animated stream/basin origin shader for waterfall headwaters.
 */
export function createStreamPoolMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color('#7CCFE4') },
      uDeepColor: { value: new THREE.Color('#2E6FA3') },
      uFoamColor: { value: new THREE.Color('#F4FAFF') },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(91.7, 213.3))) * 43758.5);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 c = vUv - 0.5;
        float dist = length(c) * 2.0;
        float mask = 1.0 - smoothstep(0.62, 0.98, dist);
        vec2 flowUv = vec2(vUv.x * 6.0, vUv.y * 6.0 - uTime * 0.95);
        float n = noise(flowUv) * 0.6 + noise(flowUv * 2.2 + vec2(uTime * 0.4, 0.0)) * 0.4;
        float lipFoam = smoothstep(0.15, 0.55, vUv.y) * smoothstep(0.55, 0.85, n);
        float edgeFoam = smoothstep(0.58, 0.88, dist) * 0.55;
        vec3 col = mix(uDeepColor, uShallowColor, 0.35 + n * 0.55);
        col = mix(col, uFoamColor, clamp(lipFoam * 0.6 + edgeFoam, 0.0, 1.0));
        float alpha = mask * (0.82 + n * 0.14);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Lightweight GPU-animated fine spray & mist particle shader for waterfall edges.
 */
export function createWaterfallSprayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#F2F9FF') },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      attribute float aScale;
      attribute float aPhase;
      attribute float aLifeOffset;
      uniform float uTime;
      varying float vAlpha;

      void main() {
        float t = fract(uTime * 0.42 + aLifeOffset);
        vec3 pos = position;
        // Gentle outward billow and gravity-assisted drift
        pos.x += sin(aPhase + t * 4.0) * (0.35 + t * 0.9);
        pos.z += t * 1.45;
        pos.y += (1.0 - t * 1.4) * 0.65;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((aScale * (1.0 + t * 1.1) * 210.0) / max(1.0, -mvPosition.z), 1.5, 20.0);
        vAlpha = sin(t * 3.14159) * 0.44;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = 1.0 - smoothstep(0.08, 0.5, d);
        if (soft * vAlpha < 0.01) discard;
        gl_FragColor = vec4(uColor, soft * vAlpha);
      }
    `,
  });
}

/**
 * Soft drifting atmospheric mist/cloud bank shader with sunlit golden upper
 * rim, cool lavender-blue base shadow, and configurable parallax drift.
 */
export function createCloudVeilMaterial(
  opacity = 0.55,
  driftSpeed = 1.0,
  tintMix = 0.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uDriftSpeed: { value: driftSpeed },
      uTintMix: { value: tintMix },
      uColorLit: { value: new THREE.Color('#FFF5E2') },
      uColorShadow: { value: new THREE.Color(KINGDOM_PALETTE.cloudShadow) },
      uColorMist: { value: new THREE.Color('#DCE7F4') },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uDriftSpeed;
      uniform float uTintMix;
      uniform vec3 uColorLit;
      uniform vec3 uColorShadow;
      uniform vec3 uColorMist;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float dist = length(centered * vec2(0.88, 1.08));
        float radial = 1.0 - smoothstep(0.12, 0.98, dist);

        float t = uTime * uDriftSpeed;
        vec2 p = vUv * 4.2 + vec2(t * 0.024, t * 0.008);
        float n = noise(p) * 0.56 + noise(p * 2.2 - vec2(t * 0.018, 0.0)) * 0.30 + noise(p * 4.3) * 0.14;
        float wisp = smoothstep(0.22, 0.80, n);

        vec3 baseCol = mix(uColorShadow, uColorLit, clamp(vUv.y * 0.82 + n * 0.35, 0.0, 1.0));
        vec3 col = mix(baseCol, uColorMist, uTintMix);
        float alpha = radial * wisp * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Lightweight GPU-animated sunlit dust/pollen particle shader with gentle
 * wind-driven drift synchronized with vegetation & cloud motion.
 */
export function createGoldenMotesMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#FFE8B0') },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        // Cohesive gentle breeze drift (+X, slight -Z) with sinusoidal flutter
        float driftX = mod(uTime * 0.48 + aPhase * 7.0, 24.0) - 12.0;
        pos.x += driftX + cos(uTime * 0.55 + aPhase * 1.3) * 0.65;
        pos.y += sin(uTime * 0.52 + aPhase) * 0.85;
        pos.z += sin(uTime * 0.34 + aPhase * 0.7) * 0.9;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((aScale * 175.0) / max(1.0, -mvPosition.z), 1.5, 13.0);
        float wrapFade = sin((driftX + 12.0) / 24.0 * 3.14159);
        vAlpha = (0.24 + 0.30 * sin(uTime * 0.9 + aPhase * 2.0)) * wrapFade;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = 1.0 - smoothstep(0.05, 0.5, d);
        if (soft * vAlpha < 0.01) discard;
        gl_FragColor = vec4(uColor, soft * vAlpha);
      }
    `,
  });
}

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
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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
          vec2 skyUv = dir.xz / (dir.y + 0.22);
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
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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
 * cool cerulean shadows, sunlit crest highlights, and soft mist fade.
 */
export function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color('#9CE4F5') },
      uDeepColor: { value: new THREE.Color('#2E6FA8') },
      uFoamColor: { value: new THREE.Color('#FFFFFF') },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float ripple = sin(uv.y * 18.0 + uTime * 3.8 + uv.x * 7.0) * 0.16;
        pos.z += ripple * (1.0 - uv.y * 0.45);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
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
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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
        vec2 uv1 = vec2(vUv.x * 8.0, vUv.y * 2.1 + uTime * 1.35);
        vec2 uv2 = vec2(vUv.x * 16.0, vUv.y * 3.8 + uTime * 2.05);
        float streaks = noise(uv1) * 0.58 + noise(uv2) * 0.42;

        float crestFoam = smoothstep(0.74, 1.0, vUv.y);
        float bottomMist = 1.0 - smoothstep(0.0, 0.30, vUv.y);
        float foam = smoothstep(0.52, 0.84, streaks) * 0.78 + crestFoam * 0.75 + bottomMist * 0.65;

        vec3 waterCol = mix(uDeepColor, uShallowColor, 0.3 + streaks * 0.65);
        vec3 col = mix(waterCol, uFoamColor, clamp(foam, 0.0, 1.0));

        float sideFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float bottomFade = smoothstep(0.0, 0.24, vUv.y);
        float alpha = sideFade * bottomFade * (0.76 + foam * 0.22);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Soft drifting atmospheric mist/cloud bank shader with sunlit golden upper
 * rim and cool lavender-blue base shadow.
 */
export function createCloudVeilMaterial(opacity = 0.55): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uColorLit: { value: new THREE.Color('#FFF5E2') },
      uColorShadow: { value: new THREE.Color(KINGDOM_PALETTE.cloudShadow) },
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
      uniform vec3 uColorLit;
      uniform vec3 uColorShadow;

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
        float dist = length(centered);
        float radial = 1.0 - smoothstep(0.14, 0.98, dist);

        vec2 p = vUv * 4.2 + vec2(uTime * 0.022, uTime * 0.01);
        float n = noise(p) * 0.62 + noise(p * 2.15 - vec2(uTime * 0.018, 0.0)) * 0.38;
        float wisp = smoothstep(0.24, 0.80, n);

        vec3 col = mix(uColorShadow, uColorLit, clamp(vUv.y * 0.82 + n * 0.35, 0.0, 1.0));
        float alpha = radial * wisp * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Lightweight GPU-animated sunlit dust/pollen particle shader.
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
        pos.y += sin(uTime * 0.45 + aPhase) * 0.9;
        pos.x += cos(uTime * 0.32 + aPhase * 1.3) * 0.7;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((aScale * 180.0) / max(1.0, -mvPosition.z), 1.5, 14.0);
        vAlpha = 0.28 + 0.32 * sin(uTime * 0.9 + aPhase * 2.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = 1.0 - smoothstep(0.05, 0.5, d);
        gl_FragColor = vec4(uColor, soft * vAlpha);
      }
    `,
  });
}

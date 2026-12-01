import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useWorldStore } from '../stores/worldStore';

const SafeSkyVertexShader = `
  uniform vec3 uSunPosition;
  uniform float uRayleigh;
  uniform float uTurbidity;
  uniform float uMieCoefficient;

  varying vec3 vWorldPosition;
  varying vec3 vSunDirection;
  varying float vSunfade;
  varying vec3 vBetaR;
  varying vec3 vBetaM;
  varying float vSunE;

  const vec3 UP = vec3(0.0, 1.0, 0.0);
  const float PI_F32 = 3.1415927;
  const float E_F32 = 2.7182817;

  // Wavelengths & Preetham Rayleigh/Mie constants stored in IEEE-754 float32 range (avoids X4122)
  const vec3 TOTAL_RAYLEIGH = vec3(5.804543e-6, 1.356291e-5, 3.026591e-5);
  const vec3 K_MIE = vec3(0.686, 0.678, 0.666);
  const vec3 MIE_CONST = vec3(1.839992e14, 2.779802e14, 4.079048e14);
  const float CUTOFF_ANGLE = 1.6110732;
  const float STEEPNESS = 1.5;
  const float EE = 1000.0;

  float sunIntensity(float zenithAngleCos) {
    float c = clamp(zenithAngleCos, -1.0, 1.0);
    return EE * max(0.0, 1.0 - pow(E_F32, -((CUTOFF_ANGLE - acos(c)) / STEEPNESS)));
  }

  vec3 totalMie(float T) {
    float c = (0.2 * T) * 10e-18;
    return 0.434 * c * MIE_CONST;
  }

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
    gl_Position.z = gl_Position.w * 0.9995;

    float sunLenSq = dot(uSunPosition, uSunPosition);
    vSunDirection = sunLenSq > 1e-6 ? uSunPosition * inversesqrt(sunLenSq) : vec3(0.0, 1.0, 0.0);

    vSunE = sunIntensity(dot(vSunDirection, UP));
    vSunfade = 1.0 - clamp(1.0 - exp(uSunPosition.y / 450000.0), 0.0, 1.0);

    float rayleighCoeff = max(0.05, uRayleigh - (1.0 - vSunfade));
    vBetaR = TOTAL_RAYLEIGH * rayleighCoeff;
    vBetaM = totalMie(uTurbidity) * uMieCoefficient;
  }
`;

const SafeSkyFragmentShader = `
  uniform float uMieDirectionalG;
  uniform vec3 uUp;

  varying vec3 vWorldPosition;
  varying vec3 vSunDirection;
  varying float vSunfade;
  varying vec3 vBetaR;
  varying vec3 vBetaM;
  varying float vSunE;

  const float PI_F32 = 3.1415927;
  const float RAYLEIGH_ZENITH = 8.4e3;
  const float MIE_ZENITH = 1.25e3;
  const float SUN_ANGULAR_COS = 0.9999567;
  const float THREE_OVER_SIXTEEN_PI = 0.0596831;
  const float ONE_OVER_FOUR_PI = 0.0795775;

  float rayleighPhase(float cosTheta) {
    return THREE_OVER_SIXTEEN_PI * (1.0 + cosTheta * cosTheta);
  }

  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    float base = max(1.0 - 2.0 * g * cosTheta + g2, 1e-4);
    float inv = 1.0 / (base * sqrt(base));
    return ONE_OVER_FOUR_PI * ((1.0 - g2) * inv);
  }

  void main() {
    vec3 dirRaw = vWorldPosition - cameraPosition;
    float dirLenSq = dot(dirRaw, dirRaw);
    vec3 direction = dirLenSq > 1e-6 ? dirRaw * inversesqrt(dirLenSq) : vec3(0.0, 1.0, 0.0);

    float upLenSq = dot(uUp, uUp);
    vec3 upNorm = upLenSq > 1e-6 ? uUp * inversesqrt(upLenSq) : vec3(0.0, 1.0, 0.0);

    float zenithAngle = acos(max(0.0, dot(upNorm, direction)));
    float zenithDeg = (zenithAngle * 180.0) / PI_F32;
    float denomBase = max(93.885 - zenithDeg, 0.25);
    float inverseCos = 1.0 / max(cos(zenithAngle) + 0.15 * pow(denomBase, -1.253), 1e-4);

    float sR = RAYLEIGH_ZENITH * inverseCos;
    float sM = MIE_ZENITH * inverseCos;

    vec3 Fex = exp(-(vBetaR * sR + vBetaM * sM));

    float cosTheta = dot(direction, vSunDirection);
    float rPhase = rayleighPhase(cosTheta * 0.5 + 0.5);
    vec3 betaRTheta = vBetaR * rPhase;
    float mPhase = hgPhase(cosTheta, uMieDirectionalG);
    vec3 betaMTheta = vBetaM * mPhase;

    vec3 betaSum = max(vBetaR + vBetaM, vec3(1e-6));
    vec3 linBase = max(vSunE * ((betaRTheta + betaMTheta) / betaSum) * (1.0 - Fex), vec3(1e-5));
    vec3 Lin = pow(linBase, vec3(1.5));

    vec3 horizonBase = max(vSunE * ((betaRTheta + betaMTheta) / betaSum) * Fex, vec3(1e-5));
    float nightBlend = clamp(pow(max(1.0 - dot(upNorm, vSunDirection), 1e-4), 5.0), 0.0, 1.0);
    Lin *= mix(vec3(1.0), pow(horizonBase, vec3(0.5)), nightBlend);

    vec3 L0 = vec3(0.1) * Fex;
    float sundisk = smoothstep(SUN_ANGULAR_COS, SUN_ANGULAR_COS + 0.00002, cosTheta);
    L0 += (vSunE * 19000.0 * Fex) * sundisk;

    vec3 texColor = (Lin + L0) * 0.04 + vec3(0.0, 0.0003, 0.00075);
    vec3 retColor = pow(max(texColor, vec3(1e-5)), vec3(1.0 / (1.2 + (1.2 * vSunfade))));

    gl_FragColor = vec4(retColor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Natural American City Sky & Continuous Atmospheric Horizon
 * Uses precision-safe Preetham scattering shader without out-of-range float literals
 * or unguarded pow/division denominators (eliminates D3D X4122 / X4008 warnings).
 */
export const WorldSky: React.FC = () => {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const sunPosition: [number, number, number] = useMemo(
    () =>
      timeOfDay === 'day'
        ? [-40, 85, 60]
        : timeOfDay === 'sunset'
        ? [-100, 18, 40]
        : [-30, -60, -30],
    [timeOfDay]
  );

  const turbidity = timeOfDay === 'sunset' ? 8.0 : 2.6;
  const rayleigh = timeOfDay === 'sunset' ? 3.0 : 1.2;

  const uniforms = useMemo(
    () => ({
      uSunPosition: { value: new THREE.Vector3(-40, 85, 60) },
      uTurbidity: { value: 2.6 },
      uRayleigh: { value: 1.2 },
      uMieCoefficient: { value: 0.0025 },
      uMieDirectionalG: { value: 0.88 },
      uUp: { value: new THREE.Vector3(0, 1, 0) },
    }),
    []
  );

  useEffect(() => {
    const mat = materialRef.current;
    if (!mat) return;
    mat.uniforms.uSunPosition.value.set(sunPosition[0], sunPosition[1], sunPosition[2]);
    mat.uniforms.uTurbidity.value = turbidity;
    mat.uniforms.uRayleigh.value = rayleigh;
  }, [sunPosition, turbidity, rayleigh]);

  const fogColor =
    timeOfDay === 'day'
      ? '#a8c5dd'
      : timeOfDay === 'sunset'
      ? '#c27848'
      : '#0a0f1d';

  const fogNear = timeOfDay === 'day' ? 650 : timeOfDay === 'sunset' ? 550 : 400;
  const fogFar = timeOfDay === 'day' ? 4200 : timeOfDay === 'sunset' ? 3600 : 2800;

  return (
    <>
      <color attach="background" args={[fogColor]} />
      <fog attach="fog" args={[fogColor, fogNear, fogFar]} />

      {/* Precision-Safe Physical Rayleigh-Scattering Sky Dome (within camera far=1800) */}
      <mesh scale={[1200, 1200, 1200]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <shaderMaterial
          ref={materialRef}
          vertexShader={SafeSkyVertexShader}
          fragmentShader={SafeSkyFragmentShader}
          uniforms={uniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>
    </>
  );
};

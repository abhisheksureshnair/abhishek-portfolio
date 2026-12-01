'use client';

import * as THREE from 'three';

/**
 * Photorealistic Atmospheric Scattering Shader (Rayleigh & Mie Approximation)
 * Generates the iconic glowing sapphire atmospheric halo seen from orbit.
 */

export const AtmosphereVertexShader = `
varying vec3 vNormal;
varying vec3 vPosition;

void main() {
  vec3 rawNormal = normalMatrix * normal;
  float nLenSq = dot(rawNormal, rawNormal);
  vNormal = nLenSq > 1e-6 ? rawNormal * inversesqrt(nLenSq) : vec3(0.0, 0.0, 1.0);
  vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const AtmosphereFragmentShader = `
varying vec3 vNormal;
varying vec3 vPosition;

uniform vec3 uColor;
uniform vec3 uSunPosition;
uniform float uAtmospherePower;
uniform float uAtmosphereIntensity;

void main() {
  vec3 negPos = -vPosition;
  float pLenSq = dot(negPos, negPos);
  vec3 viewDir = pLenSq > 1e-6 ? negPos * inversesqrt(pLenSq) : vec3(0.0, 0.0, 1.0);

  float vnLenSq = dot(vNormal, vNormal);
  vec3 normal = vnLenSq > 1e-6 ? vNormal * inversesqrt(vnLenSq) : vec3(0.0, 0.0, 1.0);
  
  // Fresnel limb calculation: clamped strictly positive to avoid HLSL pow(0) X4008
  float rim = max(1.0 - max(0.0, dot(viewDir, normal)), 1e-4);
  float intensity = pow(rim, max(uAtmospherePower, 0.001)) * uAtmosphereIntensity;

  // Sun directional factor for daylight vs sunset rim
  float sunLenSq = dot(uSunPosition, uSunPosition);
  vec3 sunDir = sunLenSq > 1e-6 ? uSunPosition * inversesqrt(sunLenSq) : vec3(0.0, 1.0, 0.0);
  float sunFacing = dot(normal, sunDir) * 0.5 + 0.5;

  // Day sapphire cyan vs sunset twilight amber
  vec3 dayColor = uColor; // #38bdf8
  vec3 sunsetColor = vec3(1.0, 0.45, 0.2); // Warm sunset edge glow

  vec3 finalColor = mix(sunsetColor, dayColor, clamp(sunFacing * 1.5, 0.0, 1.0));
  
  gl_FragColor = vec4(finalColor, intensity * clamp(sunFacing + 0.25, 0.0, 1.0));
}
`;

export function createAtmosphereMaterial(color = '#38bdf8'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: AtmosphereVertexShader,
    fragmentShader: AtmosphereFragmentShader,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uSunPosition: { value: new THREE.Vector3(50, 20, 40) },
      uAtmospherePower: { value: 3.2 },
      uAtmosphereIntensity: { value: 1.1 },
    },
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
}


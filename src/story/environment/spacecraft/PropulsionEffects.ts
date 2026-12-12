import * as THREE from 'three';

export interface PropulsionEffectsHandle {
  group: THREE.Group;
  setAftOffset: (aftZ: number) => void;
  update: (elapsedSec: number, engineIntensity: number, useShaders: boolean) => void;
  dispose: () => void;
}

const EXHAUST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const EXHAUST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    float safeIntensity = clamp(uIntensity, 0.0, 1.5);
    float axial = clamp(1.0 - vUv.y, 0.0, 1.0);
    float coreFalloff = pow(axial, 2.2);

    float viewLen = max(length(vViewPos), 1e-5);
    vec3 viewDir = vViewPos / viewLen;
    float edgeFade = pow(clamp(abs(dot(normalize(vNormalView), viewDir)), 0.0, 1.0), 1.4);

    float flicker = 0.94 + 0.06 * sin(uTime * 14.0 + vUv.y * 8.0);
    vec3 coreWhite = vec3(0.88, 0.94, 1.0);
    vec3 ionBlue = vec3(0.392, 0.600, 0.788);

    vec3 col = mix(ionBlue, coreWhite, pow(axial, 3.0));
    float alpha = clamp(coreFalloff * edgeFade * safeIntensity * 0.65 * flicker, 0.0, 0.85);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Physically restrained vacuum propulsion plumes & engine nozzle cores.
 * Positioned at the aft engine cluster of the normalized spacecraft (+Z aft).
 */
export function createPropulsionEffects(enableShaders: boolean): PropulsionEffectsHandle {
  const group = new THREE.Group();

  // Twin nacelle aft thruster cluster offsets matching BTH-01 nacelles (+Z aft)
  const nozzleOffsets: [number, number, number][] = [
    [-0.51, 0.04, 0.0],
    [0.51, 0.04, 0.0],
  ];

  const coreGeo = new THREE.SphereGeometry(0.026, 12, 10);
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#9ED0FF'),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coneGeo = new THREE.ConeGeometry(0.085, 0.62, 16, 1, true);
  // Orient cone tip toward nozzle and open plume aft (+Z)
  coneGeo.translate(0, -0.31, 0);
  coneGeo.rotateX(-Math.PI / 2);

  const coneMat = enableShaders
    ? new THREE.ShaderMaterial({
        vertexShader: EXHAUST_VERTEX_SHADER,
        fragmentShader: EXHAUST_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0.45 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    : null;

  const cones: THREE.Mesh[] = [];

  nozzleOffsets.forEach(([x, y, z]) => {
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(x, y, z);
    group.add(core);

    if (coneMat) {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(x, y, z + 0.02);
      cones.push(cone);
      group.add(cone);
    }
  });

  group.position.z = 1.48;

  const setAftOffset = (aftZ: number) => {
    group.position.z = aftZ - 0.06;
  };

  const update = (elapsedSec: number, engineIntensity: number, useShaders: boolean) => {
    const clamped = Math.min(Math.max(engineIntensity, 0.05), 1.4);
    coreMat.opacity = 0.18 + clamped * 0.34;

    if (coneMat) {
      coneMat.uniforms.uTime.value = elapsedSec;
      coneMat.uniforms.uIntensity.value = useShaders ? clamped : 0;
    }

    const scaleZ = 0.65 + clamped * 0.55;
    cones.forEach((cone) => {
      cone.visible = useShaders;
      cone.scale.set(1, 1, scaleZ);
    });
  };

  const dispose = () => {
    coreGeo.dispose();
    coreMat.dispose();
    coneGeo.dispose();
    coneMat?.dispose();
  };

  return { group, setAftOffset, update, dispose };
}

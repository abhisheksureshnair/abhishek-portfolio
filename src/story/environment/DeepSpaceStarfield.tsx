import * as THREE from 'three';

export interface StarfieldLayerCounts {
  distantStars: number;
  mediumStars: number;
  foregroundParticles: number;
}

export interface DeepSpaceStarfieldHandle {
  group: THREE.Group;
  update: (elapsedSec: number, scrollProgress: number, cameraZ: number) => void;
  dispose: () => void;
}

const STAR_PALETTE = [
  new THREE.Color('#E7ECF4'),
  new THREE.Color('#E7ECF4'),
  new THREE.Color('#CBD5E1'),
  new THREE.Color('#6499C9'),
  new THREE.Color('#C69C63'),
];

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    float twinkle = 0.84 + 0.16 * sin(uTime * 0.9 + aPhase);
    vAlpha = aAlpha * twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPosition.z, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (18.0 / dist), 1.0, 5.5);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float d = length(centered) * 2.0;
    float falloff = clamp(1.0 - d, 0.0, 1.0);
    float softCore = falloff * falloff;
    if (softCore < 0.01) discard;
    gl_FragColor = vec4(vColor, vAlpha * softCore);
  }
`;

function createStarLayer(
  count: number,
  zMin: number,
  zMax: number,
  spreadXY: number,
  sizeRange: [number, number],
  alphaRange: [number, number]
): { points: THREE.Points; material: THREE.ShaderMaterial } {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const inGalacticBand = i % 3 === 0;
    const x = (Math.random() - 0.5) * spreadXY;
    // Concentrate a third of distant/medium stars along a subtle tilted Milky Way band
    const y = inGalacticBand
      ? x * 0.28 + (Math.random() - 0.5) * spreadXY * 0.22
      : (Math.random() - 0.5) * spreadXY * 0.75;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = zMin + Math.random() * (zMax - zMin);

    const col = STAR_PALETTE[i % STAR_PALETTE.length];
    colors[i3] = col.r;
    colors[i3 + 1] = col.g;
    colors[i3 + 2] = col.b;

    sizes[i] = sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]);
    alphas[i] = alphaRange[0] + Math.random() * (alphaRange[1] - alphaRange[0]);
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  return { points, material };
}

export function createDeepSpaceStarfield(
  counts: StarfieldLayerCounts,
  pixelRatio: number
): DeepSpaceStarfieldHandle {
  const group = new THREE.Group();

  const distant = createStarLayer(
    Math.max(counts.distantStars, 1),
    -42,
    -24,
    58,
    [1.1, 2.1],
    [0.38, 0.82]
  );
  const medium = createStarLayer(
    Math.max(counts.mediumStars, 1),
    -22,
    -10,
    36,
    [1.5, 2.9],
    [0.48, 0.92]
  );
  const foreground = createStarLayer(
    Math.max(counts.foregroundParticles, 1),
    -9,
    -2.5,
    18,
    [0.45, 0.95],
    [0.1, 0.24]
  );

  [distant, medium, foreground].forEach((layer) => {
    layer.material.uniforms.uPixelRatio.value = pixelRatio;
    group.add(layer.points);
  });

  const update = (elapsedSec: number, scrollProgress: number, cameraZ: number) => {
    group.position.z = cameraZ;

    distant.material.uniforms.uTime.value = elapsedSec * 0.5;
    medium.material.uniforms.uTime.value = elapsedSec * 0.8;
    foreground.material.uniforms.uTime.value = elapsedSec * 1.1;

    // Depth-based parallax relative to scroll
    distant.points.position.y = scrollProgress * 0.6;
    medium.points.position.y = scrollProgress * 1.8;
    foreground.points.position.y = scrollProgress * 3.8;

    // Subtle slow celestial drift
    distant.points.rotation.z = elapsedSec * 0.0025;
    medium.points.rotation.z = elapsedSec * 0.004;
  };

  const dispose = () => {
    [distant, medium, foreground].forEach((layer) => {
      layer.points.geometry.dispose();
      layer.material.dispose();
    });
  };

  return { group, update, dispose };
}

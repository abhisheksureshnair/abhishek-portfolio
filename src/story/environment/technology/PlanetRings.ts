import * as THREE from 'three';

const RING_VERT = /* glsl */ `
  varying vec2 vLocalPos;
  void main() {
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform float uInner;
  uniform float uOuter;
  uniform float uOpacity;
  varying vec2 vLocalPos;

  void main() {
    float r = length(vLocalPos);
    float span = max(uOuter - uInner, 1e-5);
    float t = clamp((r - uInner) / span, 0.0, 1.0);

    float bands = 0.55 + 0.45 * sin(t * 28.0) * cos(t * 11.0);
    float edgeFade = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.84, 1.0, t));
    // Cassini-like subtle gap
    float gap = 1.0 - 0.65 * exp(-pow((t - 0.62) * 18.0, 2.0));

    vec3 col = mix(vec3(0.55, 0.68, 0.82), vec3(0.84, 0.88, 0.94), bands);
    float alpha = clamp(edgeFade * bands * gap * 0.55 * uOpacity, 0.0, 0.72);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function createPlanetRings(
  planetRadius: number,
  lowQuality: boolean
): { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; material: THREE.ShaderMaterial } {
  const inner = planetRadius * 1.32;
  const outer = planetRadius * 2.15;
  const geometry = new THREE.RingGeometry(inner, outer, lowQuality ? 40 : 64);
  const material = new THREE.ShaderMaterial({
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    uniforms: {
      uInner: { value: inner },
      uOuter: { value: outer },
      uOpacity: { value: 1 },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = Math.PI * 0.38;
  mesh.rotation.y = 0.22;

  return { mesh, geometry, material };
}

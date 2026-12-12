import * as THREE from 'three';

export interface CentralStarHandle {
  group: THREE.Group;
  update: (elapsedSec: number, visibility: number) => void;
  dispose: () => void;
}

const STAR_VERT = /* glsl */ `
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

const STAR_SURFACE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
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
    float pLen = max(length(vLocalPos), 1e-5);
    vec3 dir = vLocalPos / pLen;
    float gran = noise3(dir * 5.0 + vec3(uTime * 0.06, 0.0, 0.0)) * 0.65
               + noise3(dir * 11.0 - vec3(0.0, uTime * 0.08, 0.0)) * 0.35;

    float centerDot = clamp(dot(normalize(vNormalWorld), normalize(vViewDir)), 0.0, 1.0);
    float limbDarkening = mix(0.65, 1.15, pow(centerDot, 0.55));

    vec3 coreWhite = vec3(0.96, 0.90, 0.78);
    vec3 solarGold = vec3(0.76, 0.58, 0.35);
    vec3 col = mix(solarGold, coreWhite, clamp(gran * 0.65 + 0.2, 0.0, 1.0)) * limbDarkening;

    gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
  }
`;

const STAR_CORONA_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    float viewDot = clamp(abs(dot(normalize(vNormalWorld), normalize(vViewDir))), 0.0, 1.0);
    float corona = pow(clamp(1.0 - viewDot, 0.0, 1.0), 4.0);
    vec3 col = mix(vec3(0.776, 0.612, 0.388), vec3(0.96, 0.88, 0.74), corona * 0.45);
    float alpha = clamp(corona * 0.42 * uOpacity, 0.0, 0.55);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createCentralStar(lowQuality: boolean): CentralStarHandle {
  const group = new THREE.Group();
  const segs = lowQuality ? 20 : 36;

  const starGeo = new THREE.SphereGeometry(0.95, segs, Math.floor(segs * 0.75));
  const starMat = new THREE.ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_SURFACE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    transparent: true,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);

  const coronaGeo = new THREE.SphereGeometry(1.32, segs, Math.floor(segs * 0.75));
  const coronaMat = new THREE.ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_CORONA_FRAG,
    uniforms: {
      uOpacity: { value: 1 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);

  group.add(starMesh, coronaMesh);

  const update = (elapsedSec: number, visibility: number) => {
    const v = Math.min(Math.max(visibility, 0), 1);
    starMat.uniforms.uTime.value = elapsedSec;
    starMat.uniforms.uOpacity.value = v;
    coronaMat.uniforms.uOpacity.value = v;
  };

  const dispose = () => {
    starGeo.dispose();
    starMat.dispose();
    coronaGeo.dispose();
    coronaMat.dispose();
  };

  return { group, update, dispose };
}

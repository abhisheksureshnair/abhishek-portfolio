import * as THREE from 'three';

export interface SpacecraftLightingHandle {
  group: THREE.Group;
  envMap: THREE.Texture | null;
  updateSunDirection: (
    dir: [number, number, number],
    targetPos?: THREE.Vector3
  ) => void;
  dispose: () => void;
}

/**
 * Generates a lightweight procedural deep-space environment map for PBR reflections
 * so metallic hull panels reflect solar gold and orbital blue without external HDRI files.
 */
function createSpaceEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep space base
  ctx.fillStyle = '#050810';
  ctx.fillRect(0, 0, 128, 64);

  // Subtle orbital blue lower hemisphere bounce
  const lowerGrad = ctx.createLinearGradient(0, 32, 0, 64);
  lowerGrad.addColorStop(0, 'rgba(20, 34, 56, 0.0)');
  lowerGrad.addColorStop(1, 'rgba(100, 153, 201, 0.42)');
  ctx.fillStyle = lowerGrad;
  ctx.fillRect(0, 32, 128, 32);

  // Solar directional highlight
  const sunGrad = ctx.createRadialGradient(92, 18, 1, 92, 18, 22);
  sunGrad.addColorStop(0, 'rgba(255, 244, 224, 0.95)');
  sunGrad.addColorStop(0.35, 'rgba(198, 156, 99, 0.45)');
  sunGrad.addColorStop(1, 'rgba(5, 8, 16, 0.0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 128, 64);

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const renderTarget = pmrem.fromEquirectangular(equirect);

  equirect.dispose();
  pmrem.dispose();

  return renderTarget.texture;
}

export function createSpacecraftLighting(
  renderer: THREE.WebGLRenderer,
  enableShadows: boolean
): SpacecraftLightingHandle {
  const group = new THREE.Group();

  // Primary directional solar light matching the active destination sun vector
  const solarLight = new THREE.DirectionalLight('#FFF4E2', 3.2);
  solarLight.position.set(12, 16, 18);
  if (enableShadows) {
    solarLight.castShadow = true;
    solarLight.shadow.mapSize.set(1024, 1024);
    solarLight.shadow.camera.near = 1;
    solarLight.shadow.camera.far = 55;
    solarLight.shadow.bias = -0.0004;
  }

  // Subtle reflected orbital blue bounce from the lower hemisphere
  const planetBounce = new THREE.DirectionalLight('#6B9FD8', 1.35);
  planetBounce.position.set(-6, -12, 10);

  // Restrained camera-side fill so station trusses & ceramic hull details stay readable
  const starlightFill = new THREE.DirectionalLight('#CBD5E1', 0.9);
  starlightFill.position.set(-8, 6, 14);

  // Restrained ambient fill so shadow side remains dark & cinematic, yet readable
  const ambientFill = new THREE.HemisphereLight('#B8C7DC', '#0B101B', 0.72);

  group.add(solarLight, solarLight.target);
  group.add(planetBounce, planetBounce.target);
  group.add(starlightFill, starlightFill.target);
  group.add(ambientFill);

  const envMap = createSpaceEnvironmentMap(renderer);

  const updateSunDirection = (
    dir: [number, number, number],
    targetPos?: THREE.Vector3
  ) => {
    const tx = targetPos ? targetPos.x : 0;
    const ty = targetPos ? targetPos.y : 0;
    const tz = targetPos ? targetPos.z : 0;

    solarLight.target.position.set(tx, ty, tz);
    solarLight.position.set(tx + dir[0] * 26, ty + dir[1] * 26, tz + dir[2] * 26);

    planetBounce.target.position.set(tx, ty, tz);
    planetBounce.position.set(tx - 6, ty - 12, tz + 10);

    starlightFill.target.position.set(tx, ty, tz);
    starlightFill.position.set(tx - 8, ty + 6, tz + 14);
  };

  const dispose = () => {
    solarLight.dispose();
    planetBounce.dispose();
    starlightFill.dispose();
    ambientFill.dispose();
    envMap?.dispose();
  };

  return {
    group,
    envMap,
    updateSunDirection,
    dispose,
  };
}

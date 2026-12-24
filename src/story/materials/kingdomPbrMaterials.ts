import * as THREE from 'three';

export interface PolyHavenPbrMaps {
  diffuse: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
}

export interface KingdomPbrSet {
  sandstone: PolyHavenPbrMaps;
  cliff: PolyHavenPbrMaps;
  walkway: PolyHavenPbrMaps;
  grass: PolyHavenPbrMaps;
  dispose: () => void;
}

function loadPbrSet(loader: THREE.TextureLoader, folder: string): PolyHavenPbrMaps {
  const configure = (tex: THREE.Texture, isColor: boolean): THREE.Texture => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.flipY = false;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  return {
    diffuse: configure(loader.load(`/story/textures/${folder}/diffuse.jpg`), true),
    normal: configure(loader.load(`/story/textures/${folder}/nor_gl.jpg`), false),
    roughness: configure(loader.load(`/story/textures/${folder}/rough.jpg`), false),
  };
}

/**
 * Loads shared CC0 Poly Haven 1k PBR texture sets once per Canvas lifecycle.
 */
export function createKingdomPbrSet(): KingdomPbrSet {
  const loader = new THREE.TextureLoader();
  const sandstone = loadPbrSet(loader, 'sandstone');
  const cliff = loadPbrSet(loader, 'cliff');
  const walkway = loadPbrSet(loader, 'walkway');
  const grass = loadPbrSet(loader, 'grass');

  return {
    sandstone,
    cliff,
    walkway,
    grass,
    dispose: () => {
      for (const set of [sandstone, cliff, walkway, grass]) {
        set.diffuse.dispose();
        set.normal.dispose();
        set.roughness.dispose();
      }
    },
  };
}

/**
 * Some optimized Story GLBs intentionally export POSITION/NORMAL only. A
 * tangent-space normal map without TEXCOORD_0 is not useful. Generate a
 * metre-scaled box projection on the imported geometry once (no new faces,
 * no per-frame work). Use the transformed positions: meshopt-quantized
 * accessors are normalized and the GLB node carries the actual scale.
 *
 * For the next Blender export, bake authored UV islands for curved stone and
 * preserve TEXCOORD_0; this fallback is best suited to architectural faces.
 */
function ensureMetricUv(mesh: THREE.Mesh): boolean {
  const geometry = mesh.geometry;
  if (geometry.getAttribute('uv')) return true;
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  if (!positions || !normals || positions.count !== normals.count) return false;

  const uv = new Float32Array(positions.count * 2);
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const metresPerTile = 2.8;

  for (let i = 0; i < positions.count; i++) {
    point.set(positions.getX(i), positions.getY(i), positions.getZ(i)).applyMatrix4(mesh.matrixWorld);
    normal.set(normals.getX(i), normals.getY(i), normals.getZ(i)).applyNormalMatrix(normalMatrix);
    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);

    // Orient each face consistently instead of stretching one planar
    // projection around all sides of the gateway.
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = point.x;
      v = normal.y >= 0 ? -point.z : point.z;
    } else if (ax >= az) {
      u = normal.x >= 0 ? -point.z : point.z;
      v = point.y;
    } else {
      u = normal.z >= 0 ? point.x : -point.x;
      v = point.y;
    }
    uv[i * 2] = u / metresPerTile;
    uv[i * 2 + 1] = v / metresPerTile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return true;
}

/**
 * Keep the hand-authored warm limestone palette instead of multiplying it
 * by a full-strength dark photographic scan. This gives readable stone
 * courses and mineral variation, while leaving the cinematic color grade
 * clean. The existing tangent-space normal map adds surface relief.
 */
function calibrateStone(
  material: THREE.MeshStandardMaterial,
  maps: PolyHavenPbrMaps,
  amplitude: number,
  relief: number,
  hasUv: boolean,
): void {
  if (!hasUv) return;
  material.map = maps.diffuse;
  material.normalMap = maps.normal;
  material.normalScale.set(relief, relief);
  material.roughness = 0.88;
  material.metalness = 0;
  material.envMapIntensity = 0.65;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 kingdomSurface = texture2D(map, vMapUv);
        diffuseColor.rgb *= mix(vec3(1.0), kingdomSurface.rgb, ${amplitude.toFixed(3)});
        diffuseColor.a *= kingdomSurface.a;
      #endif`,
    );
  };
  material.customProgramCacheKey = () => `kingdom-stone-${amplitude.toFixed(3)}`;
}

/**
 * Enhances Blender-exported materials on a GLB scene with real Poly Haven PBR
 * subtle diffuse/normal detail, physical roughness, and golden-hour calibration.
 */
export function applyKingdomPbrToScene(root: THREE.Object3D, pbr: KingdomPbrSet): void {
  root.updateWorldMatrix(true, true);
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];

    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      const name = mat.name || '';

      // Only supply image maps when sampling coordinates are available.
      const texturedStone = /Limestone|Sandstone|Walkway|Cliff|Grass/.test(name);
      const hasUv = texturedStone && ensureMetricUv(child);
      if (name.includes('LimestoneWarm')) {
        mat.color.set('#E2D0B4');
        calibrateStone(mat, pbr.sandstone, 0.30, 0.33, hasUv);
      } else if (name.includes('Limestone')) {
        mat.color.set('#EFE4D0');
        calibrateStone(mat, pbr.sandstone, 0.25, 0.28, hasUv);
      } else if (name.includes('Sandstone')) {
        mat.color.set('#D2B48C');
        calibrateStone(mat, pbr.sandstone, 0.35, 0.38, hasUv);
      } else if (name.includes('Walkway')) {
        mat.color.set('#DCD0BC');
        calibrateStone(mat, pbr.walkway, 0.28, 0.34, hasUv);
      } else if (name.includes('CliffDark')) {
        mat.color.set('#7A7066');
        calibrateStone(mat, pbr.cliff, 0.24, 0.32, hasUv);
      } else if (name.includes('Cliff')) {
        mat.color.set('#9A8E80');
        calibrateStone(mat, pbr.cliff, 0.20, 0.29, hasUv);
      } else if (name.includes('Grass')) {
        mat.color.set('#7E9960');
        calibrateStone(mat, pbr.grass, 0.26, 0.22, hasUv);
        mat.roughness = 0.88;
        mat.envMapIntensity = 0.75;
      } else if (name.includes('Moss')) {
        mat.color.set('#5C7A4A');
        calibrateStone(mat, pbr.grass, 0.24, 0.22, hasUv);
        mat.roughness = 0.88;
        mat.envMapIntensity = 0.78;
      } else if (name.includes('Verdigris')) {
        mat.color.set('#529485');
        mat.roughness = 0.44;
        mat.metalness = 0.35;
        mat.envMapIntensity = 1.15;
      } else if (name.includes('Gold')) {
        mat.color.set('#E8BD60');
        mat.roughness = 0.24;
        mat.metalness = 0.88;
        mat.envMapIntensity = 1.35;
      } else if (name.includes('Lantern')) {
        mat.color.set('#FFF3D1');
        mat.emissive.set('#FFB649');
        mat.emissiveIntensity = 2.8;
      }
      mat.needsUpdate = true;
    }
  });
}

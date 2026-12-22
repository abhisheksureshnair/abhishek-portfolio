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
 * Enhances Blender-exported materials on a GLB scene with real Poly Haven PBR
 * diffuse, normal, and roughness maps + golden-hour material calibration.
 */
export function applyKingdomPbrToScene(root: THREE.Object3D, pbr: KingdomPbrSet): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];

    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      const name = mat.name || '';

      // Cohesive stylized-fantasy calibration: subtle normal micro-grain (no harsh noisy diffuse!)
      if (name.includes('LimestoneWarm')) {
        mat.normalMap = pbr.sandstone.normal;
        mat.normalScale.set(0.18, 0.18);
        mat.color.set('#E2D0B4');
        mat.roughness = 0.80;
        mat.envMapIntensity = 0.85;
      } else if (name.includes('Limestone')) {
        mat.normalMap = pbr.sandstone.normal;
        mat.normalScale.set(0.15, 0.15);
        mat.color.set('#EFE4D0');
        mat.roughness = 0.76;
        mat.envMapIntensity = 0.90;
      } else if (name.includes('Sandstone')) {
        mat.normalMap = pbr.sandstone.normal;
        mat.normalScale.set(0.20, 0.20);
        mat.color.set('#D2B48C');
        mat.roughness = 0.82;
        mat.envMapIntensity = 0.82;
      } else if (name.includes('Walkway')) {
        mat.normalMap = pbr.walkway.normal;
        mat.normalScale.set(0.22, 0.22);
        mat.color.set('#DCD0BC');
        mat.roughness = 0.82;
        mat.envMapIntensity = 0.82;
      } else if (name.includes('CliffDark')) {
        mat.normalMap = pbr.cliff.normal;
        mat.normalScale.set(0.26, 0.26);
        mat.color.set('#7A7066');
        mat.roughness = 0.92;
        mat.envMapIntensity = 0.68;
      } else if (name.includes('Cliff')) {
        mat.normalMap = pbr.cliff.normal;
        mat.normalScale.set(0.24, 0.24);
        mat.color.set('#9A8E80');
        mat.roughness = 0.90;
        mat.envMapIntensity = 0.72;
      } else if (name.includes('Grass')) {
        mat.normalMap = pbr.grass.normal;
        mat.normalScale.set(0.16, 0.16);
        mat.color.set('#7E9960');
        mat.roughness = 0.88;
        mat.envMapIntensity = 0.75;
      } else if (name.includes('Moss')) {
        mat.color.set('#5C7A4A');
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

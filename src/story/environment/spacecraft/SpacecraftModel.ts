import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
import { SpacecraftMaterialSet } from '@/story/environment/spacecraft/SpacecraftMaterials';

export const SPACECRAFT_MODEL_PATH = '/story/models/bth-01-horizon-explorer.glb';

export interface LoadedSpacecraftModel {
  root: THREE.Group;
  triangleCount: number;
  aftZ: number;
  dispose: () => void;
}

/**
 * Loads the original BTH-01 Horizon Explorer GLB (Meshopt-compressed with embedded
 * 1K WebP PBR albedo, normal, metallicRoughness, AO, and emissive textures),
 * normalizes its length to 3.4 world units (nose at -Z, aft at +Z, +Y up),
 * and reports the aft engine Z coordinate for propulsion alignment.
 */
export async function loadSpacecraftModel(
  materials: SpacecraftMaterialSet,
  enableShadows: boolean
): Promise<LoadedSpacecraftModel | null> {
  try {
    await MeshoptDecoder.ready;

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const gltf = await loader.loadAsync(SPACECRAFT_MODEL_PATH);
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
    const targetLength = 3.4;
    const scale = targetLength / maxDim;

    model.position.sub(center);

    const wrapper = new THREE.Group();
    wrapper.scale.setScalar(scale);
    wrapper.add(model);
    wrapper.updateMatrixWorld(true);

    const normalizedBox = new THREE.Box3().setFromObject(wrapper);
    const aftZ = normalizedBox.max.z;

    let triangleCount = 0;
    const geometries: THREE.BufferGeometry[] = [];
    const modelMaterials: THREE.Material[] = [];

    wrapper.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = enableShadows;
        obj.receiveShadow = enableShadows;

        const name = (obj.name || '').toLowerCase();
        if (name.includes('canopy')) {
          obj.material = materials.cockpitGlass;
        } else if (obj.material) {
          const mat = obj.material as THREE.MeshStandardMaterial;
          if ('envMapIntensity' in mat) {
            mat.envMapIntensity = 0.95;
          }
          modelMaterials.push(mat);
        }

        if (obj.geometry) {
          geometries.push(obj.geometry);
          const index = obj.geometry.index;
          const pos = obj.geometry.attributes.position;
          if (index) {
            triangleCount += Math.floor(index.count / 3);
          } else if (pos) {
            triangleCount += Math.floor(pos.count / 3);
          }
        }
      }
    });

    const root = new THREE.Group();
    root.add(wrapper);

    const dispose = () => {
      geometries.forEach((g) => g.dispose());
      modelMaterials.forEach((m) => m.dispose());
    };

    return { root, triangleCount, aftZ, dispose };
  } catch (err) {
    console.warn('[StoryView] Optional spacecraft GLB could not be loaded:', err);
    return null;
  }
}

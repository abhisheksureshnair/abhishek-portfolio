'use client';

import { useEffect, useState } from 'react';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';

const gltfCache = new Map<string, Promise<GLTF>>();
let loaderPromise: Promise<GLTFLoader> | null = null;

async function getMeshoptLoader(): Promise<GLTFLoader> {
  if (!loaderPromise) {
    loaderPromise = MeshoptDecoder.ready.then(() => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return loader;
    });
  }
  return loaderPromise;
}

export async function loadStoryGlb(url: string): Promise<GLTF> {
  const cached = gltfCache.get(url);
  if (cached) return cached;

  const promise = getMeshoptLoader().then(
    (loader) =>
      new Promise<GLTF>((resolve, reject) => {
        loader.load(url, resolve, undefined, reject);
      })
  );
  gltfCache.set(url, promise);
  return promise;
}

/**
 * Loads a Meshopt-compressed Story GLB once and returns a cloned Object3D
 * configured with shadows. Safe for unmounting and React 19 strict mode.
 */
export function useStoryGlb(url: string, castShadow = true, receiveShadow = true): THREE.Group | null {
  const [scene, setScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let active = true;
    loadStoryGlb(url)
      .then((gltf) => {
        if (!active) return;
        const clone = gltf.scene.clone(true);
        clone.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = castShadow;
            child.receiveShadow = receiveShadow;
          }
        });
        setScene(clone);
      })
      .catch((err: unknown) => {
        console.warn(`Floating Kingdom GLB failed to load (${url}):`, err);
      });

    return () => {
      active = false;
    };
  }, [url, castShadow, receiveShadow]);

  return scene;
}

export interface TreePartGeometries {
  trunkGeom: THREE.BufferGeometry;
  trunkMat: THREE.Material;
  canopyGeom: THREE.BufferGeometry;
  canopyMat: THREE.Material;
}

/**
 * Extracts trunk & canopy BufferGeometry + Material pairs from a Blender tree GLB
 * so they can be rendered with GPU InstancedMesh in a single draw call per part.
 */
export function useStoryTreeParts(url: string, trunkMatch: string, canopyMatch: string): TreePartGeometries | null {
  const [parts, setParts] = useState<TreePartGeometries | null>(null);

  useEffect(() => {
    let active = true;
    loadStoryGlb(url)
      .then((gltf) => {
        if (!active) return;
        let trunkMesh: THREE.Mesh | null = null;
        let canopyMesh: THREE.Mesh | null = null;

        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            if (child.name.includes(trunkMatch)) trunkMesh = child;
            if (child.name.includes(canopyMatch)) canopyMesh = child;
          }
        });

        // Fallback to positional match if gltf-transform renamed/merged nodes
        if (!trunkMesh || !canopyMesh) {
          const meshes: THREE.Mesh[] = [];
          gltf.scene.traverse((child) => {
            if (child instanceof THREE.Mesh) meshes.push(child);
          });
          if (meshes.length >= 2) {
            trunkMesh = trunkMesh ?? meshes[1];
            canopyMesh = canopyMesh ?? meshes[0];
          }
        }

        if (trunkMesh && canopyMesh) {
          const tm = trunkMesh as THREE.Mesh;
          const cm = canopyMesh as THREE.Mesh;
          setParts({
            trunkGeom: tm.geometry,
            trunkMat: Array.isArray(tm.material) ? tm.material[0] : tm.material,
            canopyGeom: cm.geometry,
            canopyMat: Array.isArray(cm.material) ? cm.material[0] : cm.material,
          });
        }
      })
      .catch((err: unknown) => {
        console.warn(`Floating Kingdom tree GLB failed to load (${url}):`, err);
      });

    return () => {
      active = false;
    };
  }, [url, trunkMatch, canopyMatch]);

  return parts;
}

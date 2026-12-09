import { MeshoptDecoder } from 'meshoptimizer';

let meshoptReady = false;
let meshoptInitMs = 0;

/**
 * Ensures meshoptimizer's WASM/JS MeshoptDecoder is ready and attaches it to
 * Three.js / three-stdlib GLTFLoader instances before compressed GLBs are decoded.
 */
export async function ensureMeshoptDecoder(): Promise<boolean> {
  if (meshoptReady) return true;
  const t0 = performance.now();
  await MeshoptDecoder.ready;
  meshoptReady = true;
  meshoptInitMs = parseFloat((performance.now() - t0).toFixed(2));
  return true;
}

export function attachMeshoptToLoader(loader: {
  setMeshoptDecoder?: (decoder: typeof MeshoptDecoder) => unknown;
}): void {
  if (typeof loader.setMeshoptDecoder === 'function') {
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
}

export function getMeshoptStatus(): { ready: boolean; initMs: number } {
  return { ready: meshoptReady, initMs: meshoptInitMs };
}

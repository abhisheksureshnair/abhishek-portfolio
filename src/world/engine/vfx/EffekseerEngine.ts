import * as THREE from 'three';
import { EFFEKSEER_RUNTIME_INFO } from './VFXAssetRegistry';

interface EffekseerGlobalContext {
  init: (webglContext: WebGLRenderingContext | WebGL2RenderingContext) => void;
  setRestorationOfStatesFlag: (flag: boolean) => void;
  update: (deltaFrames: number) => void;
  setProjectionMatrix: (elements: number[] | Float32Array) => void;
  setCameraMatrix: (elements: number[] | Float32Array) => void;
  draw: () => void;
  loadEffect: (path: string, scale?: number, onLoad?: () => void, onError?: () => void) => unknown;
  play: (effect: unknown, x: number, y: number, z: number) => unknown;
  stopAll: () => void;
}

interface EffekseerGlobalNamespace {
  initRuntime: (wasmPath: string, onLoad: () => void, onError?: () => void) => void;
  createContext: () => EffekseerGlobalContext;
  releaseContext: (ctx: EffekseerGlobalContext) => void;
}

/**
 * Adapter for the official EffekseerForWebGL (1.70e, MIT) runtime.
 * Integrates with the shared Three.js WebGL context without creating a second canvas.
 * Falls back cleanly to Three.js GPU particles when Effekseer runtime/effects are absent.
 */
export class EffekseerEngine {
  private context: EffekseerGlobalContext | null = null;
  private initialized = false;
  private disposed = false;
  private initMs = 0;

  public async tryInit(gl: THREE.WebGLRenderer): Promise<boolean> {
    if (this.initialized || this.disposed || typeof window === 'undefined') {
      return this.initialized;
    }

    const t0 = performance.now();
    const w = window as unknown as { effekseer?: EffekseerGlobalNamespace };
    if (!w.effekseer) {
      // Effekseer runtime script is not loaded; use Three.js particle fallback cleanly without 404s
      return false;
    }

    try {
      await new Promise<void>((resolve, reject) => {
        w.effekseer!.initRuntime(EFFEKSEER_RUNTIME_INFO.wasmPath, resolve, reject);
      });
      if (this.disposed) return false;

      const ctx = w.effekseer.createContext();
      ctx.init(gl.getContext());
      ctx.setRestorationOfStatesFlag(false);
      this.context = ctx;
      this.initialized = true;
      this.initMs = parseFloat((performance.now() - t0).toFixed(2));
      return true;
    } catch {
      return false;
    }
  }

  public renderFrame(
    gl: THREE.WebGLRenderer,
    camera: THREE.Camera,
    deltaSec: number
  ): void {
    if (!this.initialized || !this.context || this.disposed) return;

    this.context.update(Math.min(deltaSec, 0.05) * 60.0);
    this.context.setProjectionMatrix(camera.projectionMatrix.elements);
    this.context.setCameraMatrix(camera.matrixWorldInverse.elements);
    this.context.draw();
    // Restore Three.js WebGL state so subsequent R3F passes remain uncorrupted
    gl.resetState();
  }

  public getInitMs(): number {
    return this.initMs;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.initialized = false;

    const w = typeof window !== 'undefined'
      ? (window as unknown as { effekseer?: EffekseerGlobalNamespace })
      : null;
    if (this.context && w?.effekseer) {
      this.context.stopAll();
      w.effekseer.releaseContext(this.context);
      this.context = null;
    }
  }
}

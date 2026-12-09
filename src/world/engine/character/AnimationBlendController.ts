import * as THREE from 'three';
import { CharacterClipSet } from './CharacterAnimationRegistry';

/**
 * Manages Three.js AnimationMixer & smooth crossfading between clips
 * without restarting active clips or leaking mixer caches.
 */
export class AnimationBlendController {
  private readonly mixer: THREE.AnimationMixer;
  private readonly root: THREE.Object3D;
  private readonly actions: Partial<Record<'idle' | 'walk' | 'run', THREE.AnimationAction>> = {};
  private currentKey: 'idle' | 'walk' | 'run' = 'idle';

  constructor(root: THREE.Object3D, clips: CharacterClipSet) {
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);

    if (clips.idle) this.actions.idle = this.mixer.clipAction(clips.idle);
    if (clips.walk) this.actions.walk = this.mixer.clipAction(clips.walk);
    if (clips.run) this.actions.run = this.mixer.clipAction(clips.run);

    if (this.actions.idle) {
      this.actions.idle.play();
      this.currentKey = 'idle';
    }
  }

  public apply(
    targetKey: 'idle' | 'walk' | 'run',
    timeScale: number,
    crossfadeDuration: number
  ): void {
    const nextAct = this.actions[targetKey];
    if (targetKey !== this.currentKey && nextAct) {
      const prevAct = this.actions[this.currentKey];
      nextAct.reset();
      if (prevAct && prevAct !== nextAct) {
        nextAct.crossFadeFrom(prevAct, crossfadeDuration, true);
      }
      nextAct.play();
      this.currentKey = targetKey;
    }

    if (nextAct) {
      nextAct.timeScale = timeScale;
    }
  }

  public update(dt: number): void {
    this.mixer.update(dt);
  }

  public getCurrentKey(): 'idle' | 'walk' | 'run' {
    return this.currentKey;
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
  }
}

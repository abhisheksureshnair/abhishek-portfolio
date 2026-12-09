import * as THREE from 'three';
import { LocomotionState } from './CharacterTypes';

export interface CharacterClipSet {
  idle: THREE.AnimationClip | null;
  walk: THREE.AnimationClip | null;
  run: THREE.AnimationClip | null;
}

export const CHARACTER_ASSET_MANIFEST = {
  playerModelPath: '/models/characters/Soldier.glb',
  playerDiffusePath: '/models/characters/developer_diffuse.jpg',
  targetHeightMeters: 1.75,
  nativeHeightMeters: 1.832,
  scaleFactor: 1.75 / 1.832,
  author: 'Adobe Mixamo (Vanguard) via Three.js examples; custom diffuse by Abhishek S Nair',
  sourceUrl: 'https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Soldier.glb',
  license:
    'UNRESOLVED_COMMERCIAL_REDISTRIBUTION: Three.js example MIT wrapper; base mesh/rig/clips originate from Adobe Mixamo Vanguard (replace with CC0/project-owned GLB before commercial redistribution)',
  replacementSpec:
    'CC0 humanoid GLB (e.g., Quaternius Ultimate Modular / Universal Base Character), 1.75m height, <15k tris, <1 MB Meshopt, Idle/Walk/Run/Sprint clips',
} as const;

export function resolveCharacterClips(animations: THREE.AnimationClip[]): CharacterClipSet {
  return {
    idle: animations.find((a) => a.name.toLowerCase().includes('idle')) ?? null,
    walk: animations.find((a) => a.name.toLowerCase().includes('walk')) ?? null,
    run: animations.find((a) => a.name.toLowerCase().includes('run')) ?? null,
  };
}

export function getClipDisplayName(state: LocomotionState): string {
  switch (state) {
    case 'walk':
      return 'Walk';
    case 'run':
    case 'sprint':
      return 'Run';
    case 'idle':
    case 'airborne':
    case 'landing':
    default:
      return 'Idle';
  }
}

import { VFXCategory } from './VFXTypes';

export interface VFXAssetManifestEntry {
  id: string;
  category: VFXCategory;
  efkefcPath: string;
  fallbackPreset: string;
  license: string;
  source: string;
  requiresExternalEditor: boolean;
}

export const EFFEKSEER_RUNTIME_INFO = {
  runtimeName: 'EffekseerForWebGL',
  targetVersion: '1.70e',
  license: 'MIT',
  repository: 'https://github.com/effekseer/EffekseerForWebGL',
  jsPath: '/effekseer/effekseer.min.js',
  wasmPath: '/effekseer/effekseer.wasm',
} as const;

export const VFX_ASSET_MANIFEST: readonly VFXAssetManifestEntry[] = [
  {
    id: 'vfx-fountain-jet',
    category: 'fountain',
    efkefcPath: '/effekseer/effects/fountain_jet.efkefc',
    fallbackPreset: 'three-points:fountain',
    license: 'MIT (Project-authored fallback particle preset)',
    source: 'src/world/engine/vfx/VFXInstancePool.ts',
    requiresExternalEditor: true,
  },
  {
    id: 'vfx-coastal-spray',
    category: 'coastal',
    efkefcPath: '/effekseer/effects/coastal_spray.efkefc',
    fallbackPreset: 'three-points:coastal',
    license: 'MIT (Project-authored fallback particle preset)',
    source: 'src/world/engine/vfx/VFXInstancePool.ts',
    requiresExternalEditor: true,
  },
  {
    id: 'vfx-sprint-dust',
    category: 'character',
    efkefcPath: '/effekseer/effects/sprint_dust.efkefc',
    fallbackPreset: 'three-points:character',
    license: 'MIT (Project-authored fallback particle preset)',
    source: 'src/world/engine/vfx/VFXInstancePool.ts',
    requiresExternalEditor: true,
  },
  {
    id: 'vfx-ai-neural',
    category: 'building',
    efkefcPath: '/effekseer/effects/ai_neural.efkefc',
    fallbackPreset: 'three-points:building',
    license: 'MIT (Project-authored fallback particle preset)',
    source: 'src/world/engine/vfx/VFXInstancePool.ts',
    requiresExternalEditor: true,
  },
];

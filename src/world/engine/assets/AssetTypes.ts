export type AssetCategory = 'character' | 'building' | 'prop' | 'vehicle' | 'texture' | 'material';

export type AssetLoadStatus = 'pending' | 'loading' | 'loaded' | 'fallback' | 'error';

export type PBRMaterialId =
  | 'asphalt'
  | 'concrete'
  | 'brick'
  | 'stone'
  | 'marble'
  | 'glass'
  | 'aluminum'
  | 'brushedSteel'
  | 'paintedMetal'
  | 'wood'
  | 'plastic'
  | 'grass'
  | 'soil'
  | 'roadMarking';

export interface AssetManifestEntry {
  id: string;
  path: string;
  category: AssetCategory;
  activeInWorld: boolean;
  sizeBytes: number;
  compressedWith?: 'meshopt' | 'webp' | 'none';
  license: string;
  source: string;
  notes?: string;
}

export interface AssetTelemetry {
  loadedAssets: number;
  failedAssets: number;
  transferredBytes: number;
  sharedGeometries: number;
  sharedMaterials: number;
  sharedTextures: number;
  instancedMeshCount: number;
  meshoptReady: boolean;
  meshoptDecodeMs: number;
  assetLoadMs: number;
}

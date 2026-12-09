import { AssetTelemetry } from './AssetTypes';
import { getActiveManifestTransferBytes } from './AssetManifest';

export function createDefaultAssetTelemetry(): AssetTelemetry {
  return {
    loadedAssets: 0,
    failedAssets: 0,
    transferredBytes: getActiveManifestTransferBytes(),
    sharedGeometries: 0,
    sharedMaterials: 0,
    sharedTextures: 0,
    instancedMeshCount: 0,
    meshoptReady: false,
    meshoptDecodeMs: 0,
    assetLoadMs: 0,
  };
}

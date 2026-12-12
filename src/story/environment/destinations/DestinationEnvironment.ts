import * as THREE from 'three';

export interface DestinationLandmarkHandle {
  id: string;
  group: THREE.Group;
  update: (
    elapsedSec: number,
    sunDirection: THREE.Vector3,
    visibility: number
  ) => void;
  dispose: () => void;
}

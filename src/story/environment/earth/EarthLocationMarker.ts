import * as THREE from 'three';
import {
  GeoCoordinate,
  latLonToSpherePosition,
} from '@/story/environment/earth/EarthGeography';

export interface MarkerScreenProjection {
  visible: boolean;
  x: number;
  y: number;
  facingDot: number;
  coord: GeoCoordinate;
}

export class EarthLocationMarker {
  public readonly anchor: THREE.Object3D;
  public readonly coord: GeoCoordinate;
  private readonly worldPos = new THREE.Vector3();
  private readonly earthCenter = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly toCam = new THREE.Vector3();
  private readonly ndc = new THREE.Vector3();

  constructor(coord: GeoCoordinate, radius: number) {
    this.coord = coord;
    this.anchor = new THREE.Object3D();
    latLonToSpherePosition(coord.lat, coord.lon, radius * 1.004, this.anchor.position);
  }

  public project(
    earthGroup: THREE.Object3D,
    camera: THREE.PerspectiveCamera,
    viewportWidth: number,
    viewportHeight: number,
    landmarkVisibility: number
  ): MarkerScreenProjection {
    if (landmarkVisibility < 0.15) {
      return { visible: false, x: 0, y: 0, facingDot: 0, coord: this.coord };
    }

    this.anchor.getWorldPosition(this.worldPos);
    earthGroup.getWorldPosition(this.earthCenter);

    this.normal.copy(this.worldPos).sub(this.earthCenter);
    const nLen = Math.max(this.normal.length(), 1e-5);
    this.normal.divideScalar(nLen);

    this.toCam.copy(camera.position).sub(this.worldPos);
    const cLen = Math.max(this.toCam.length(), 1e-5);
    this.toCam.divideScalar(cLen);

    const facingDot = this.normal.dot(this.toCam);
    // Hide when on or behind the planetary horizon/far side
    if (facingDot <= 0.12) {
      return { visible: false, x: 0, y: 0, facingDot, coord: this.coord };
    }

    this.ndc.copy(this.worldPos).project(camera);
    // Behind camera frustum
    if (this.ndc.z < -1 || this.ndc.z > 1) {
      return { visible: false, x: 0, y: 0, facingDot, coord: this.coord };
    }

    const x = (this.ndc.x * 0.5 + 0.5) * viewportWidth;
    const y = (-this.ndc.y * 0.5 + 0.5) * viewportHeight;

    const inBounds =
      x >= 24 &&
      x <= viewportWidth - 24 &&
      y >= 64 &&
      y <= viewportHeight - 24;

    return {
      visible: inBounds,
      x,
      y,
      facingDot,
      coord: this.coord,
    };
  }
}

import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;

export interface GeoCoordinate {
  id: string;
  label: string;
  region: string;
  lat: number;
  lon: number;
}

export const ORIGIN_COORDINATES: GeoCoordinate = {
  id: 'pathanamthitta-origin',
  label: 'ORIGIN POINT',
  region: 'PATHANAMTHITTA, KERALA, INDIA',
  lat: 9.2648,
  lon: 76.787,
};

/**
 * Converts geographic latitude/longitude (degrees) to local Three.js SphereGeometry
 * coordinates matching standard equirectangular NASA Blue Marble UV mapping.
 */
export function latLonToSpherePosition(
  latDeg: number,
  lonDeg: number,
  radius: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const phi = (lonDeg + 180) * DEG2RAD;
  const theta = (90 - latDeg) * DEG2RAD;

  const sinTheta = Math.sin(theta);
  target.set(
    -radius * sinTheta * Math.cos(phi),
    radius * Math.cos(theta),
    radius * sinTheta * Math.sin(phi)
  );
  return target;
}

/**
 * Computes the Y-axis rotation (radians) for an Earth SphereGeometry mesh
 * so the given longitude faces directly toward +Z (the camera).
 */
export function getRotationYToFaceCamera(lonDeg: number): number {
  return Math.PI * 1.5 - lonDeg * DEG2RAD;
}

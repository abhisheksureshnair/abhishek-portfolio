import * as THREE from 'three';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';

/**
 * Simplified cinematic orbital model:
 * Compressed radii (2.35..7.7 units) and slow angular velocities
 * keep all six planets legible without planet-planet intersections.
 */
export function computeOrbitalPosition(
  preset: TechnologyPlanetPreset,
  elapsedSec: number,
  reducedMotion: boolean,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const angle =
    preset.orbitalPhase + (reducedMotion ? 0 : elapsedSec * preset.orbitalSpeed);
  const x = Math.cos(angle) * preset.orbitalRadius;
  const z = Math.sin(angle) * preset.orbitalRadius * 0.82;
  const y = Math.sin(angle) * preset.orbitalRadius * Math.sin(preset.orbitalInclination);

  target.set(x, y, z);
  return target;
}

export function createOrbitPathMesh(
  preset: TechnologyPlanetPreset,
  lowQuality: boolean
): { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; material: THREE.MeshBasicMaterial } {
  const segments = lowQuality ? 48 : 84;
  const geometry = new THREE.RingGeometry(
    preset.orbitalRadius - 0.012,
    preset.orbitalRadius + 0.012,
    segments
  );
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(preset.accentColor),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = Math.PI / 2 - preset.orbitalInclination;
  mesh.scale.y = 0.82;

  return { mesh, geometry, material };
}

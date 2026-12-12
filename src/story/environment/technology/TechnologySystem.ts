import * as THREE from 'three';
import { DestinationLandmarkHandle } from '@/story/environment/destinations/DestinationEnvironment';
import {
  TECHNOLOGY_PLANETS,
  TechnologyPlanetPreset,
} from '@/story/config/technologyPlanetPresets';
import { createCentralStar } from '@/story/environment/technology/CentralStar';
import {
  createTechnologyPlanet,
  TechnologyPlanetHandle,
} from '@/story/environment/technology/TechnologyPlanet';
import { createOrbitPathMesh } from '@/story/environment/technology/OrbitalMechanics';

export interface PlanetScreenAnnotation {
  id: TechnologyPlanetPreset['id'];
  name: string;
  domain: string;
  visible: boolean;
  selected: boolean;
  x: number;
  y: number;
}

export interface TechnologySystemHandle extends DestinationLandmarkHandle {
  setSelectedPlanet: (planetId: TechnologyPlanetPreset['id'] | null) => void;
  setReducedMotion: (reduced: boolean) => void;
  getHitMeshes: () => THREE.Mesh[];
  getPlanetFocusTarget: (
    planetId: TechnologyPlanetPreset['id'],
    outPos?: THREE.Vector3
  ) => { position: THREE.Vector3; radius: number } | null;
  projectAnnotations: (
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    isPointProtected?: (x: number, y: number) => boolean
  ) => PlanetScreenAnnotation[];
}

export function createTechnologySystem(
  id: string,
  worldPosition: [number, number, number],
  lowQuality: boolean
): TechnologySystemHandle {
  const group = new THREE.Group();
  group.position.set(...worldPosition);
  // Subtle tilt so orbital planes read clearly from the camera
  group.rotation.set(0.24, -0.18, 0.05);

  const sharedSphereGeo = new THREE.SphereGeometry(
    1,
    lowQuality ? 20 : 36,
    lowQuality ? 16 : 28
  );

  const star = createCentralStar(lowQuality);
  group.add(star.group);

  const planets: TechnologyPlanetHandle[] = [];
  const orbitPaths: ReturnType<typeof createOrbitPathMesh>[] = [];

  TECHNOLOGY_PLANETS.forEach((preset) => {
    const planet = createTechnologyPlanet(preset, sharedSphereGeo, lowQuality);
    group.add(planet.group);
    planets.push(planet);

    const orbitPath = createOrbitPathMesh(preset, lowQuality);
    group.add(orbitPath.mesh);
    orbitPaths.push(orbitPath);
  });

  let selectedPlanetId: TechnologyPlanetPreset['id'] | null = null;
  let reducedMotion = false;
  let currentVisibility = 0;

  const starWorldPos = new THREE.Vector3();
  const projVec = new THREE.Vector3();

  const setSelectedPlanet = (planetId: TechnologyPlanetPreset['id'] | null) => {
    selectedPlanetId = planetId;
  };

  const setReducedMotion = (reduced: boolean) => {
    reducedMotion = reduced;
  };

  const getHitMeshes = () => planets.map((p) => p.hitMesh);

  const getPlanetFocusTarget = (
    planetId: TechnologyPlanetPreset['id'],
    outPos = new THREE.Vector3()
  ) => {
    const planet = planets.find((p) => p.preset.id === planetId);
    if (!planet) return null;
    planet.group.getWorldPosition(outPos);
    return {
      position: outPos,
      radius: planet.preset.radius,
    };
  };

  const projectAnnotations = (
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    isPointProtected?: (x: number, y: number) => boolean
  ): PlanetScreenAnnotation[] => {
    if (currentVisibility < 0.25 || width < 1024) {
      return [];
    }

    const items = planets.map((planet) => {
      planet.group.getWorldPosition(projVec);
      projVec.project(camera);

      const inFront = projVec.z >= -1 && projVec.z <= 1;
      const x = (projVec.x * 0.5 + 0.5) * width;
      const y = (-projVec.y * 0.5 + 0.5) * height;
      const inBounds =
        inFront &&
        x > 36 &&
        x < width - 72 &&
        y > 84 &&
        y < height - 48 &&
        !(isPointProtected?.(x, y) ?? false);

      return {
        id: planet.preset.id,
        name: planet.preset.name,
        domain: planet.preset.domain,
        visible: inBounds,
        selected: planet.preset.id === selectedPlanetId,
        x,
        y,
      };
    });

    // Simple deterministic de-overlap so floating planet labels never stack
    const visibleItems = items.filter((item) => item.visible);
    visibleItems.sort((a, b) => a.y - b.y);
    for (let i = 1; i < visibleItems.length; i++) {
      for (let j = 0; j < i; j++) {
        const dx = Math.abs(visibleItems[i].x - visibleItems[j].x);
        const dy = visibleItems[i].y - visibleItems[j].y;
        if (dx < 155 && dy < 54) {
          visibleItems[i].y = visibleItems[j].y + 54;
        }
      }
      if (visibleItems[i].y > height - 56 || isPointProtected?.(visibleItems[i].x, visibleItems[i].y)) {
        visibleItems[i].visible = false;
      }
    }

    return items;
  };

  const update = (
    elapsedSec: number,
    _sunDirection: THREE.Vector3,
    visibility: number
  ) => {
    const v = Math.min(Math.max(visibility, 0), 1);
    currentVisibility = v;
    group.visible = v > 0.01;
    if (!group.visible) return;

    star.group.getWorldPosition(starWorldPos);
    star.update(elapsedSec, v);

    planets.forEach((planet) => {
      planet.update(
        elapsedSec,
        starWorldPos,
        v,
        planet.preset.id === selectedPlanetId,
        reducedMotion
      );
    });

    orbitPaths.forEach((path, idx) => {
      const isSel = planets[idx]?.preset.id === selectedPlanetId;
      path.material.opacity = v * (isSel ? 0.38 : 0.14);
    });
  };

  const dispose = () => {
    star.dispose();
    planets.forEach((p) => p.dispose());
    orbitPaths.forEach((o) => {
      o.geometry.dispose();
      o.material.dispose();
    });
    sharedSphereGeo.dispose();
  };

  return {
    id,
    group,
    update,
    dispose,
    setSelectedPlanet,
    setReducedMotion,
    getHitMeshes,
    getPlanetFocusTarget,
    projectAnnotations,
  };
}

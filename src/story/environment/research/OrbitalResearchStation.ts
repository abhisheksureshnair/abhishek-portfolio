import * as THREE from 'three';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import { DestinationLandmarkHandle } from '@/story/environment/destinations/DestinationEnvironment';
import { createResearchStationMaterials } from '@/story/environment/research/ResearchStationMaterials';
import { createResearchStationModel } from '@/story/environment/research/ResearchStationModel';
import { ResearchStationAnimationController } from '@/story/environment/research/ResearchStationAnimationController';

export interface ResearchModuleScreenAnnotation {
  id: ResearchProjectId;
  code: string;
  title: string;
  classification: string;
  visible: boolean;
  selected: boolean;
  x: number;
  y: number;
}

export interface OrbitalResearchStationHandle extends DestinationLandmarkHandle {
  setSelectedProject: (projectId: ResearchProjectId | null) => void;
  setReducedMotion: (reduced: boolean) => void;
  getHitMeshes: () => THREE.Object3D[];
  getProjectFocusTarget: (
    projectId: ResearchProjectId,
    outPos?: THREE.Vector3
  ) => { position: THREE.Vector3; radius: number } | null;
  projectAnnotations: (
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    isPointProtected?: (x: number, y: number) => boolean
  ) => ResearchModuleScreenAnnotation[];
}

export function createOrbitalResearchStation(
  id: string,
  worldPosition: [number, number, number],
  lowQuality: boolean
): OrbitalResearchStationHandle {
  const group = new THREE.Group();
  group.position.set(...worldPosition);
  // Orient forward docking hub (-Z) at a clear three-quarter angle to reveal spine, ring & modules
  group.rotation.set(0.26, -0.62, -0.10);

  const materials = createResearchStationMaterials(lowQuality);
  const model = createResearchStationModel(materials, lowQuality);
  const animator = new ResearchStationAnimationController();

  group.add(model.root);

  let selectedProjectId: ResearchProjectId | null = null;
  let reducedMotion = false;
  let currentVisibility = 0;
  const projVec = new THREE.Vector3();

  const setSelectedProject = (projectId: ResearchProjectId | null) => {
    selectedProjectId = projectId;
  };

  const setReducedMotion = (reduced: boolean) => {
    reducedMotion = reduced;
  };

  const getHitMeshes = (): THREE.Object3D[] => [model.moduleCluster.hitTarget];

  const getProjectFocusTarget = (
    projectId: ResearchProjectId,
    outPos = new THREE.Vector3()
  ) => {
    const mod = model.moduleCluster.modules.find((m) => m.preset.id === projectId);
    if (!mod) return null;
    mod.anchor.getWorldPosition(outPos);
    return {
      position: outPos,
      radius: mod.preset.focusRadius,
    };
  };

  const projectAnnotations = (
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    isPointProtected?: (x: number, y: number) => boolean
  ): ResearchModuleScreenAnnotation[] => {
    if (currentVisibility < 0.25 || width < 1024) {
      return [];
    }

    const items = model.moduleCluster.modules.map((mod) => {
      mod.anchor.getWorldPosition(projVec);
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
        id: mod.preset.id,
        code: mod.preset.moduleCode,
        title: mod.preset.shortTitle,
        classification: mod.preset.classification,
        visible: inBounds,
        selected: mod.preset.id === selectedProjectId,
        x,
        y,
      };
    });

    // De-overlap floating module labels so ORS-05 remains visually clear
    const visibleItems = items.filter((item) => item.visible);
    visibleItems.sort((a, b) => a.y - b.y);
    for (let i = 1; i < visibleItems.length; i++) {
      for (let j = 0; j < i; j++) {
        const dx = Math.abs(visibleItems[i].x - visibleItems[j].x);
        const dy = visibleItems[i].y - visibleItems[j].y;
        if (dx < 165 && dy < 54) {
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
    sunDirection: THREE.Vector3,
    visibility: number
  ) => {
    const v = Math.min(Math.max(visibility, 0), 1);
    currentVisibility = v;
    group.visible = v > 0.01;
    if (!group.visible) return;

    animator.update(
      elapsedSec,
      sunDirection,
      v,
      reducedMotion,
      selectedProjectId,
      model,
      materials
    );
  };

  const dispose = () => {
    model.dispose();
    materials.dispose();
  };

  return {
    id,
    group,
    update,
    dispose,
    setSelectedProject,
    setReducedMotion,
    getHitMeshes,
    getProjectFocusTarget,
    projectAnnotations,
  };
}

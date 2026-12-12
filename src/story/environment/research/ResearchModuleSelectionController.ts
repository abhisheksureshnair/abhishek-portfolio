import * as THREE from 'three';
import {
  RESEARCH_PROJECTS,
  ResearchProjectId,
} from '@/story/config/researchProjectPresets';

/**
 * Raycasts pointer clicks/taps against ORS-05 research modules without
 * interfering with native scrolling or HTML interactive controls.
 */
export class ResearchModuleSelectionController {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private downX = 0;
  private downY = 0;
  private active = false;

  public setActive(active: boolean): void {
    this.active = active;
  }

  public bind(
    getCamera: () => THREE.PerspectiveCamera | null,
    getHitMeshes: () => THREE.Object3D[],
    onSelect: (projectId: ResearchProjectId) => void
  ): () => void {
    if (typeof window === 'undefined') return () => {};

    const onPointerDown = (e: PointerEvent) => {
      this.downX = e.clientX;
      this.downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.active) return;
      const dist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
      if (dist > 8) return;

      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, a, input, select, textarea, [role="button"], [role="tab"], [data-interactive-ui="true"]'
        )
      ) {
        return;
      }

      const camera = getCamera();
      const meshes = getHitMeshes();
      if (!camera || meshes.length === 0) return;

      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      this.pointerNdc.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1);

      this.raycaster.setFromCamera(this.pointerNdc, camera);
      const hits = this.raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        if (
          hit.object.userData.isResearchModuleGroup &&
          typeof hit.instanceId === 'number'
        ) {
          const preset = RESEARCH_PROJECTS[hit.instanceId];
          if (preset) {
            onSelect(preset.id);
          }
          return;
        }
        const projectId = hit.object.userData.projectId as
          | ResearchProjectId
          | undefined;
        if (projectId) {
          onSelect(projectId);
        }
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }
}

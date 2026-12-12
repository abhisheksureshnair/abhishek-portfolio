import * as THREE from 'three';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';

export class PlanetSelectionController {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private downX = 0;
  private downY = 0;
  private active = false;
  private getHitMeshes: () => THREE.Mesh[] = () => [];
  private getCamera: () => THREE.PerspectiveCamera | null = () => null;
  private onSelect: (id: TechnologyPlanetPreset['id']) => void = () => {};

  public bind(
    getCamera: () => THREE.PerspectiveCamera | null,
    getHitMeshes: () => THREE.Mesh[],
    onSelect: (id: TechnologyPlanetPreset['id']) => void
  ): () => void {
    this.getCamera = getCamera;
    this.getHitMeshes = getHitMeshes;
    this.onSelect = onSelect;

    const onPointerDown = (e: PointerEvent) => {
      if (!this.active) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, header, nav, [role="tablist"], [data-interactive-ui]')) {
        return;
      }
      this.downX = e.clientX;
      this.downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.active) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, header, nav, [role="tablist"], [data-interactive-ui]')) {
        return;
      }

      const dist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
      if (dist > 8) return; // Ignore scroll drags

      const camera = this.getCamera();
      const meshes = this.getHitMeshes();
      if (!camera || meshes.length === 0) return;

      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, camera);
      const hits = this.raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const planetId = hits[0].object.userData?.planetId as
          | TechnologyPlanetPreset['id']
          | undefined;
        if (planetId) {
          this.onSelect(planetId);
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

  public setActive(isActive: boolean): void {
    this.active = isActive;
  }
}

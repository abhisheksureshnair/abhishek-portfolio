import * as THREE from 'three';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import { ResearchStationMaterials } from '@/story/environment/research/ResearchStationMaterials';
import { ResearchStationModelHandle } from '@/story/environment/research/ResearchStationModel';

export class ResearchStationAnimationController {
  private readonly guideDummy = new THREE.Object3D();

  public update(
    elapsedSec: number,
    sunDirection: THREE.Vector3,
    visibility: number,
    reducedMotion: boolean,
    selectedProjectId: ResearchProjectId | null,
    model: ResearchStationModelHandle,
    materials: ResearchStationMaterials
  ): void {
    materials.ceramicHull.opacity = visibility;
    materials.titaniumTruss.opacity = visibility;
    materials.graphiteThermal.opacity = visibility;
    materials.solarCell.opacity = visibility;
    materials.windowGlow.opacity = visibility;

    // Habitation ring rotation around its central axis (paused in reduced motion)
    if (!reducedMotion) {
      model.habitationRing.group.rotation.z = elapsedSec * 0.095;
    }

    // Subtle solar array orientation toward sunlight direction
    const targetPitch = THREE.MathUtils.clamp(
      Math.atan2(sunDirection.y, Math.max(Math.abs(sunDirection.z), 0.25)) * 0.45,
      -0.42,
      0.42
    );
    model.solarWingLeft.rotation.x = targetPitch;
    model.solarWingRight.rotation.x = targetPitch;

    // Sequential docking corridor guide illumination (instanced)
    model.dockingGuides.visible = visibility > 0.05;
    if (model.dockingGuides.visible) {
      const pulsePhase = reducedMotion ? 0 : elapsedSec * 2.4;
      for (let i = 0; i < 4; i++) {
        const z = -3.25 - i * 0.35;
        const wave = reducedMotion
          ? 0.8
          : 0.45 + 0.55 * Math.max(0, Math.sin(pulsePhase - i * 0.85));
        const scale = 0.85 + 0.25 * wave;

        this.guideDummy.position.set(-0.36, -0.18, z);
        this.guideDummy.scale.setScalar(scale);
        this.guideDummy.updateMatrix();
        model.dockingGuides.setMatrixAt(i * 2, this.guideDummy.matrix);

        this.guideDummy.position.set(0.36, -0.18, z);
        this.guideDummy.updateMatrix();
        model.dockingGuides.setMatrixAt(i * 2 + 1, this.guideDummy.matrix);
      }
      model.dockingGuides.instanceMatrix.needsUpdate = true;
    }
    materials.guideLight.opacity = visibility * 0.88;

    const beaconPulse = reducedMotion ? 0.8 : 0.45 + 0.55 * Math.sin(elapsedSec * 1.6);
    materials.beaconGold.opacity = visibility * beaconPulse;

    // Highlight selected research module
    const modPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(elapsedSec * 2.2);
    model.moduleCluster.modules.forEach((mod) => {
      mod.setHighlight(mod.preset.id === selectedProjectId, modPulse, visibility);
    });
  }
}

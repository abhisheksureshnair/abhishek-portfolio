import { StationModelHandle } from '@/story/environment/station/StationModel';
import { StationMaterialSet } from '@/story/environment/station/StationMaterials';
import { DockingCorridorHandle } from '@/story/environment/station/DockingCorridor';

export class StationAnimationController {
  public update(
    elapsedSec: number,
    visibility: number,
    reducedMotion: boolean,
    model: StationModelHandle,
    materials: StationMaterialSet,
    corridor: DockingCorridorHandle
  ): void {
    const v = Math.min(Math.max(visibility, 0), 1);

    materials.ceramicHull.opacity = v;
    materials.titaniumTruss.opacity = v;
    materials.graphiteThermal.opacity = v;
    materials.solarArray.opacity = v;
    materials.observationWindow.opacity = v;

    if (!reducedMotion) {
      // Slow solar array sun-tracking & gentle comms dish sweep
      model.solarWingGroup.rotation.x = Math.sin(elapsedSec * 0.08) * 0.14;
      model.commsDish.rotation.y = Math.sin(elapsedSec * 0.16) * 0.25;
      model.root.rotation.z = Math.sin(elapsedSec * 0.05) * 0.025;
    }

    const pulse = reducedMotion
      ? 0.75
      : 0.45 + 0.55 * Math.max(0, Math.sin(elapsedSec * 2.1));
    materials.beaconGold.opacity = v * pulse;
    materials.beaconBlue.opacity = v * (0.55 + 0.35 * (1 - pulse));

    corridor.update(elapsedSec, reducedMotion ? v * 0.75 : v);
  }
}

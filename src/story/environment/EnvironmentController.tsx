import { sampleChapterTransition } from '@/story/cinematic/ChapterTransitionController';
import { ENVIRONMENT_PRESETS } from '@/story/config/environmentPresets';
import { StoryChapterId } from '@/story/types/story.types';

export interface EnvironmentState {
  horizonYOffset: number;
  atmosphereIntensity: number;
  solarGlow: number;
  nebulaDensity: number;
  sunDirection: [number, number, number];
  destinationId: string;
}

export class EnvironmentController {
  private current: EnvironmentState;

  constructor(initialChapter: StoryChapterId = 'launch') {
    const preset = ENVIRONMENT_PRESETS[initialChapter];
    this.current = {
      horizonYOffset: 0,
      atmosphereIntensity: preset.atmosphereIntensity,
      solarGlow: preset.solarGlow,
      nebulaDensity: preset.nebulaDensity,
      sunDirection: [...preset.sunDirection],
      destinationId: preset.destinationId,
    };
  }

  public step(
    deltaSec: number,
    activeChapterId: StoryChapterId,
    totalScrollProgress: number
  ): EnvironmentState {
    const { activePreset, nextPreset, localT } = sampleChapterTransition(
      totalScrollProgress,
      activeChapterId
    );

    const targetHorizonY = -totalScrollProgress * 3.5;
    const targetAtmo =
      activePreset.atmosphereIntensity +
      (nextPreset.atmosphereIntensity - activePreset.atmosphereIntensity) * localT;
    const targetSolar =
      activePreset.solarGlow +
      (nextPreset.solarGlow - activePreset.solarGlow) * localT;
    const targetNebula =
      activePreset.nebulaDensity +
      (nextPreset.nebulaDensity - activePreset.nebulaDensity) * localT;

    const alpha = 1 - Math.exp(-Math.min(deltaSec, 0.1) * 3.5);

    this.current.horizonYOffset += (targetHorizonY - this.current.horizonYOffset) * alpha;
    this.current.atmosphereIntensity +=
      (targetAtmo - this.current.atmosphereIntensity) * alpha;
    this.current.solarGlow += (targetSolar - this.current.solarGlow) * alpha;
    this.current.nebulaDensity +=
      (targetNebula - this.current.nebulaDensity) * alpha;

    for (let i = 0; i < 3; i++) {
      const targetSun =
        activePreset.sunDirection[i] +
        (nextPreset.sunDirection[i] - activePreset.sunDirection[i]) * localT;
      this.current.sunDirection[i] +=
        (targetSun - this.current.sunDirection[i]) * alpha;
    }

    this.current.destinationId = activePreset.destinationId;
    return this.current;
  }
}

import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { DESTINATION_PRESETS } from '@/story/config/destinationPresets';
import { StoryChapterId } from '@/story/types/story.types';

export interface FlightKeyframe {
  chapterId: StoryChapterId;
  progress: number;
  position: [number, number, number];
  euler: [number, number, number];
  engineIntensity: number;
}

export const FLIGHT_KEYFRAMES: FlightKeyframe[] = STORY_CHAPTERS.map((chapter, idx) => {
  const preset = DESTINATION_PRESETS[chapter.id];
  const progress = idx / Math.max(STORY_CHAPTERS.length - 1, 1);
  return {
    chapterId: chapter.id,
    progress,
    position: preset.spacecraftPosition,
    euler: preset.spacecraftEuler,
    engineIntensity: preset.engineIntensity,
  };
});

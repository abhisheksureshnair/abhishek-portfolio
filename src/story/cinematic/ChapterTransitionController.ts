import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { ENVIRONMENT_PRESETS, EnvironmentChapterPreset } from '@/story/config/environmentPresets';
import { StoryChapterId } from '@/story/types/story.types';

export interface ChapterTransitionSample {
  activePreset: EnvironmentChapterPreset;
  nextPreset: EnvironmentChapterPreset;
  localT: number;
}

export function sampleChapterTransition(
  totalProgress: number,
  activeChapterId: StoryChapterId
): ChapterTransitionSample {
  const t = Math.min(Math.max(totalProgress, 0), 1);
  const segCount = Math.max(STORY_CHAPTERS.length - 1, 1);
  const scaled = t * segCount;
  const idx = Math.min(Math.floor(scaled), segCount - 1);
  const localT = Math.min(Math.max(scaled - idx, 0), 1);

  const currentChapter = STORY_CHAPTERS[idx]?.id ?? activeChapterId;
  const nextChapter = STORY_CHAPTERS[Math.min(idx + 1, segCount)]?.id ?? currentChapter;

  return {
    activePreset: ENVIRONMENT_PRESETS[currentChapter],
    nextPreset: ENVIRONMENT_PRESETS[nextChapter],
    localT: localT * localT * (3 - 2 * localT),
  };
}

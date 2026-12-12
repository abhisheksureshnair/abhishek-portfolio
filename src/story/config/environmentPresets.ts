import { DESTINATION_PRESETS } from '@/story/config/destinationPresets';
import { DestinationPreset } from '@/story/types/destination.types';
import { StoryChapterId } from '@/story/types/story.types';

export type EnvironmentChapterPreset = DestinationPreset;

export const ENVIRONMENT_PRESETS: Record<StoryChapterId, EnvironmentChapterPreset> =
  DESTINATION_PRESETS;

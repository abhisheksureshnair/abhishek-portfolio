import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { DESTINATION_PRESETS } from '@/story/config/destinationPresets';
import { StoryChapterId } from '@/story/types/story.types';

export type CameraShotType =
  | 'wide-establishing'
  | 'three-quarter-departure'
  | 'rear-tracking'
  | 'side-profile'
  | 'orbital-high'
  | 'distant-deep-space'
  | 'destination-approach';

export interface CameraKeyframe {
  chapterId: StoryChapterId;
  shotType: CameraShotType;
  progress: number;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const SHOT_TYPES: Record<StoryChapterId, CameraShotType> = {
  launch: 'wide-establishing',
  origin: 'three-quarter-departure',
  'mission-control': 'rear-tracking',
  technology: 'side-profile',
  'completed-missions': 'orbital-high',
  beyond: 'distant-deep-space',
  contact: 'destination-approach',
};

export const CAMERA_KEYFRAMES: CameraKeyframe[] = STORY_CHAPTERS.map((chapter, idx) => {
  const preset = DESTINATION_PRESETS[chapter.id];
  const progress = idx / Math.max(STORY_CHAPTERS.length - 1, 1);
  return {
    chapterId: chapter.id,
    shotType: SHOT_TYPES[chapter.id],
    progress,
    position: preset.cameraPosition,
    target: preset.cameraTarget,
    fov: preset.cameraFov,
  };
});

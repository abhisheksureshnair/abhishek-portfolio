import { DESTINATION_ORDER, DESTINATION_PRESETS } from '@/story/config/destinationPresets';
import { DestinationPreset, DestinationResolution } from '@/story/types/destination.types';
import { StoryChapterId } from '@/story/types/story.types';

export function getDestinationPreset(id: StoryChapterId): DestinationPreset {
  return DESTINATION_PRESETS[id] ?? DESTINATION_PRESETS.launch;
}

export function getAdjacentDestinations(id: StoryChapterId): {
  previous: DestinationPreset | null;
  current: DestinationPreset;
  next: DestinationPreset | null;
} {
  const idx = DESTINATION_ORDER.indexOf(id);
  const safeIdx = idx === -1 ? 0 : idx;
  const prevId = safeIdx > 0 ? DESTINATION_ORDER[safeIdx - 1] : null;
  const nextId = safeIdx < DESTINATION_ORDER.length - 1 ? DESTINATION_ORDER[safeIdx + 1] : null;

  return {
    previous: prevId ? DESTINATION_PRESETS[prevId] : null,
    current: DESTINATION_PRESETS[DESTINATION_ORDER[safeIdx]],
    next: nextId ? DESTINATION_PRESETS[nextId] : null,
  };
}

export function resolveDestinationFromProgress(totalProgress: number): DestinationResolution {
  const t = Math.min(Math.max(totalProgress, 0), 1);
  const segCount = DESTINATION_ORDER.length - 1;
  const scaled = t * segCount;
  const idx = Math.min(Math.floor(scaled), Math.max(segCount - 1, 0));
  const localT = Math.min(Math.max(scaled - idx, 0), 1);

  const currentId = DESTINATION_ORDER[idx];
  const upcomingId = DESTINATION_ORDER[Math.min(idx + 1, segCount)];

  return {
    current: DESTINATION_PRESETS[currentId],
    upcoming: DESTINATION_PRESETS[upcomingId],
    localProgress: localT * localT * (3 - 2 * localT),
  };
}

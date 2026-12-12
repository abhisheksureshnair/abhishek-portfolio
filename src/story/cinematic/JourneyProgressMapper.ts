import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { StoryChapterId } from '@/story/types/story.types';

export interface ChapterLayoutMetric {
  id: StoryChapterId;
  top: number;
  height: number;
}

export interface CanonicalJourneyState {
  rawProgress: number;
  canonicalProgress: number;
  activeChapterId: StoryChapterId;
  chapterLocalProgress: Record<StoryChapterId, number>;
}

/**
 * Maps document scroll position and measured chapter section bounds into a
 * canonical journey coordinate [0..1] where each chapter owns an equal
 * segment [i / (N - 1)] matching DESTINATION_PRESETS arrivalProgress.
 * Changing one chapter's height never shifts another chapter's destination.
 */
export function mapLayoutToCanonicalProgress(
  scrollY: number,
  viewportHeight: number,
  maxScroll: number,
  sections: ChapterLayoutMetric[]
): CanonicalJourneyState {
  const vh = Math.max(viewportHeight, 1);
  const rawProgress = Math.min(Math.max(scrollY / Math.max(maxScroll, 1), 0), 1);

  const chapterLocalProgress = {} as Record<StoryChapterId, number>;
  STORY_CHAPTERS.forEach((ch) => {
    chapterLocalProgress[ch.id] = 0;
  });

  if (sections.length === 0) {
    return {
      rawProgress,
      canonicalProgress: rawProgress,
      activeChapterId: 'launch',
      chapterLocalProgress,
    };
  }

  const refY = scrollY + vh * 0.4;
  let activeIdx = 0;

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const secHeight = Math.max(sec.height, 1);
    const local = Math.min(Math.max((refY - sec.top) / secHeight, 0), 1);
    chapterLocalProgress[sec.id] = local;
    if (refY >= sec.top) {
      activeIdx = i;
    }
  }

  const segCount = Math.max(sections.length - 1, 1);
  const activeSec = sections[activeIdx];
  const nextSec = sections[Math.min(activeIdx + 1, sections.length - 1)];

  let canonicalProgress: number;
  if (scrollY <= 2) {
    canonicalProgress = 0;
  } else if (scrollY >= maxScroll - 2) {
    canonicalProgress = 1;
  } else if (activeIdx >= sections.length - 1) {
    canonicalProgress = 1;
  } else {
    const span = Math.max(nextSec.top - activeSec.top, 1);
    const between = Math.min(Math.max((refY - activeSec.top) / span, 0), 1);
    canonicalProgress = Math.min(Math.max((activeIdx + between) / segCount, 0), 1);
  }

  return {
    rawProgress,
    canonicalProgress,
    activeChapterId: activeSec.id,
    chapterLocalProgress,
  };
}

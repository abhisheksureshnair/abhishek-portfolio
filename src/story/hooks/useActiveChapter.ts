'use client';

import { useCallback, useEffect, useState } from 'react';
import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { StoryChapterId } from '@/story/types/story.types';

export function useActiveChapter() {
  const [activeChapterId, setActiveChapterId] = useState<StoryChapterId>('launch');

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const chapterElements = STORY_CHAPTERS.map((chapter) =>
      document.getElementById(`chapter-${chapter.id}`)
    ).filter((el): el is HTMLElement => el !== null);

    if (chapterElements.length === 0) return;

    const ratios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.getAttribute('data-chapter-id');
          if (id) {
            ratios.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
          }
        });

        let bestId: StoryChapterId | null = null;
        let bestRatio = 0;

        ratios.forEach((ratio, id) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id as StoryChapterId;
          }
        });

        if (bestId) {
          setActiveChapterId(bestId);
        }
      },
      {
        rootMargin: '-15% 0px -35% 0px',
        threshold: [0, 0.15, 0.35, 0.6, 0.85],
      }
    );

    chapterElements.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, []);

  const scrollToChapter = useCallback((chapterId: StoryChapterId) => {
    if (typeof window === 'undefined') return;
    const target = document.getElementById(`chapter-${chapterId}`);
    if (!target) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, []);

  const activeChapter =
    STORY_CHAPTERS.find((chapter) => chapter.id === activeChapterId) ??
    STORY_CHAPTERS[0];

  return {
    activeChapterId,
    activeChapter,
    scrollToChapter,
  };
}

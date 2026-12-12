'use client';

import React from 'react';
import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { getAdjacentDestinations } from '@/story/environment/destinations/DestinationRegistry';
import { StoryChapterId } from '@/story/types/story.types';

interface StoryProgressProps {
  progress: number;
  activeChapterId: StoryChapterId;
  onSelectChapter: (chapterId: StoryChapterId) => void;
}

export const StoryProgress: React.FC<StoryProgressProps> = ({
  progress,
  activeChapterId,
  onSelectChapter,
}) => {
  const { current } = getAdjacentDestinations(activeChapterId);
  const progressPct = Math.round(progress * 100);

  return (
    <>
      {/* Top orbital progress bar */}
      <div
        className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-[#E7ECF4]/10 pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full origin-left transition-transform duration-150 ease-out"
          style={{
            transform: `scaleX(${progress})`,
            background: 'linear-gradient(90deg, #C69C63 0%, #6499C9 100%)',
          }}
        />
      </div>

      {/* Desktop right-side chapter rail */}
      <nav
        aria-label="Chapter progress"
        className="hidden lg:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-3"
      >
        <span className="story-mono text-[10px] tracking-[0.16em] uppercase text-[#B8C4D4] bg-[#050810]/85 border border-[#E7ECF4]/10 px-2 py-0.5 rounded mb-1">
          {progressPct}% • {current.name}
        </span>
        {STORY_CHAPTERS.map((chapter) => {
          const isActive = chapter.id === activeChapterId;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => onSelectChapter(chapter.id)}
              aria-label={`Jump to ${chapter.code}: ${chapter.title}`}
              aria-current={isActive ? 'step' : undefined}
              className="group flex items-center gap-3 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded px-1.5"
            >
              <span
                className={`story-mono text-[10px] tracking-[0.2em] uppercase transition-all duration-200 ${
                  isActive
                    ? 'text-[#C69C63] opacity-100 translate-x-0'
                    : 'text-[#94A3B8] opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0'
                }`}
              >
                {chapter.code}
              </span>
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-2.5 h-2.5 bg-[#C69C63] ring-4 ring-[#C69C63]/20'
                    : 'w-1.5 h-1.5 bg-[#E7ECF4]/30 group-hover:bg-[#6499C9]'
                }`}
              />
            </button>
          );
        })}
      </nav>
    </>
  );
};

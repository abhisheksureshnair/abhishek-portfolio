'use client';

import React from 'react';
import { ArrowRight, Compass, FileText, GitBranch, LayoutGrid } from 'lucide-react';
import { PERSONAL_INFO } from '@/data/portfolioData';
import { useExperienceTransition } from '@/components/ExperienceTransition';
import { StoryChapter } from '@/story/components/StoryChapter';
import { ScrollIndicator } from '@/story/components/ScrollIndicator';
import { CinematicTitle } from '@/story/cinematic/CinematicTitle';
import { LaunchSequence } from '@/story/cinematic/LaunchSequence';
import { CinematicScrollMetrics } from '@/story/hooks/useCinematicProgress';
import { StoryChapterId, StoryChapterMeta } from '@/story/types/story.types';

interface LaunchChapterProps {
  chapter: StoryChapterMeta;
  metricsRef: React.MutableRefObject<CinematicScrollMetrics>;
  revealed: boolean;
  onBegin: (chapterId: StoryChapterId) => void;
}

export const LaunchChapter: React.FC<LaunchChapterProps> = ({
  chapter,
  metricsRef,
  revealed,
  onBegin,
}) => {
  const { navigateWithTransition } = useExperienceTransition();

  return (
    <StoryChapter
      chapter={chapter}
      immediateVisible
      className="justify-between pt-20 sm:pt-28 pb-6 sm:pb-10"
    >
      <LaunchSequence metricsRef={metricsRef} revealed={revealed}>
        <div className="my-auto max-w-2xl py-2 sm:py-8 mb-32 sm:mb-0">
          <CinematicTitle />

          {/* Primary Actions */}
          <div data-protected-region="true" className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onBegin('origin')}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#C69C63] text-[#050810] font-semibold text-sm hover:bg-[#d4ae79] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7ECF4]"
            >
              <span>Begin Journey</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href={PERSONAL_INFO.resumePath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#E7ECF4]/20 bg-[#0B101B]/75 text-[#E7ECF4] font-medium text-sm hover:border-[#6499C9]/70 hover:bg-[#142238]/65 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6499C9]"
            >
              <FileText className="w-4 h-4 text-[#6499C9]" />
              <span>View Resume</span>
            </a>
          </div>

          {/* Secondary View Navigation */}
          <div
            data-protected-region="true"
            className="mt-5 sm:mt-7 pt-4 sm:pt-5 border-t border-[#E7ECF4]/10 flex flex-wrap items-center gap-x-5 sm:gap-x-6 gap-y-2"
          >
            <span className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#94A3B8]">
              Alternate Views
            </span>

            <button
              type="button"
              onClick={() => navigateWithTransition('/', 'classic-enter')}
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#E7ECF4] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded px-1 py-0.5"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Classic View</span>
            </button>

            <button
              type="button"
              onClick={() => navigateWithTransition('/world', 'world-enter')}
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#6499C9] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6499C9] rounded px-1 py-0.5"
            >
              <Compass className="w-3.5 h-3.5 text-[#6499C9]" />
              <span>3D Developer Universe</span>
            </button>

            <button
              type="button"
              onClick={() => navigateWithTransition('/github-universe', 'story-enter')}
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#E7ECF4] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded px-1 py-0.5"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>GitHub Universe</span>
            </button>
          </div>
        </div>
      </LaunchSequence>

      <div className="mt-4 sm:mt-8 flex justify-center">
        <ScrollIndicator
          label="Scroll to begin"
          onClick={() => onBegin('origin')}
        />
      </div>
    </StoryChapter>
  );
};

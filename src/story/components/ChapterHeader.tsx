import React from 'react';
import { StoryChapterMeta } from '@/story/types/story.types';

interface ChapterHeaderProps {
  chapter: StoryChapterMeta;
  description?: string;
}

export const ChapterHeader: React.FC<ChapterHeaderProps> = ({
  chapter,
  description,
}) => {
  return (
    <header data-protected-region="true" className="mb-8 sm:mb-10">
      <div className="flex flex-wrap items-center gap-3 mb-3.5">
        <span className="story-mono text-xs uppercase tracking-[0.2em] text-[#C69C63] border border-[#C69C63]/35 bg-[#0B101B] px-2.5 py-1 rounded">
          {chapter.code}
        </span>
        <span className="story-mono text-xs uppercase tracking-[0.16em] text-[#6499C9]">
          {chapter.coordinates}
        </span>
      </div>

      <h2
        id={`chapter-heading-${chapter.id}`}
        className="story-heading text-[clamp(2.25rem,3.6vw,3.85rem)] font-bold text-[#E7ECF4] leading-[1.06] tracking-tight"
      >
        {chapter.title}
      </h2>

      <p className="mt-3 text-[clamp(1rem,1.1vw,1.125rem)] leading-[1.6] text-[#B8C4D4] max-w-xl">
        {description ?? chapter.subtitle}
      </p>

      <div className="story-divider mt-5 max-w-md" />
    </header>
  );
};

'use client';

import React from 'react';
import { StoryChapter } from '@/story/components/StoryChapter';
import { ChapterHeader } from '@/story/components/ChapterHeader';
import { AIResearchObservatory } from '@/story/chapters/beyond/AIResearchObservatory';
import { StoryChapterId, StoryChapterMeta } from '@/story/types/story.types';

interface BeyondChapterProps {
  chapter: StoryChapterMeta;
  onNavigateChapter: (id: StoryChapterId) => void;
}

export const BeyondChapter: React.FC<BeyondChapterProps> = ({
  chapter,
  onNavigateChapter,
}) => {
  return (
    <StoryChapter chapter={chapter} className="pt-[38vh] sm:pt-[34vh] lg:pt-28 pb-24 lg:pb-32">
      <div className="w-full lg:w-[41%] lg:max-w-[590px]">
        <ChapterHeader
          chapter={chapter}
          description="Separating established production engineering from active exploration in Python, Machine Learning, RAG, and Agentic AI."
        />

        <AIResearchObservatory
          onContinueJourney={() => onNavigateChapter('contact')}
        />
      </div>
    </StoryChapter>
  );
};

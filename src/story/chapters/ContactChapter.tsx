'use client';

import React from 'react';
import { PERSONAL_INFO } from '@/data/portfolioData';
import { StoryChapter } from '@/story/components/StoryChapter';
import { ChapterHeader } from '@/story/components/ChapterHeader';
import { ArrivalNarrative } from '@/story/chapters/next-destination/ArrivalNarrative';
import { ProfessionalIdentity } from '@/story/chapters/next-destination/ProfessionalIdentity';
import { ContactActions } from '@/story/chapters/next-destination/ContactActions';
import { JourneyCompletion } from '@/story/chapters/next-destination/JourneyCompletion';
import { JourneyCredits } from '@/story/chapters/next-destination/JourneyCredits';
import { StoryChapterId, StoryChapterMeta } from '@/story/types/story.types';

interface ContactChapterProps {
  chapter: StoryChapterMeta;
  progress: number;
  onNavigateChapter: (id: StoryChapterId) => void;
}

export const ContactChapter: React.FC<ContactChapterProps> = ({
  chapter,
  progress,
  onNavigateChapter,
}) => {
  return (
    <StoryChapter chapter={chapter} className="pt-[38vh] sm:pt-[34vh] lg:pt-28 pb-20 lg:pb-24">
      <div className="w-full lg:w-[41%] lg:max-w-[590px]">
        <ChapterHeader
          chapter={chapter}
          description={PERSONAL_INFO.availability}
        />

        <div
          data-interactive-ui="true"
          data-protected-region="true"
          className="story-editorial-column space-y-5 p-5 sm:p-6 rounded-xl"
        >
          <ArrivalNarrative />
          <ProfessionalIdentity />
          <ContactActions />
          <JourneyCompletion
            progress={progress}
            onReturnToLaunch={onNavigateChapter}
          />
          <JourneyCredits />
        </div>
      </div>
    </StoryChapter>
  );
};

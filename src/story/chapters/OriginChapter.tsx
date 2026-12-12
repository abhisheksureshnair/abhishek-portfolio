'use client';

import React from 'react';
import { StoryChapter } from '@/story/components/StoryChapter';
import { ChapterHeader } from '@/story/components/ChapterHeader';
import { OriginNarrative } from '@/story/chapters/origin/OriginNarrative';
import { EducationMilestones } from '@/story/chapters/origin/EducationMilestones';
import { StoryChapterMeta } from '@/story/types/story.types';

interface OriginChapterProps {
  chapter: StoryChapterMeta;
}

export const OriginChapter: React.FC<OriginChapterProps> = ({ chapter }) => {
  return (
    <StoryChapter chapter={chapter} className="pt-[38vh] sm:pt-[34vh] lg:pt-28 pb-24 lg:pb-32">
      <div className="w-full lg:w-[41%] lg:max-w-[590px]">
        <ChapterHeader
          chapter={chapter}
          description="From Pathanamthitta, Kerala into computer science and full-stack software engineering."
        />

        <div
          data-protected-region="true"
          className="story-editorial-column space-y-7 p-5 sm:p-6 rounded-xl"
        >
          <OriginNarrative />
          <div className="story-divider" />
          <EducationMilestones />
        </div>
      </div>
    </StoryChapter>
  );
};

'use client';

import React from 'react';
import { StoryChapter } from '@/story/components/StoryChapter';
import { ChapterHeader } from '@/story/components/ChapterHeader';
import { ResearchArchive } from '@/story/chapters/completed-missions/ResearchArchive';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import { StoryChapterId, StoryChapterMeta } from '@/story/types/story.types';

interface CompletedMissionsChapterProps {
  chapter: StoryChapterMeta;
  selectedProjectId: ResearchProjectId | null;
  onSelectProject: (id: ResearchProjectId | null) => void;
  onNavigateChapter: (id: StoryChapterId) => void;
}

export const CompletedMissionsChapter: React.FC<
  CompletedMissionsChapterProps
> = ({ chapter, selectedProjectId, onSelectProject, onNavigateChapter }) => {
  return (
    <StoryChapter chapter={chapter} className="pt-[38vh] sm:pt-[34vh] lg:pt-28 pb-24 lg:pb-32">
      <div className="w-full lg:w-[41%] lg:max-w-[590px]">
        <ChapterHeader
          chapter={chapter}
          description="Production mobile systems delivered at InnSpark Solutions Pvt. Ltd. alongside independent full-stack and AI engineering builds."
        />

        <ResearchArchive
          selectedProjectId={selectedProjectId}
          onSelectProject={onSelectProject}
          onContinueJourney={() => onNavigateChapter('beyond')}
        />
      </div>
    </StoryChapter>
  );
};

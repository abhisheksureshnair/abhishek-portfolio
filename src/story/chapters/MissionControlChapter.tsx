'use client';

import React from 'react';
import { StoryChapter } from '@/story/components/StoryChapter';
import { ChapterHeader } from '@/story/components/ChapterHeader';
import { MissionControlNarrative } from '@/story/chapters/mission-control/MissionControlNarrative';
import { MissionArchive } from '@/story/chapters/mission-control/MissionArchive';
import { StoryChapterId, StoryChapterMeta } from '@/story/types/story.types';

interface MissionControlChapterProps {
  chapter: StoryChapterMeta;
  onNavigateChapter?: (chapterId: StoryChapterId) => void;
}

export const MissionControlChapter: React.FC<MissionControlChapterProps> = ({
  chapter,
  onNavigateChapter,
}) => {
  return (
    <StoryChapter chapter={chapter} className="pt-[38vh] sm:pt-[34vh] lg:pt-28 pb-24 lg:pb-32">
      <div className="w-full lg:w-[41%] lg:max-w-[590px]">
        <ChapterHeader
          chapter={chapter}
          description="Production software engineering at InnSpark Solutions Pvt. Ltd. across mobile, full-stack web, and real-time systems."
        />

        <div
          data-protected-region="true"
          className="story-editorial-column space-y-7 p-5 sm:p-6 rounded-xl"
        >
          <MissionControlNarrative />
          <div className="story-divider" />
          <MissionArchive
            onExploreCompletedMissions={() =>
              onNavigateChapter?.('completed-missions')
            }
          />
        </div>
      </div>
    </StoryChapter>
  );
};

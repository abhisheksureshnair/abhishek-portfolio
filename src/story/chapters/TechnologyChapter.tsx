'use client';

import React from 'react';
import { StoryChapter } from '@/story/components/StoryChapter';
import { ChapterHeader } from '@/story/components/ChapterHeader';
import { TechnologySystemInterface } from '@/story/chapters/technology/TechnologySystemInterface';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';
import { StoryChapterId, StoryChapterMeta } from '@/story/types/story.types';

interface TechnologyChapterProps {
  chapter: StoryChapterMeta;
  selectedPlanetId: TechnologyPlanetPreset['id'] | null;
  onSelectPlanet: (id: TechnologyPlanetPreset['id'] | null) => void;
  onNavigateChapter?: (chapterId: StoryChapterId) => void;
}

export const TechnologyChapter: React.FC<TechnologyChapterProps> = ({
  chapter,
  selectedPlanetId,
  onSelectPlanet,
  onNavigateChapter,
}) => {
  return (
    <StoryChapter chapter={chapter} className="pt-[38vh] sm:pt-[34vh] lg:pt-28 pb-24 lg:pb-32">
      <div className="w-full lg:w-[41%] lg:max-w-[590px]">
        <ChapterHeader
          chapter={chapter}
          description="Six orbital worlds representing full-stack web, mobile, backend, connectivity, production, and emerging AI engineering."
        />

        <TechnologySystemInterface
          selectedPlanetId={selectedPlanetId}
          onSelectPlanet={onSelectPlanet}
          onContinueJourney={() =>
            onNavigateChapter?.('completed-missions')
          }
        />
      </div>
    </StoryChapter>
  );
};

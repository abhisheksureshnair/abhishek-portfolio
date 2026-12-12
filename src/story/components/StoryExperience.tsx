'use client';

import React, { useCallback, useRef, useState } from 'react';
import '@/story/styles/story.css';
import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { useStoryProgress } from '@/story/hooks/useStoryProgress';
import { useActiveChapter } from '@/story/hooks/useActiveChapter';
import { useEnvironmentQuality } from '@/story/hooks/useEnvironmentQuality';
import { useCinematicProgress } from '@/story/hooks/useCinematicProgress';
import { StoryEnvironment } from '@/story/environment/StoryEnvironment';
import { OriginLocationAnnotation } from '@/story/chapters/origin/OriginLocationAnnotation';
import { PlanetAnnotationsOverlay } from '@/story/chapters/technology/PlanetAnnotationsOverlay';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';
import { ResearchModuleAnnotationsOverlay } from '@/story/chapters/completed-missions/ResearchModuleAnnotationsOverlay';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import { MissionLoadingScreen } from '@/story/cinematic/MissionLoadingScreen';
import { StoryNavigation } from '@/story/components/StoryNavigation';
import { StoryProgress } from '@/story/components/StoryProgress';
import { LaunchChapter } from '@/story/chapters/LaunchChapter';
import { OriginChapter } from '@/story/chapters/OriginChapter';
import { MissionControlChapter } from '@/story/chapters/MissionControlChapter';
import { TechnologyChapter } from '@/story/chapters/TechnologyChapter';
import { CompletedMissionsChapter } from '@/story/chapters/CompletedMissionsChapter';
import { BeyondChapter } from '@/story/chapters/BeyondChapter';
import { ContactChapter } from '@/story/chapters/ContactChapter';

export const StoryExperience: React.FC = () => {
  const { progress } = useStoryProgress();
  const { activeChapterId, activeChapter, scrollToChapter } = useActiveChapter();
  const qualityConfig = useEnvironmentQuality();
  const metricsRef = useCinematicProgress(activeChapterId);
  const markerOverlayRef = useRef<HTMLDivElement | null>(null);
  const planetAnnotationsRef = useRef<HTMLDivElement | null>(null);
  const researchAnnotationsRef = useRef<HTMLDivElement | null>(null);

  const [environmentReady, setEnvironmentReady] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);
  const [selectedPlanetId, setSelectedPlanetId] = useState<
    TechnologyPlanetPreset['id'] | null
  >(null);
  const [selectedProjectId, setSelectedProjectId] =
    useState<ResearchProjectId | null>(null);

  const handleEnvironmentReady = useCallback(() => {
    setEnvironmentReady(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroComplete(true);
  }, []);

  return (
    <div className="story-root">
      {/* Persistent Continuous Deep Space Environment & Planetary Horizon */}
      <StoryEnvironment
        qualityConfig={qualityConfig}
        metricsRef={metricsRef}
        markerOverlayRef={markerOverlayRef}
        planetAnnotationsRef={planetAnnotationsRef}
        researchAnnotationsRef={researchAnnotationsRef}
        selectedPlanetId={selectedPlanetId}
        onSelectPlanet={setSelectedPlanetId}
        selectedProjectId={selectedProjectId}
        onSelectProject={setSelectedProjectId}
        onReady={handleEnvironmentReady}
      />

      {/* World-projected Geographic Origin Annotation (zero React re-renders per frame) */}
      <OriginLocationAnnotation overlayRef={markerOverlayRef} />

      {/* World-projected Technology System Planet Labels (zero React re-renders per frame) */}
      <PlanetAnnotationsOverlay containerRef={planetAnnotationsRef} />

      {/* World-projected ORS-05 Research Module Labels (zero React re-renders per frame) */}
      <ResearchModuleAnnotationsOverlay overlayRef={researchAnnotationsRef} />

      {/* Mission Initialization Sequence */}
      <MissionLoadingScreen
        environmentReady={environmentReady}
        onComplete={handleIntroComplete}
      />

      {/* Navigation & Scroll Progress */}
      <StoryNavigation
        activeChapter={activeChapter}
        onSelectChapter={scrollToChapter}
      />
      <StoryProgress
        progress={progress}
        activeChapterId={activeChapterId}
        onSelectChapter={scrollToChapter}
      />

      {/* Seven Vertically Arranged Chapters */}
      <main className="relative z-10">
        <LaunchChapter
          chapter={STORY_CHAPTERS[0]}
          metricsRef={metricsRef}
          revealed={introComplete}
          onBegin={scrollToChapter}
        />
        <OriginChapter chapter={STORY_CHAPTERS[1]} />
        <MissionControlChapter
          chapter={STORY_CHAPTERS[2]}
          onNavigateChapter={scrollToChapter}
        />
        <TechnologyChapter
          chapter={STORY_CHAPTERS[3]}
          selectedPlanetId={selectedPlanetId}
          onSelectPlanet={setSelectedPlanetId}
          onNavigateChapter={scrollToChapter}
        />
        <CompletedMissionsChapter
          chapter={STORY_CHAPTERS[4]}
          selectedProjectId={selectedProjectId}
          onSelectProject={setSelectedProjectId}
          onNavigateChapter={scrollToChapter}
        />
        <BeyondChapter
          chapter={STORY_CHAPTERS[5]}
          onNavigateChapter={scrollToChapter}
        />
        <ContactChapter
          chapter={STORY_CHAPTERS[6]}
          progress={progress}
          onNavigateChapter={scrollToChapter}
        />
      </main>
    </div>
  );
};

'use client';

import React, { useEffect } from 'react';
import { CinematicScrollMetrics } from '@/story/hooks/useCinematicProgress';
import { EnvironmentQualityConfig } from '@/story/hooks/useEnvironmentQuality';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import { SpaceBackdrop } from '@/story/environment/SpaceBackdrop';
import { Starfield } from '@/story/components/Starfield';

interface StoryEnvironmentProps {
  qualityConfig: EnvironmentQualityConfig;
  metricsRef: React.MutableRefObject<CinematicScrollMetrics>;
  markerOverlayRef?: React.RefObject<HTMLDivElement | null>;
  planetAnnotationsRef?: React.RefObject<HTMLDivElement | null>;
  researchAnnotationsRef?: React.RefObject<HTMLDivElement | null>;
  selectedPlanetId?: TechnologyPlanetPreset['id'] | null;
  onSelectPlanet?: (id: TechnologyPlanetPreset['id'] | null) => void;
  selectedProjectId?: ResearchProjectId | null;
  onSelectProject?: (id: ResearchProjectId | null) => void;
  onReady: () => void;
}

const StaticHorizonFallback: React.FC = () => (
  <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
    <Starfield />
    {/* Subtle CSS planetary silhouette & atmospheric rim for non-WebGL / reduced-motion fallback */}
    <div
      className="absolute left-1/2 -translate-x-1/2 rounded-full"
      style={{
        bottom: '-118vw',
        width: '140vw',
        height: '140vw',
        background:
          'radial-gradient(circle at 58% 6%, rgba(198, 156, 99, 0.22) 0%, rgba(100, 153, 201, 0.14) 12%, #050810 24%)',
        boxShadow:
          '0 -2px 48px rgba(100, 153, 201, 0.18), 0 -1px 18px rgba(198, 156, 99, 0.2)',
      }}
    />
  </div>
);

export const StoryEnvironment: React.FC<StoryEnvironmentProps> = ({
  qualityConfig,
  metricsRef,
  markerOverlayRef,
  planetAnnotationsRef,
  researchAnnotationsRef,
  selectedPlanetId,
  onSelectPlanet,
  selectedProjectId,
  onSelectProject,
  onReady,
}) => {
  const useStaticFallback =
    qualityConfig.quality === 'static' || !qualityConfig.webglAvailable;

  useEffect(() => {
    if (useStaticFallback) {
      onReady();
    }
  }, [useStaticFallback, onReady]);

  return (
    <>
      {useStaticFallback ? (
        <StaticHorizonFallback />
      ) : (
        <SpaceBackdrop
          quality={qualityConfig.quality}
          dpr={qualityConfig.dpr}
          distantStars={qualityConfig.distantStars}
          mediumStars={qualityConfig.mediumStars}
          foregroundParticles={qualityConfig.foregroundParticles}
          prefersReducedMotion={qualityConfig.prefersReducedMotion}
          metricsRef={metricsRef}
          markerOverlayRef={markerOverlayRef}
          planetAnnotationsRef={planetAnnotationsRef}
          researchAnnotationsRef={researchAnnotationsRef}
          selectedPlanetId={selectedPlanetId}
          onSelectPlanet={onSelectPlanet}
          selectedProjectId={selectedProjectId}
          onSelectProject={onSelectProject}
          onReady={onReady}
          onSlowFrame={qualityConfig.reportSlowFrame}
          onFallback={qualityConfig.forceStaticFallback}
        />
      )}

      {/* Subtle cinematic vignette */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(5, 8, 16, 0) 48%, rgba(5, 8, 16, 0.72) 100%)',
        }}
      />
    </>
  );
};

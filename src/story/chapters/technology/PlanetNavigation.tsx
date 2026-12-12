'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Orbit, ArrowDownRight } from 'lucide-react';
import {
  TECHNOLOGY_PLANETS,
  TechnologyPlanetPreset,
} from '@/story/config/technologyPlanetPresets';

interface PlanetNavigationProps {
  selectedPlanetId: TechnologyPlanetPreset['id'] | null;
  onSelectPlanet: (id: TechnologyPlanetPreset['id'] | null) => void;
  onContinueJourney: () => void;
}

export const PlanetNavigation: React.FC<PlanetNavigationProps> = ({
  selectedPlanetId,
  onSelectPlanet,
  onContinueJourney,
}) => {
  const currentIndex = selectedPlanetId
    ? TECHNOLOGY_PLANETS.findIndex((p) => p.id === selectedPlanetId)
    : -1;

  const handlePrev = () => {
    if (currentIndex <= 0) {
      onSelectPlanet(TECHNOLOGY_PLANETS[TECHNOLOGY_PLANETS.length - 1].id);
    } else {
      onSelectPlanet(TECHNOLOGY_PLANETS[currentIndex - 1].id);
    }
  };

  const handleNext = () => {
    if (currentIndex === -1 || currentIndex >= TECHNOLOGY_PLANETS.length - 1) {
      onSelectPlanet(TECHNOLOGY_PLANETS[0].id);
    } else {
      onSelectPlanet(TECHNOLOGY_PLANETS[currentIndex + 1].id);
    }
  };

  return (
    <div className="space-y-3" data-interactive-ui="true">
      <div
        role="tablist"
        aria-label="Technology system planets"
        className="grid grid-cols-2 sm:grid-cols-3 gap-2"
      >
        {TECHNOLOGY_PLANETS.map((planet) => {
          const isSelected = planet.id === selectedPlanetId;
          return (
            <button
              key={planet.id}
              id={`planet-tab-${planet.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`planet-panel-${planet.id}`}
              onClick={() => onSelectPlanet(planet.id)}
              className={`text-left px-3 py-2 rounded border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] ${
                isSelected
                  ? 'bg-[#142238]/90 border-[#C69C63]/65 text-[#E7ECF4]'
                  : 'bg-[#0B101B]/80 border-[#E7ECF4]/12 text-[#94A3B8] hover:text-[#E7ECF4] hover:border-[#6499C9]/45'
              }`}
            >
              <span className="block story-mono text-[10px] text-[#C69C63]">
                {planet.code} • {planet.name}
              </span>
              <span className="block text-[11px] truncate mt-0.5">
                {planet.domain}
              </span>
            </button>
          );
        })}
      </div>

      {/* Controls row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous planet"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E7ECF4]/14 bg-[#0B101B]/80 text-xs text-[#94A3B8] hover:text-[#E7ECF4] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next planet"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E7ECF4]/14 bg-[#0B101B]/80 text-xs text-[#94A3B8] hover:text-[#E7ECF4] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {selectedPlanetId && (
            <button
              type="button"
              onClick={() => onSelectPlanet(null)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#6499C9]/40 bg-[#142238]/70 text-xs text-[#E7ECF4] hover:border-[#6499C9] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6499C9]"
            >
              <Orbit className="w-3.5 h-3.5 text-[#6499C9]" />
              <span>System Overview</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onContinueJourney}
          className="inline-flex items-center gap-1 story-mono text-[10px] uppercase tracking-[0.16em] text-[#C69C63] hover:text-[#E7ECF4] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded px-1"
        >
          <span>Continue Journey</span>
          <ArrowDownRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

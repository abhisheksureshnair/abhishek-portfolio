'use client';

import React from 'react';
import {
  TECHNOLOGY_PLANETS,
  TechnologyPlanetPreset,
} from '@/story/config/technologyPlanetPresets';

interface PlanetDetailsProps {
  selectedPlanetId: TechnologyPlanetPreset['id'] | null;
}

export const PlanetDetails: React.FC<PlanetDetailsProps> = ({
  selectedPlanetId,
}) => {
  const planet =
    TECHNOLOGY_PLANETS.find((p) => p.id === selectedPlanetId) ??
    TECHNOLOGY_PLANETS[0];
  const isOverview = selectedPlanetId === null;

  return (
    <div
      role="tabpanel"
      id={`planet-panel-${planet.id}`}
      aria-labelledby={`planet-tab-${planet.id}`}
      aria-live="polite"
      className="pt-3 border-t border-[#E7ECF4]/10 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#C69C63]">
            {isOverview
              ? `SYSTEM OVERVIEW • SHOWING ${planet.name.toUpperCase()}`
              : `SELECTED PLANET — ${planet.name.toUpperCase()}`}
          </p>
          <h3 className="story-heading text-lg sm:text-xl font-semibold text-[#E7ECF4] mt-0.5">
            {planet.domain}
          </h3>
        </div>

        <span className="story-mono text-[10px] uppercase tracking-[0.14em] text-[#6499C9] border border-[#6499C9]/35 bg-[#142238]/60 px-2 py-0.5 rounded">
          {planet.experienceType}
        </span>
      </div>

      <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
        {planet.summary}
      </p>

      {/* Technologies */}
      <div className="flex flex-wrap gap-1.5">
        {planet.technologies.map((tech) => (
          <span
            key={tech}
            className="story-mono text-[11px] text-[#E7ECF4] bg-[#0B101B]/90 border border-[#E7ECF4]/14 px-2.5 py-1 rounded"
          >
            {tech}
          </span>
        ))}
      </div>

      {/* Verified Engineering Context */}
      <ul className="space-y-1.5">
        {planet.verifiedContext.map((line) => (
          <li
            key={line}
            className="flex items-start gap-2 text-xs text-[#E7ECF4]/85 leading-relaxed"
          >
            <span
              className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#C69C63] shrink-0"
              aria-hidden="true"
            />
            <span>{line}</span>
          </li>
        ))}
      </ul>

      {/* Related Projects */}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
        <span className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#94A3B8]">
          Verified Builds:
        </span>
        {planet.relatedProjects.map((proj) => (
          <span
            key={proj}
            className="text-[#6499C9] bg-[#142238]/55 px-2 py-0.5 rounded"
          >
            {proj}
          </span>
        ))}
      </div>
    </div>
  );
};

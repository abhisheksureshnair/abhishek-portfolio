'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Compass, ArrowRight } from 'lucide-react';
import {
  RESEARCH_PROJECTS,
  ResearchProjectId,
} from '@/story/config/researchProjectPresets';

interface ProjectNavigationProps {
  selectedProjectId: ResearchProjectId | null;
  onSelectProject: (id: ResearchProjectId | null) => void;
  onContinueJourney: () => void;
}

export const ProjectNavigation: React.FC<ProjectNavigationProps> = ({
  selectedProjectId,
  onSelectProject,
  onContinueJourney,
}) => {
  const currentIdx = selectedProjectId
    ? RESEARCH_PROJECTS.findIndex((p) => p.id === selectedProjectId)
    : -1;

  const handleStep = (delta: -1 | 1) => {
    if (currentIdx === -1) {
      onSelectProject(
        delta > 0
          ? RESEARCH_PROJECTS[0].id
          : RESEARCH_PROJECTS[RESEARCH_PROJECTS.length - 1].id
      );
      return;
    }
    const nextIdx =
      (currentIdx + delta + RESEARCH_PROJECTS.length) % RESEARCH_PROJECTS.length;
    onSelectProject(RESEARCH_PROJECTS[nextIdx].id);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#94A3B8]">
          RESEARCH ARCHIVE — SELECT A MODULE OR CLICK IN 3D
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Previous project module"
            className="p-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B]/80 text-[#94A3B8] hover:text-[#E7ECF4] hover:border-[#6499C9]/45 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Next project module"
            className="p-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B]/80 text-[#94A3B8] hover:text-[#E7ECF4] hover:border-[#6499C9]/45 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {selectedProjectId && (
            <button
              type="button"
              onClick={() => onSelectProject(null)}
              className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.16em] text-[#6499C9] hover:text-[#E7ECF4] px-2 py-1 rounded border border-[#6499C9]/30 bg-[#142238]/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
            >
              <Compass className="w-3 h-3" />
              <span>Station Overview</span>
            </button>
          )}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="ORS-05 Research Modules"
        className="grid grid-cols-2 sm:grid-cols-3 gap-2"
      >
        {RESEARCH_PROJECTS.map((project) => {
          const isSelected = project.id === selectedProjectId;
          return (
            <button
              key={project.id}
              id={`research-tab-${project.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() =>
                onSelectProject(isSelected ? null : project.id)
              }
              className={`text-left px-3 py-2 rounded border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] ${
                isSelected
                  ? 'bg-[#142238]/90 border-[#C69C63]/65 text-[#E7ECF4]'
                  : 'bg-[#0B101B]/80 border-[#E7ECF4]/12 text-[#94A3B8] hover:text-[#E7ECF4] hover:border-[#6499C9]/40'
              }`}
            >
              <span className="block story-mono text-[9px] uppercase tracking-[0.16em] text-[#C69C63]">
                {project.moduleCode} • {project.year}
              </span>
              <span className="block text-xs font-medium mt-0.5 truncate">
                {project.shortTitle}
              </span>
            </button>
          );
        })}
      </div>

      <div className="pt-1 flex items-center justify-end">
        <button
          type="button"
          onClick={onContinueJourney}
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.18em] text-[#C69C63] hover:text-[#E7ECF4] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded px-1"
        >
          <span>Continue to Beyond the Known</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

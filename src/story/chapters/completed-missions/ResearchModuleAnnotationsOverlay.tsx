'use client';

import React from 'react';
import { RESEARCH_PROJECTS } from '@/story/config/researchProjectPresets';

interface ResearchModuleAnnotationsOverlayProps {
  overlayRef: React.RefObject<HTMLDivElement | null>;
}

export const ResearchModuleAnnotationsOverlay: React.FC<
  ResearchModuleAnnotationsOverlayProps
> = ({ overlayRef }) => {
  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-300"
      style={{ opacity: 0 }}
    >
      {RESEARCH_PROJECTS.map((project) => (
        <div
          key={project.id}
          data-selected="false"
          className="absolute top-0 left-0 -translate-x-1/2 -translate-y-full pb-2 select-none"
          style={{ opacity: 0 }}
        >
          <div className="px-2 py-1 rounded bg-[#050810]/80 border border-[#6499C9]/30 backdrop-blur-[2px] whitespace-nowrap">
            <p className="story-mono text-[9px] uppercase tracking-[0.18em] text-[#C69C63]">
              {project.moduleCode} • {project.shortTitle}
            </p>
            <p className="text-[10px] text-[#E7ECF4]/85">{project.classification}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

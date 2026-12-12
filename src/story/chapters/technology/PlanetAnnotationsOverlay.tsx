'use client';

import React from 'react';
import { TECHNOLOGY_PLANETS } from '@/story/config/technologyPlanetPresets';

interface PlanetAnnotationsOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export const PlanetAnnotationsOverlay: React.FC<PlanetAnnotationsOverlayProps> = ({
  containerRef,
}) => {
  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="hidden lg:block fixed inset-0 z-20 pointer-events-none opacity-0 transition-opacity duration-300"
    >
      {TECHNOLOGY_PLANETS.map((planet) => (
        <div
          key={planet.id}
          data-planet-annotation={planet.id}
          data-selected="false"
          className="fixed top-0 left-0 opacity-0 will-change-transform transition-opacity duration-200"
          style={{ transform: 'translate3d(-999px, -999px, 0)' }}
        >
          <div className="-translate-x-1/2 -translate-y-8 flex flex-col items-center">
            <div className="bg-[#050810]/80 border border-[#E7ECF4]/18 px-2 py-1 rounded text-center">
              <p className="story-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E7ECF4]">
                {planet.name}
              </p>
              <p className="story-mono text-[9px] text-[#6499C9] whitespace-nowrap">
                {planet.domain}
              </p>
            </div>
            <span className="h-2.5 w-px bg-[#C69C63]/60" />
          </div>
        </div>
      ))}
    </div>
  );
};

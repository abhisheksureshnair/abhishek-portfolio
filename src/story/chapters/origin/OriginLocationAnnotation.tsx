'use client';

import React from 'react';
import { ORIGIN_COORDINATES } from '@/story/environment/earth/EarthGeography';

interface OriginLocationAnnotationProps {
  overlayRef: React.RefObject<HTMLDivElement | null>;
}

export const OriginLocationAnnotation: React.FC<OriginLocationAnnotationProps> = ({
  overlayRef,
}) => {
  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      data-occluded="true"
      className="fixed top-0 left-0 z-20 pointer-events-none opacity-0 transition-opacity duration-200 will-change-transform"
      style={{ transform: 'translate3d(-999px, -999px, 0)' }}
    >
      <div className="relative -translate-x-1.5 -translate-y-1.5 flex items-start gap-2.5">
        {/* Orbital surface beacon dot */}
        <span className="relative flex h-3 w-3 shrink-0 mt-0.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-[#C69C63]/40" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#C69C63] ring-2 ring-[#050810]" />
        </span>

        {/* Hairline connector + restrained annotation */}
        <div className="flex items-start gap-2">
          <span className="mt-1.5 h-px w-6 bg-[#C69C63]/70 hidden sm:block" />
          <div className="bg-[#050810]/80 border border-[#C69C63]/35 px-2.5 py-1.5 rounded">
            <p className="story-mono text-[9px] uppercase tracking-[0.22em] text-[#C69C63]">
              {ORIGIN_COORDINATES.label}
            </p>
            <p className="story-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#E7ECF4] mt-0.5 whitespace-nowrap">
              {ORIGIN_COORDINATES.region}
            </p>
            <p className="story-mono text-[9px] text-[#6499C9] mt-0.5">
              {ORIGIN_COORDINATES.lat.toFixed(2)}° N •{' '}
              {ORIGIN_COORDINATES.lon.toFixed(2)}° E
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

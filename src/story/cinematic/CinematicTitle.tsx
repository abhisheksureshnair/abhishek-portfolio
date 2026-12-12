'use client';

import React from 'react';
import { PERSONAL_INFO } from '@/data/portfolioData';

export const CinematicTitle: React.FC = () => {
  return (
    <div data-protected-region="true" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="story-mono text-xs uppercase tracking-[0.24em] text-[#C69C63]">
          MISSION 001 — BEYOND THE HORIZON
        </span>
        <span className="h-px w-8 bg-[#C69C63]/40" aria-hidden="true" />
        <span className="story-mono text-xs uppercase tracking-[0.18em] text-[#6499C9]">
          CH 01 • THE LAUNCH
        </span>
      </div>

      <h1
        id="chapter-heading-launch"
        className="story-heading text-[clamp(2.75rem,5.2vw,5.75rem)] font-bold text-[#E7ECF4] leading-[1.02] tracking-tight"
      >
        BEYOND THE HORIZON
      </h1>

      <div className="pt-2 space-y-2">
        <p className="story-heading text-[clamp(1.25rem,1.6vw,1.65rem)] font-semibold tracking-wide text-[#C69C63]">
          {PERSONAL_INFO.name.toUpperCase()}
        </p>
        <p className="text-[clamp(1.05rem,1.25vw,1.25rem)] text-[#E7ECF4]/95 font-medium">
          {PERSONAL_INFO.title} — Full Stack &amp; Mobile Applications
        </p>
        <p className="text-[clamp(0.95rem,1.05vw,1.0625rem)] text-[#B8C4D4] max-w-xl leading-[1.6]">
          Building technology. Exploring possibilities.
        </p>
      </div>
    </div>
  );
};

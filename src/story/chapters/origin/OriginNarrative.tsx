'use client';

import React from 'react';
import { MapPin } from 'lucide-react';
import { PERSONAL_INFO } from '@/data/portfolioData';
import { ORIGIN_COORDINATES } from '@/story/environment/earth/EarthGeography';

export const OriginNarrative: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-2 story-mono text-[10px] uppercase tracking-[0.2em] text-[#C69C63]">
        <MapPin className="w-3.5 h-3.5 shrink-0" />
        <span>{ORIGIN_COORDINATES.region}</span>
      </div>

      <h3 className="story-heading text-xl sm:text-2xl font-semibold text-[#E7ECF4] leading-snug">
        {PERSONAL_INFO.bioHeadline}
      </h3>

      <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
        {PERSONAL_INFO.bioStory}
      </p>
    </div>
  );
};

'use client';

import React from 'react';
import { Briefcase } from 'lucide-react';
import {
  INNSPARK_EMPLOYMENT,
  PERSONAL_INFO,
  PROFESSIONAL_EXPERIENCE_DATA,
} from '@/data/portfolioData';

export const MissionControlNarrative: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="story-mono text-[10px] uppercase tracking-[0.22em] text-[#C69C63]">
          ORBITAL COMMAND STATION — OCS-03
        </span>
        <span className="text-[#94A3B8]" aria-hidden="true">
          •
        </span>
        <span className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#6499C9]">
          MISSION ARCHIVE ACCESS
        </span>
      </div>

      <div className="border-l-2 border-[#C69C63]/50 pl-4 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Briefcase className="w-3.5 h-3.5 text-[#C69C63] shrink-0" />
          <span className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#C69C63]">
            {INNSPARK_EMPLOYMENT.status}
          </span>
          <span className="text-[#94A3B8]" aria-hidden="true">
            •
          </span>
          <span className="story-mono text-[10px] uppercase tracking-[0.14em] text-[#6499C9]">
            {INNSPARK_EMPLOYMENT.period}
          </span>
        </div>

        <h3 className="story-heading text-xl sm:text-2xl font-bold text-[#E7ECF4]">
          {INNSPARK_EMPLOYMENT.officialTitle}
        </h3>
        <p className="text-sm text-[#E7ECF4]/85">
          {INNSPARK_EMPLOYMENT.company} — {PROFESSIONAL_EXPERIENCE_DATA.location}
        </p>
        <p className="story-mono text-[11px] text-[#94A3B8]">
          {PERSONAL_INFO.experienceStatement}
        </p>
      </div>

      <p className="text-sm text-[#94A3B8] leading-relaxed">
        {PROFESSIONAL_EXPERIENCE_DATA.description}
      </p>
    </div>
  );
};

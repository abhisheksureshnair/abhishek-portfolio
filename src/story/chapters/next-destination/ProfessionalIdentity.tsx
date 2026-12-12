'use client';

import React from 'react';
import { PERSONAL_INFO } from '@/data/portfolioData';

export const ProfessionalIdentity: React.FC = () => {
  return (
    <div className="border-t border-[#E7ECF4]/12 pt-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#6499C9]">
            EXPLORER &amp; ENGINEER
          </p>
          <h3 className="story-heading text-xl sm:text-2xl font-bold text-[#E7ECF4] mt-0.5">
            {PERSONAL_INFO.name}
          </h3>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Software Developer — Full Stack &amp; Mobile Engineering •{' '}
            {PERSONAL_INFO.location}
          </p>
        </div>
        <span className="story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded border text-[#C69C63] border-[#C69C63]/35 bg-[#C69C63]/10">
          3+ Years Production Exp.
        </span>
      </div>

      <p className="text-xs text-[#94A3B8] leading-relaxed">
        Established production engineering across React.js, React Native,
        Flutter, Node.js, and real-time systems — alongside ongoing study and
        personal experimentation in Python, Machine Learning, RAG, and Agentic
        AI.
      </p>
    </div>
  );
};

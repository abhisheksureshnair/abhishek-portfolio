'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  AI_RESEARCH_DOMAINS,
  AIResearchDomainId,
} from '@/story/config/aiResearchPresets';

interface ResearchNavigationProps {
  selectedId: AIResearchDomainId;
  onSelect: (id: AIResearchDomainId) => void;
  onContinueJourney: () => void;
}

export const ResearchNavigation: React.FC<ResearchNavigationProps> = ({
  selectedId,
  onSelect,
  onContinueJourney,
}) => {
  return (
    <div className="space-y-3">
      <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#94A3B8]">
        ANM-06 RESEARCH OBSERVATORY — SELECT DOMAIN
      </p>

      <div
        role="tablist"
        aria-label="AI and Python Research Domains"
        className="grid grid-cols-2 sm:grid-cols-3 gap-2"
      >
        {AI_RESEARCH_DOMAINS.map((domain) => {
          const isSelected = domain.id === selectedId;
          return (
            <button
              key={domain.id}
              id={`ai-research-tab-${domain.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelect(domain.id)}
              className={`text-left px-3 py-2 rounded border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] ${
                isSelected
                  ? 'bg-[#142238]/90 border-[#C69C63]/65 text-[#E7ECF4]'
                  : 'bg-[#0B101B]/80 border-[#E7ECF4]/12 text-[#94A3B8] hover:text-[#E7ECF4] hover:border-[#6499C9]/40'
              }`}
            >
              <span className="block story-mono text-[9px] uppercase tracking-[0.16em] text-[#C69C63]">
                {domain.code}
              </span>
              <span className="block text-xs font-medium mt-0.5 truncate">
                {domain.shortTitle}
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
          <span>Continue to Next Destination</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

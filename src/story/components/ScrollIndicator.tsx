'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';

interface ScrollIndicatorProps {
  label?: string;
  onClick?: () => void;
}

export const ScrollIndicator: React.FC<ScrollIndicatorProps> = ({
  label = 'Scroll to begin',
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex flex-col items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded-md px-3 py-2"
      aria-label={label}
    >
      <span className="story-mono text-[11px] uppercase tracking-[0.26em] text-[#94A3B8] group-hover:text-[#E7ECF4] transition-colors">
        {label}
      </span>
      <span className="relative h-10 w-px overflow-hidden bg-[#E7ECF4]/15">
        <span className="story-scroll-beam absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-transparent via-[#C69C63] to-transparent" />
      </span>
      <ChevronDown className="w-4 h-4 text-[#C69C63] transition-transform duration-300 group-hover:translate-y-0.5" />
    </button>
  );
};

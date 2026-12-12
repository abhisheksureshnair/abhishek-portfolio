'use client';

import React from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { ResearchProjectLink } from '@/story/config/researchProjectPresets';

interface ProjectEvidenceLinksProps {
  links: ResearchProjectLink[];
  confidentialNotice?: string;
}

export const ProjectEvidenceLinks: React.FC<ProjectEvidenceLinksProps> = ({
  links,
  confidentialNotice,
}) => {
  return (
    <div className="space-y-2.5">
      {links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {links.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-3 py-1.5 rounded border border-[#C69C63]/45 bg-[#142238]/75 text-[#E7ECF4] hover:border-[#C69C63] hover:text-[#C69C63] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
            >
              <span>{link.label}</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}

      {confidentialNotice && (
        <p className="flex items-start gap-2 text-xs text-[#94A3B8] bg-[#0B101B]/75 border border-[#E7ECF4]/10 rounded px-3 py-2">
          <Lock className="w-3.5 h-3.5 text-[#6499C9] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{confidentialNotice}</span>
        </p>
      )}
    </div>
  );
};

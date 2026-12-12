'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';

interface ProjectArchitectureProps {
  nodes: string[];
}

export const ProjectArchitecture: React.FC<ProjectArchitectureProps> = ({
  nodes,
}) => {
  if (nodes.length === 0) return null;

  return (
    <div>
      <p className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#6499C9] mb-2">
        SYSTEM ARCHITECTURE PIPELINE
      </p>
      <div
        role="list"
        aria-label="Project architecture pipeline"
        className="flex flex-wrap items-center gap-1.5"
      >
        {nodes.map((node, idx) => (
          <React.Fragment key={node}>
            <span
              role="listitem"
              className="story-mono text-[10px] text-[#E7ECF4] bg-[#0B101B] border border-[#6499C9]/30 px-2.5 py-1 rounded"
            >
              {node}
            </span>
            {idx < nodes.length - 1 && (
              <ArrowRight
                className="w-3 h-3 text-[#C69C63] shrink-0"
                aria-hidden="true"
              />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

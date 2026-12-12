'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X, FileText } from 'lucide-react';

export interface ProjectScreenshot {
  src: string;
  alt: string;
  caption?: string;
}

interface ProjectMediaGalleryProps {
  projectTitle: string;
  screenshots?: ProjectScreenshot[];
  highlights: string[];
}

export const ProjectMediaGallery: React.FC<ProjectMediaGalleryProps> = ({
  projectTitle,
  screenshots = [],
  highlights,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (screenshots.length === 0) {
    return (
      <div className="rounded-lg border border-[#E7ECF4]/10 bg-[#0B101B]/70 p-3.5 space-y-2">
        <div className="flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-[#6499C9]" aria-hidden="true" />
          <span className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#6499C9]">
            VERIFIED ENGINEERING EVIDENCE
          </span>
        </div>
        <ul className="space-y-1.5">
          {highlights.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 text-xs text-[#E7ECF4]/85 leading-relaxed"
            >
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#C69C63] shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const current = screenshots[activeIndex] ?? screenshots[0];

  return (
    <div className="space-y-2">
      <div className="relative rounded-lg overflow-hidden border border-[#E7ECF4]/15 bg-[#050810]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.src}
          alt={current.alt || `${projectTitle} screenshot`}
          loading="lazy"
          className="w-full max-h-64 object-contain mx-auto"
        />
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label={`Enlarge ${projectTitle} screenshot`}
          className="absolute top-2 right-2 p-1.5 rounded bg-[#050810]/80 border border-[#E7ECF4]/20 text-[#E7ECF4] hover:border-[#C69C63] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {screenshots.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveIndex(
                (i) => (i - 1 + screenshots.length) % screenshots.length
              )
            }
            aria-label="Previous screenshot"
            className="p-1.5 rounded border border-[#E7ECF4]/15 text-[#94A3B8] hover:text-[#E7ECF4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="story-mono text-[10px] text-[#94A3B8]">
            {activeIndex + 1} / {screenshots.length}
          </span>
          <button
            type="button"
            onClick={() => setActiveIndex((i) => (i + 1) % screenshots.length)}
            aria-label="Next screenshot"
            className="p-1.5 rounded border border-[#E7ECF4]/15 text-[#94A3B8] hover:text-[#E7ECF4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${projectTitle} enlarged screenshot`}
          className="fixed inset-0 z-50 bg-[#050810]/92 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close enlarged screenshot"
            className="absolute top-4 right-4 p-2 rounded border border-[#E7ECF4]/20 bg-[#0B101B] text-[#E7ECF4] hover:border-[#C69C63] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            <X className="w-4 h-4" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.src}
            alt={current.alt || `${projectTitle} enlarged screenshot`}
            className="max-w-full max-h-[85vh] object-contain rounded-lg border border-[#E7ECF4]/15"
          />
        </div>
      )}
    </div>
  );
};

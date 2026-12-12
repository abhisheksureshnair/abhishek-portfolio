'use client';

import React from 'react';
import Link from 'next/link';
import { RotateCcw, LayoutGrid, Compass, GitBranch } from 'lucide-react';
import { StoryChapterId } from '@/story/types/story.types';

interface JourneyCompletionProps {
  progress: number;
  onReturnToLaunch: (id: StoryChapterId) => void;
}

export const JourneyCompletion: React.FC<JourneyCompletionProps> = ({
  progress,
  onReturnToLaunch,
}) => {
  const pct = Math.min(Math.max(Math.round(progress * 100), 0), 100);
  const isComplete = pct >= 95;

  return (
    <div className="border-t border-[#E7ECF4]/12 pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#C69C63]">
          {isComplete ? 'JOURNEY COMPLETE • 7 DESTINATIONS EXPLORED' : 'APPROACHING FINAL HORIZON'}
        </p>
        <span className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#6499C9]">
          {pct}% JOURNEY PROGRESS
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onReturnToLaunch('launch')}
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-3 py-1.5 rounded border border-[#C69C63]/45 bg-[#142238]/75 text-[#E7ECF4] hover:border-[#C69C63] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Return to Launch</span>
        </button>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-3 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4] transition-colors"
        >
          <LayoutGrid className="w-3 h-3" />
          <span>Classic View</span>
        </Link>

        <Link
          href="/world"
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-3 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4] transition-colors"
        >
          <Compass className="w-3 h-3" />
          <span>3D Developer Universe</span>
        </Link>

        <Link
          href="/github-universe"
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-3 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4] transition-colors"
        >
          <GitBranch className="w-3 h-3" />
          <span>GitHub Universe</span>
        </Link>
      </div>
    </div>
  );
};

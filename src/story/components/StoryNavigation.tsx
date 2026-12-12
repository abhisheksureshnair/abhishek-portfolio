'use client';

import React, { useState } from 'react';
import { Compass, GitBranch, LayoutGrid, Menu, X } from 'lucide-react';
import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import { getAdjacentDestinations } from '@/story/environment/destinations/DestinationRegistry';
import { StoryChapterId, StoryChapterMeta } from '@/story/types/story.types';
import { useExperienceTransition } from '@/components/ExperienceTransition';

interface StoryNavigationProps {
  activeChapter: StoryChapterMeta;
  onSelectChapter: (chapterId: StoryChapterId) => void;
}

export const StoryNavigation: React.FC<StoryNavigationProps> = ({
  activeChapter,
  onSelectChapter,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { navigateWithTransition } = useExperienceTransition();
  const { previous, current, next } = getAdjacentDestinations(activeChapter.id);

  const handleChapterClick = (chapterId: StoryChapterId) => {
    setMobileMenuOpen(false);
    onSelectChapter(chapterId);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 border-b border-[#E7ECF4]/10 bg-[#050810]/95">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        {/* Brand & Mission Title */}
        <button
          type="button"
          onClick={() => handleChapterClick('launch')}
          className="flex items-center gap-3 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded-md px-1 py-1 shrink-0"
        >
          <span className="story-mono text-xs font-semibold tracking-[0.22em] text-[#C69C63] border border-[#C69C63]/40 px-2 py-1 rounded">
            ASN
          </span>
          <span className="hidden sm:flex flex-col min-w-0">
            <span className="story-heading text-sm font-semibold text-[#E7ECF4] tracking-tight whitespace-nowrap">
              Beyond the Horizon
            </span>
            <span className="story-mono text-[10px] text-[#94A3B8] uppercase tracking-[0.14em] truncate max-w-[220px]">
              {activeChapter.code} • {current.name}
            </span>
          </span>
        </button>

        {/* Desktop Chapter Links */}
        <nav aria-label="Story chapters" className="hidden xl:flex items-center gap-1">
          {STORY_CHAPTERS.map((chapter) => {
            const isActive = chapter.id === activeChapter.id;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => handleChapterClick(chapter.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`story-mono text-[11px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] ${
                  isActive
                    ? 'text-[#E7ECF4] bg-[#142238] border border-[#C69C63]/40'
                    : 'text-[#94A3B8] hover:text-[#E7ECF4] border border-transparent'
                }`}
              >
                {chapter.navLabel}
              </button>
            );
          })}
        </nav>

        {/* Portfolio View Switcher + Mobile Drawer Trigger */}
        <div className="flex items-center gap-2">
          <div
            className="hidden md:flex items-center gap-1.5 border border-[#E7ECF4]/10 bg-[#0B101B] rounded-md p-1"
            role="group"
            aria-label="Portfolio view switcher"
          >
            <button
              type="button"
              onClick={() => navigateWithTransition('/', 'classic-enter')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs text-[#94A3B8] hover:text-[#E7ECF4] hover:bg-[#142238] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Classic</span>
            </button>
            <button
              type="button"
              onClick={() => navigateWithTransition('/world', 'world-enter')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs text-[#E7ECF4] bg-[#142238] border border-[#6499C9]/35 hover:border-[#6499C9] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6499C9]"
            >
              <Compass className="w-3.5 h-3.5 text-[#6499C9] shrink-0" />
              <span>3D World</span>
            </button>
            <button
              type="button"
              onClick={() => navigateWithTransition('/github-universe', 'story-enter')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs text-[#94A3B8] hover:text-[#E7ECF4] hover:bg-[#142238] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span>GitHub</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="xl:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#E7ECF4]/15 bg-[#0B101B] text-[#E7ECF4] hover:border-[#C69C63]/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#E7ECF4]/10 bg-[#050810]/95 px-4 sm:px-6 py-5 space-y-5">
          <div className="flex items-center justify-between gap-2 text-[10px] story-mono uppercase tracking-[0.16em] text-[#94A3B8] border-b border-[#E7ECF4]/10 pb-3">
            <span>{previous ? `← ${previous.name}` : 'Origin'}</span>
            <span className="text-[#C69C63]">{current.name}</span>
            <span>{next ? `${next.name} →` : 'Arrival'}</span>
          </div>
          <div>
            <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#94A3B8] mb-2.5">
              Mission Chapters
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STORY_CHAPTERS.map((chapter) => {
                const isActive = chapter.id === activeChapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => handleChapterClick(chapter.id)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex items-center justify-between px-3 py-2.5 rounded border text-left transition-colors ${
                      isActive
                        ? 'bg-[#142238] border-[#C69C63]/50 text-[#E7ECF4]'
                        : 'bg-[#0B101B] border-[#E7ECF4]/10 text-[#94A3B8] hover:text-[#E7ECF4]'
                    }`}
                  >
                    <span className="text-xs font-medium">{chapter.title}</span>
                    <span className="story-mono text-[10px] text-[#C69C63]">
                      {chapter.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7ECF4]/10">
            <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#94A3B8] mb-2.5">
              Switch Portfolio View
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigateWithTransition('/', 'classic-enter');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-xs text-[#E7ECF4]"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Classic View
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigateWithTransition('/world', 'world-enter');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#6499C9]/40 bg-[#142238] text-xs text-[#E7ECF4]"
              >
                <Compass className="w-3.5 h-3.5 text-[#6499C9]" />
                3D Developer Universe
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigateWithTransition('/github-universe', 'story-enter');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-xs text-[#E7ECF4]"
              >
                <GitBranch className="w-3.5 h-3.5" />
                GitHub Universe
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ChevronDown, Compass, FileText, Mail } from 'lucide-react';
import { INNSPARK_EMPLOYMENT, PERSONAL_INFO } from '@/data/portfolioData';
import { KINGDOM_CHAPTERS } from '../config/kingdomConfig';
import { storyStore } from '../state/storyStore';

interface StoryOverlaysProps {
  activeChapter: number | null;
  sceneReady: boolean;
  introComplete: boolean;
  onJumpToChapter: (progress: number) => void;
}

export const StoryOverlays: React.FC<StoryOverlaysProps> = ({
  activeChapter,
  sceneReady,
  introComplete,
  onJumpToChapter,
}) => {
  const chapter = activeChapter !== null ? (KINGDOM_CHAPTERS[activeChapter] ?? null) : null;
  const progressBarRef = useRef<HTMLDivElement>(null);

  // Update the ultra-thin hairline progress bar directly via DOM (zero React re-render)
  useEffect(() => {
    return storyStore.subscribeProgress((p) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      }
    });
  }, []);

  const alignClasses =
    !chapter || chapter.align === 'center'
      ? 'items-center text-center mx-auto max-w-2xl'
      : chapter.id === 'knowledge'
      ? 'items-start text-left mr-auto max-w-[22rem]'
      : chapter.align === 'right'
      ? 'items-end text-right ml-auto max-w-md'
      : 'items-start text-left mr-auto max-w-md';

  const isOpening = activeChapter === 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Hairline Golden Journey Progress */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-white/15">
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-gradient-to-r from-[#f4d799] via-[#e5b55f] to-[#fff1cf]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Minimal Editorial Top Bar (No Game HUD) */}
      <header className="flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-6">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1a2230]/45 hover:bg-[#1a2230]/70 border border-white/25 text-white text-[11px] font-mono uppercase tracking-[0.18em] backdrop-blur-md transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#f3d28b]" />
          <span>Portfolio</span>
        </Link>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline px-3 py-1.5 rounded-full bg-[#1a2230]/45 border border-white/20 backdrop-blur-md text-[10px] font-mono uppercase tracking-[0.24em] text-white/95">
            The Floating Kingdom
          </span>
          <Link
            href="/world"
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a2230]/45 hover:bg-[#1a2230]/70 border border-white/25 text-white text-[11px] font-mono uppercase tracking-[0.14em] backdrop-blur-md transition-colors"
            title="Switch to Interactive 3D World"
          >
            <Compass className="w-3.5 h-3.5 text-[#9ee0ea]" />
            <span className="hidden sm:inline">3D World</span>
          </Link>
        </div>
      </header>

      {/* Active Chapter Editorial Typography (no boxy cards; waits for intro reveal on Ch 01) */}
      <main
        className={`relative flex-1 flex px-6 sm:px-12 lg:px-16 ${
          isOpening ? 'items-end pb-10 sm:pb-12' : 'items-center pb-12'
        }`}
      >
        <AnimatePresence mode="wait">
          {chapter && (!isOpening || introComplete) && (
            <motion.section
              key={chapter.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className={`w-full flex flex-col gap-3 ${
                isOpening ? 'items-start text-left mr-auto max-w-2xl' : alignClasses
              }`}
              style={{ textShadow: '0 2px 24px rgba(10, 16, 28, 0.68)' }}
            >
              {isOpening ? (
                <div className="relative flex flex-col items-start text-left gap-2 py-2.5 px-4 -ml-4 rounded-2xl bg-gradient-to-r from-[#0d1422]/45 via-[#0d1422]/20 to-transparent">
                  <motion.span
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.05 }}
                    className="text-[11px] font-mono uppercase tracking-[0.38em] text-[#ffe8b8]"
                  >
                    Chapter 01 &middot; The Awakening
                  </motion.span>
                  <motion.h1
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.65, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="text-4xl sm:text-6xl font-semibold tracking-[0.06em] text-white leading-[1.04]"
                  >
                    {chapter.title}
                  </motion.h1>
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.28 }}
                    className="text-sm sm:text-base font-light tracking-[0.22em] uppercase text-[#fff1d0]"
                  >
                    {chapter.subtitle}
                  </motion.p>
                  {chapter.detailTags && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.5, delay: 0.38 }}
                      className="text-[11px] font-mono tracking-[0.16em] text-white/90"
                    >
                      {chapter.detailTags.join(' \u2022 ')}
                    </motion.p>
                  )}
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.55, delay: 0.48 }}
                    className="mt-1 max-w-md text-xs sm:text-sm italic font-light text-white/90"
                  >
                    &ldquo;{chapter.description}&rdquo;
                  </motion.p>
                </div>
              ) : (
                <div className="relative w-full min-w-0 py-3">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-[10px] font-mono uppercase tracking-[0.32em] text-[#f3d28b]">
                      Chapter {chapter.code}
                    </span>
                    <span className="h-px w-8 bg-[#f3d28b]/60" />
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                    {chapter.title}
                  </h2>
                  <p className="mt-1.5 max-w-full break-words [overflow-wrap:anywhere] text-[11px] font-mono uppercase tracking-[0.12em] leading-relaxed text-[#e5eefb]">
                    {chapter.id === 'experience' ? (
                      <>
                        <span className="block">{INNSPARK_EMPLOYMENT.company}</span>
                        <span className="block">{` \u2022 ${INNSPARK_EMPLOYMENT.shortPeriod}`}</span>
                      </>
                    ) : (
                      chapter.subtitle
                    )}
                  </p>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-white/95 mt-3 max-w-md">
                    {chapter.description}
                  </p>
                  {chapter.detailTags && chapter.detailTags.length > 0 && (
                    <div
                      className={`flex flex-wrap gap-2 mt-4 ${
                        chapter.align === 'center'
                          ? 'justify-center'
                          : chapter.align === 'right'
                          ? 'justify-end'
                          : 'justify-start'
                      }`}
                    >
                      {chapter.detailTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2.5 py-0.5 rounded-full bg-[#0e1726]/45 border border-white/25 backdrop-blur-sm text-[10px] font-mono tracking-wider text-[#fff2d4]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {chapter.id === 'horizon' && (
                    <div className="pointer-events-auto flex flex-wrap justify-center gap-2.5 mt-5 pt-4 border-t border-white/20">
                      <a
                        href={`mailto:${PERSONAL_INFO.email}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#e5b55f] hover:bg-[#f3d28b] text-[#1a1610] text-xs font-mono font-bold uppercase tracking-wider transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Email Me
                      </a>
                      <a
                        href={PERSONAL_INFO.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0e1726]/55 hover:bg-[#0e1726]/80 border border-white/25 text-white text-xs font-mono uppercase tracking-wider transition-colors"
                      >
                        GitHub
                      </a>
                      <a
                        href={PERSONAL_INFO.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0e1726]/55 hover:bg-[#0e1726]/80 border border-white/25 text-white text-xs font-mono uppercase tracking-wider transition-colors"
                      >
                        LinkedIn
                      </a>
                      <a
                        href={PERSONAL_INFO.resumePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0e1726]/55 hover:bg-[#0e1726]/80 border border-white/25 text-white text-xs font-mono uppercase tracking-wider transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#f3d28b]" />
                        Resume
                      </a>
                    </div>
                  )}
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>

        {/* Keyboard-accessible Right-Edge Chapter Navigation Rail (frosted pill for sun contrast) */}
        <nav
          aria-label="Story Chapters"
          className="pointer-events-auto hidden md:flex fixed right-5 top-1/2 -translate-y-1/2 flex-col items-end gap-3 px-2 py-3 rounded-full bg-[#1a2230]/35 border border-white/15 backdrop-blur-md"
        >
          {KINGDOM_CHAPTERS.map((ch) => {
            const active = ch.index === activeChapter;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onJumpToChapter(ch.focusProgress)}
                aria-label={`Jump to Chapter ${ch.code}: ${ch.title}`}
                aria-current={active ? 'step' : undefined}
                className="group flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f3d28b] rounded-full py-0.5 pl-2 pr-0.5"
              >
                <span
                  className={`text-[10px] font-mono uppercase tracking-[0.18em] transition-opacity duration-300 drop-shadow ${
                    active ? 'opacity-100 text-[#fff3d6]' : 'opacity-0 group-hover:opacity-85 text-white'
                  }`}
                >
                  {ch.code}
                </span>
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    active
                      ? 'w-2.5 h-2.5 bg-[#f3d28b] shadow-[0_0_12px_rgba(243,210,139,0.9)]'
                      : 'w-1.5 h-1.5 bg-white/55 group-hover:bg-white'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </main>

      {/* Subtle Scroll Cue or Skip Intro */}
      <footer className="flex items-center justify-center pb-6 sm:pb-8">
        <AnimatePresence mode="wait">
          {sceneReady && !introComplete && (
            <motion.button
              key="skip-intro"
              type="button"
              onClick={() => storyStore.skipIntro()}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="pointer-events-auto px-4 py-1.5 rounded-full bg-[#101828]/50 hover:bg-[#101828]/75 border border-white/25 backdrop-blur-md text-[10px] font-mono uppercase tracking-[0.24em] text-[#fff1d0] transition-colors"
            >
              Skip Intro
            </motion.button>
          )}
          {isOpening && introComplete && (
            <motion.button
              key="scroll-cue"
              type="button"
              onClick={() => onJumpToChapter(0.07)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              className="pointer-events-auto flex flex-col items-center gap-1 text-white/90 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f3d28b] rounded-lg px-3 py-1"
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.28em] drop-shadow">
                Scroll to Enter Gateway
              </span>
              <ChevronDown className="w-4 h-4 text-[#f3d28b] animate-bounce" />
            </motion.button>
          )}
        </AnimatePresence>
      </footer>

      {/* Soft Opening Loading Veil */}
      <AnimatePresence>
        {!sceneReady && (
          <motion.div
            key="kingdom-loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-gradient-to-b from-[#2f5b8c] via-[#7ba9cf] to-[#e9c89d] text-white"
          >
            <span className="text-[11px] font-mono uppercase tracking-[0.34em] text-[#fff1d0] mb-3">
              The Floating Kingdom
            </span>
            <p className="text-sm font-light tracking-[0.14em] text-white/90">
              Parting the clouds&hellip;
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

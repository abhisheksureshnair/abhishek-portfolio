'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { PERSONAL_INFO } from '@/data/portfolioData';

const INTRO_SESSION_KEY = 'bth_mission_intro_seen_v1';

interface MissionLoadingScreenProps {
  environmentReady: boolean;
  onComplete: () => void;
}

type LoadingPhase = 'initializing' | 'environment' | 'ready' | 'exiting' | 'done';

export const MissionLoadingScreen: React.FC<MissionLoadingScreenProps> = ({
  environmentReady,
  onComplete,
}) => {
  const [phase, setPhase] = useState<LoadingPhase>('initializing');
  const [fontsLoaded, setFontsLoaded] = useState(false);

  const finishSequence = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage access errors in restricted browsing modes
    }
    setPhase('done');
    onComplete();
  }, [onComplete]);

  // Check sessionStorage & reduced-motion on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
    } catch {
      alreadySeen = false;
    }

    if (reducedMotion || alreadySeen) {
      const immediateTimer = window.setTimeout(() => finishSequence(), 0);
      return () => window.clearTimeout(immediateTimer);
    }

    // Measure actual font readiness (with safety fallback so slow connections never block)
    let cancelled = false;
    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) setFontsLoaded(true);
    }, 900);

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) {
          window.clearTimeout(safetyTimer);
          setFontsLoaded(true);
        }
      });
    } else {
      const noFontsTimer = window.setTimeout(() => {
        if (!cancelled) setFontsLoaded(true);
      }, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(safetyTimer);
        window.clearTimeout(noFontsTimer);
      };
    }

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
    };
  }, [finishSequence]);

  // Advance phases based on real readiness (fonts + environment)
  useEffect(() => {
    if (phase === 'done' || phase === 'exiting') return;

    if (phase === 'initializing' && fontsLoaded) {
      const t = window.setTimeout(() => setPhase('environment'), 260);
      return () => window.clearTimeout(t);
    }

    if (phase === 'environment' && environmentReady) {
      const t = window.setTimeout(() => setPhase('ready'), 360);
      return () => window.clearTimeout(t);
    }

    if (phase === 'ready') {
      const t = window.setTimeout(() => setPhase('exiting'), 520);
      return () => window.clearTimeout(t);
    }
  }, [phase, fontsLoaded, environmentReady]);

  // Complete exit fade
  useEffect(() => {
    if (phase !== 'exiting') return;
    const t = window.setTimeout(() => {
      finishSequence();
    }, 480);
    return () => window.clearTimeout(t);
  }, [phase, finishSequence]);

  // Allow Escape key to skip
  useEffect(() => {
    if (phase === 'done') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishSequence();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, finishSequence]);

  if (phase === 'done') return null;

  const statusText =
    phase === 'initializing'
      ? 'NAVIGATION SYSTEMS INITIALIZING'
      : phase === 'environment'
        ? 'CALIBRATING DEEP SPACE HORIZON'
        : 'READY FOR LAUNCH';

  const completedSteps =
    (fontsLoaded ? 1 : 0) + (environmentReady ? 1 : 0) + (phase === 'ready' || phase === 'exiting' ? 1 : 0);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Mission initialization sequence"
      className={`fixed inset-0 z-50 bg-[#050810] text-[#E7ECF4] flex flex-col items-center justify-center px-6 transition-opacity duration-500 ${
        phase === 'exiting' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle distant star specks */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(1px 1px at 18% 24%, rgba(231,236,244,0.65), transparent), radial-gradient(1px 1px at 72% 31%, rgba(100,153,201,0.7), transparent), radial-gradient(1px 1px at 44% 78%, rgba(198,156,99,0.6), transparent), radial-gradient(1px 1px at 85% 68%, rgba(231,236,244,0.5), transparent)',
        }}
      />

      <div className="relative z-10 max-w-md w-full space-y-6">
        <div className="space-y-2 border-l-2 border-[#C69C63]/60 pl-4">
          <p className="story-mono text-[11px] uppercase tracking-[0.24em] text-[#C69C63]">
            MISSION: BEYOND THE HORIZON
          </p>
          <p className="story-mono text-[11px] uppercase tracking-[0.2em] text-[#E7ECF4]">
            EXPLORER: {PERSONAL_INFO.name.toUpperCase()}
          </p>
          <p className="story-mono text-[11px] uppercase tracking-[0.2em] text-[#6499C9]">
            STATUS: {statusText}
          </p>
        </div>

        {/* Real 3-stage initialization indicator */}
        <div className="grid grid-cols-3 gap-2" aria-hidden="true">
          {[0, 1, 2].map((step) => (
            <div
              key={step}
              className="h-[2px] rounded-full bg-[#E7ECF4]/12 overflow-hidden"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  completedSteps > step ? 'w-full bg-[#C69C63]' : 'w-0 bg-[#C69C63]'
                }`}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#94A3B8]">
            SYS {completedSteps}/3 ONLINE
          </span>
          <button
            type="button"
            onClick={finishSequence}
            className="story-mono text-[11px] uppercase tracking-[0.18em] text-[#94A3B8] hover:text-[#E7ECF4] border border-[#E7ECF4]/15 hover:border-[#C69C63]/50 px-3 py-1.5 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            Skip Sequence
          </button>
        </div>
      </div>
    </div>
  );
};

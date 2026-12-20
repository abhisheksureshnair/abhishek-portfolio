'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Compass, Sparkles } from 'lucide-react';

export type TransitionVariant = 'world-enter' | 'classic-enter';

interface TransitionState {
  active: boolean;
  phase: 'idle' | 'entering' | 'revealing';
  variant: TransitionVariant;
  targetPath: string | null;
}

interface ExperienceTransitionContextValue {
  navigateWithTransition: (href: string, variant?: TransitionVariant) => void;
  isTransitioning: boolean;
}

const ExperienceTransitionContext = createContext<ExperienceTransitionContextValue>({
  navigateWithTransition: () => {},
  isTransitioning: false,
});

export const useExperienceTransition = () => useContext(ExperienceTransitionContext);

export const ExperienceTransitionProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [state, setState] = useState<TransitionState>({
    active: false,
    phase: 'idle',
    variant: 'classic-enter',
    targetPath: null,
  });

  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const clearTimers = useCallback(() => {
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    navTimerRef.current = null;
    revealTimerRef.current = null;
    safetyTimerRef.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // When pathname matches the target route, reveal the new page smoothly
  useEffect(() => {
    if (!state.active || !state.targetPath) return;
    const normalizedTarget = state.targetPath.split('?')[0];
    if (pathname === normalizedTarget) {
      if (safetyTimerRef.current) {
        clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
      const holdMs = prefersReducedMotion ? 20 : 120;
      const fadeMs = prefersReducedMotion ? 100 : 320;
      revealTimerRef.current = setTimeout(() => {
        setState((prev) => ({ ...prev, phase: 'revealing' }));
        revealTimerRef.current = setTimeout(() => {
          setState({
            active: false,
            phase: 'idle',
            variant: 'classic-enter',
            targetPath: null,
          });
        }, fadeMs);
      }, holdMs);
    }
  }, [pathname, state.active, state.targetPath, prefersReducedMotion]);

  const navigateWithTransition = useCallback(
    (href: string, variant: TransitionVariant = 'classic-enter') => {
      const normalizedTarget = href.split('?')[0];
      if (pathname === normalizedTarget) {
        router.push(href);
        return;
      }

      clearTimers();

      if (prefersReducedMotion) {
        router.push(href);
        return;
      }

      setState({
        active: true,
        phase: 'entering',
        variant,
        targetPath: href,
      });

      const enterDuration = variant === 'world-enter' ? 320 : 240;

      navTimerRef.current = setTimeout(() => {
        router.push(href);
      }, enterDuration);

      // Safety fallback in case route change doesn't trigger pathname update
      safetyTimerRef.current = setTimeout(() => {
        setState({
          active: false,
          phase: 'idle',
          variant: 'classic-enter',
          targetPath: null,
        });
      }, 4500);
    },
    [pathname, router, clearTimers, prefersReducedMotion]
  );

  const isWorldEnter = state.variant === 'world-enter';

  return (
    <ExperienceTransitionContext.Provider
      value={{
        navigateWithTransition,
        isTransitioning: state.active,
      }}
    >
      {children}

      {state.active && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity ease-out ${
            prefersReducedMotion ? 'duration-100' : 'duration-300'
          } ${
            state.phase === 'revealing'
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100 pointer-events-auto'
          } ${
            isWorldEnter
              ? 'bg-[#030509]'
              : 'bg-[#030508]'
          }`}
        >
          {/* Ambient radial glow */}
          <div
            className={`absolute inset-0 pointer-events-none ${
              isWorldEnter
                ? 'bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.16)_0%,rgba(3,5,9,0.96)_68%)]'
                : 'bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.12)_0%,rgba(3,5,8,0.96)_68%)]'
            }`}
          />

          <div className="relative z-10 flex flex-col items-center gap-3 text-center px-6">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center backdrop-blur-md ${
                isWorldEnter
                  ? 'bg-cyan-950/50 border-cyan-400/40 text-cyan-300 shadow-[0_0_30px_rgba(6,182,212,0.3)]'
                  : 'bg-indigo-950/50 border-indigo-400/40 text-indigo-300 shadow-[0_0_30px_rgba(99,102,241,0.25)]'
              }`}
            >
              {isWorldEnter ? (
                <Compass className="w-6 h-6 animate-spin" style={{ animationDuration: '3s' }} />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </div>

            <span
              className={`text-[11px] font-mono font-bold uppercase tracking-[0.22em] ${
                isWorldEnter
                  ? 'text-cyan-300'
                  : 'text-indigo-300'
              }`}
            >
              {isWorldEnter
                ? 'Initializing 3D Developer Universe'
                : 'Returning to Classic Portfolio'}
            </span>
          </div>
        </div>
      )}
    </ExperienceTransitionContext.Provider>
  );
};

'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Lenis from 'lenis';
import { STORY_SCROLL_VH } from './config/kingdomConfig';
import { storyStore } from './state/storyStore';
import { StoryOverlays } from './components/StoryOverlays';
import { StoryPerfHud } from './components/StoryPerfHud';
import { StoryErrorBoundary, StoryStaticFallback } from './components/StoryErrorBoundary';
import type { QualityTier } from './types/kingdom.types';

const FloatingKingdomCanvas = dynamic(
  () => import('./FloatingKingdomCanvas').then((m) => m.FloatingKingdomCanvas),
  { ssr: false }
);

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function detectInitialQuality(): QualityTier {
  if (typeof window === 'undefined') return 'high';
  const width = window.innerWidth;
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (width < 640 || (isTouch && (cores <= 4 || memory <= 4))) return 'low';
  if (width < 1024 || isTouch || memory <= 4) return 'medium';
  return 'high';
}

export const FloatingKingdomClient: React.FC = () => {
  const [activeChapter, setActiveChapter] = useState<number | null>(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [quality, setQuality] = useState<QualityTier>('high');
  const lenisRef = useRef<Lenis | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
    storyStore.reset();

    const syncEnvironment = () => {
      setWebglAvailable(detectWebGLSupport());
      setQuality(detectInitialQuality());
    };
    const initTimer = window.setTimeout(syncEnvironment, 0);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    storyStore.setReducedMotion(mq.matches);
    const onMotionChange = (e: MediaQueryListEvent) => {
      storyStore.setReducedMotion(e.matches);
    };
    mq.addEventListener('change', onMotionChange);

    const onResize = () => {
      setQuality(detectInitialQuality());
    };
    window.addEventListener('resize', onResize, { passive: true });

    // Discrete chapter, intro, & readiness subscriptions only (never per-frame React state)
    const unsubChapter = storyStore.subscribeChapter(setActiveChapter);
    const unsubReady = storyStore.subscribeReady(setSceneReady);
    const unsubIntro = storyStore.subscribeIntroComplete(setIntroComplete);

    // Sync normalized scroll progress [0, 1]
    const updateScrollProgress = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = window.scrollY / maxScroll;
      storyStore.setProgress(p);
    };

    // Single smooth-scroll loop with Lenis (disabled when reduced-motion is preferred)
    if (!mq.matches) {
      const lenis = new Lenis({
        duration: 1.35,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 0.9,
        touchMultiplier: 1.4,
      });
      lenis.scrollTo(0, { immediate: true });
      lenisRef.current = lenis;
      lenis.on('scroll', () => {
        updateScrollProgress();
      });

      const tick = (time: number) => {
        lenis.raf(time);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } else {
      window.addEventListener('scroll', updateScrollProgress, { passive: true });
    }

    storyStore.setProgress(0);

    return () => {
      window.clearTimeout(initTimer);
      mq.removeEventListener('change', onMotionChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', updateScrollProgress);
      unsubChapter();
      unsubReady();
      unsubIntro();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
      }
      storyStore.reset();
    };
  }, []);

  const handleJumpToChapter = useCallback((progress: number) => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const targetY = Math.round(maxScroll * Math.max(0, Math.min(1, progress)));
    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetY, { duration: 1.4 });
    } else {
      window.scrollTo({ top: targetY, behavior: 'auto' });
    }
  }, []);

  if (!webglAvailable) {
    return (
      <StoryStaticFallback reason="WebGL is unavailable in this browser. Showing the accessible story edition." />
    );
  }

  return (
    <StoryErrorBoundary>
      <div className="relative w-full bg-[#315d8f]">
        {/* Fixed Full-Viewport 3D WebGL Canvas */}
        <div className="fixed inset-0 z-0">
          <FloatingKingdomCanvas quality={quality} />
        </div>

        {/* Fixed Minimal Editorial Story UI */}
        <StoryOverlays
          activeChapter={activeChapter}
          sceneReady={sceneReady}
          introComplete={introComplete}
          onJumpToChapter={handleJumpToChapter}
        />

        {/* Development-Only Performance Telemetry HUD */}
        <StoryPerfHud />

        {/* Scrollable Journey Track driving normalized progress [0, 1] */}
        <div
          aria-hidden="true"
          style={{ height: `${STORY_SCROLL_VH}vh` }}
          className="relative z-10 w-full pointer-events-none"
        />
      </div>
    </StoryErrorBoundary>
  );
};

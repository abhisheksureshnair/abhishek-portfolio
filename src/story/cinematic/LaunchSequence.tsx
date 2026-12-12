'use client';

import React, { useEffect, useRef } from 'react';
import { CinematicScrollMetrics } from '@/story/hooks/useCinematicProgress';

interface LaunchSequenceProps {
  metricsRef: React.MutableRefObject<CinematicScrollMetrics>;
  revealed: boolean;
  children: React.ReactNode;
}

export const LaunchSequence: React.FC<LaunchSequenceProps> = ({
  metricsRef,
  revealed,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId: number | null = null;
    let lastP = -1;

    const syncTransform = () => {
      rafId = null;
      const node = containerRef.current;
      if (!node) return;

      const p = metricsRef.current.launchProgress;
      if (Math.abs(p - lastP) < 0.002) return;
      lastP = p;

      const opacity = Math.max(0, 1 - p * 1.15);
      const translateY = p * -42;
      node.style.opacity = opacity.toFixed(3);
      node.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0)`;
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncTransform);
    };

    syncTransform();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [metricsRef]);

  return (
    <div
      ref={containerRef}
      className={`transition-opacity duration-700 will-change-transform ${
        revealed ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {children}
    </div>
  );
};

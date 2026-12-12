'use client';

import { useCallback, useEffect, useState } from 'react';

export type EnvironmentQuality = 'high' | 'medium' | 'low' | 'static';

export interface EnvironmentQualityConfig {
  quality: EnvironmentQuality;
  dpr: number;
  distantStars: number;
  mediumStars: number;
  foregroundParticles: number;
  enableShaders: boolean;
  prefersReducedMotion: boolean;
  webglAvailable: boolean;
  reportSlowFrame: () => void;
  forceStaticFallback: () => void;
}

function detectWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

const QUALITY_CAPS: Record<
  EnvironmentQuality,
  { dpr: number; distantStars: number; mediumStars: number; foregroundParticles: number; enableShaders: boolean }
> = {
  high: {
    dpr: 1.75,
    distantStars: 1600,
    mediumStars: 520,
    foregroundParticles: 110,
    enableShaders: true,
  },
  medium: {
    dpr: 1.35,
    distantStars: 950,
    mediumStars: 320,
    foregroundParticles: 65,
    enableShaders: true,
  },
  low: {
    dpr: 1.0,
    distantStars: 500,
    mediumStars: 160,
    foregroundParticles: 30,
    enableShaders: true,
  },
  static: {
    dpr: 1.0,
    distantStars: 0,
    mediumStars: 0,
    foregroundParticles: 0,
    enableShaders: false,
  },
};

export function useEnvironmentQuality(): EnvironmentQualityConfig {
  const [quality, setQuality] = useState<EnvironmentQuality>('static');
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hasWebGL = detectWebGL();

    const computeInitialQuality = (reduced: boolean): EnvironmentQuality => {
      if (reduced || !hasWebGL) return 'static';
      const width = window.innerWidth;
      const cores = navigator.hardwareConcurrency || 4;
      if (width < 768 || cores <= 2) return 'low';
      if (width < 1280 || cores <= 4) return 'medium';
      return 'high';
    };

    const rafId = window.requestAnimationFrame(() => {
      setPrefersReducedMotion(mq.matches);
      setWebglAvailable(hasWebGL);
      setQuality(computeInitialQuality(mq.matches));
    });

    const handleMotionChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
      setQuality(computeInitialQuality(e.matches));
    };

    mq.addEventListener('change', handleMotionChange);
    return () => {
      window.cancelAnimationFrame(rafId);
      mq.removeEventListener('change', handleMotionChange);
    };
  }, []);

  const reportSlowFrame = useCallback(() => {
    setQuality((prev) => {
      if (prev === 'high') return 'medium';
      if (prev === 'medium') return 'low';
      return prev;
    });
  }, []);

  const forceStaticFallback = useCallback(() => {
    setWebglAvailable(false);
    setQuality('static');
  }, []);

  const caps = QUALITY_CAPS[quality];

  return {
    quality,
    dpr: caps.dpr,
    distantStars: caps.distantStars,
    mediumStars: caps.mediumStars,
    foregroundParticles: caps.foregroundParticles,
    enableShaders: caps.enableShaders,
    prefersReducedMotion,
    webglAvailable,
    reportSlowFrame,
    forceStaticFallback,
  };
}

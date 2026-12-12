'use client';

import React, { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  driftY: number;
  color: string;
}

const STAR_COLORS = ['#E7ECF4', '#E7ECF4', '#E7ECF4', '#6499C9', '#C69C63'];

export const Starfield: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;
    let rafId: number | null = null;
    let isHidden = document.hidden;
    let stars: Star[] = [];
    let width = 0;
    let height = 0;

    const buildStars = (w: number, h: number) => {
      const area = w * h;
      const count = Math.min(180, Math.max(65, Math.floor(area / 12000)));
      stars = Array.from({ length: count }, (_, idx) => {
        const depth = Math.random();
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          radius: 0.45 + depth * 1.15,
          alpha: 0.22 + depth * 0.65,
          twinkleSpeed: 0.0005 + Math.random() * 0.0014,
          twinklePhase: Math.random() * Math.PI * 2,
          driftY: 0.03 + depth * 0.09,
          color: STAR_COLORS[idx % STAR_COLORS.length],
        };
      });
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars(width, height);
    };

    const renderFrame = (time: number, animate: boolean) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        if (animate) {
          star.y -= star.driftY;
          if (star.y < -2) {
            star.y = height + 2;
            star.x = Math.random() * width;
          }
        }

        const twinkle = animate
          ? 0.72 + 0.28 * Math.sin(time * star.twinkleSpeed + star.twinklePhase)
          : 1;

        ctx.globalAlpha = star.alpha * twinkle;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      if (isHidden || prefersReducedMotion) {
        rafId = null;
        return;
      }
      renderFrame(time, true);
      rafId = window.requestAnimationFrame(loop);
    };

    const startOrRenderStatic = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (prefersReducedMotion) {
        renderFrame(0, false);
      } else if (!isHidden) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const handleVisibilityChange = () => {
      isHidden = document.hidden;
      startOrRenderStatic();
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      startOrRenderStatic();
    };

    const handleResize = () => {
      resize();
      if (prefersReducedMotion) {
        renderFrame(0, false);
      }
    };

    resize();
    startOrRenderStatic();

    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
};

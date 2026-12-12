'use client';

import { useEffect, useRef } from 'react';
import { STORY_CHAPTERS } from '@/story/config/storyChapters';
import {
  ChapterLayoutMetric,
  mapLayoutToCanonicalProgress,
} from '@/story/cinematic/JourneyProgressMapper';
import { StoryChapterId } from '@/story/types/story.types';

export interface CinematicScrollMetrics {
  /** Canonical chapter-aware journey progress (0..1) */
  totalProgress: number;
  /** Raw document scroll progress (0..1) */
  rawProgress: number;
  /** Normalized progress within the opening Launch chapter (0..1) */
  launchProgress: number;
  /** Chapter-local progress [0..1] for Chapter 04 (Technology System) */
  technologyLocalProgress: number;
  /** Chapter-local progress [0..1] for Chapter 05 (Completed Missions) */
  researchLocalProgress: number;
  /** Chapter-local progress [0..1] for Chapter 06 (Beyond the Known) */
  beyondLocalProgress: number;
  /** Chapter-local progress [0..1] for Chapter 07 (The Next Destination) */
  contactLocalProgress: number;
  /** Active chapter id */
  activeChapterId: StoryChapterId;
}

/**
 * Provides a mutable ref updated on passive scroll via requestAnimationFrame
 * and cached chapter section bounds via ResizeObserver so 60fps WebGL uniforms
 * and camera trajectories stay synchronized without per-frame DOM reads.
 */
export function useCinematicProgress(activeChapterId: StoryChapterId) {
  const metricsRef = useRef<CinematicScrollMetrics>({
    totalProgress: 0,
    rawProgress: 0,
    launchProgress: 0,
    technologyLocalProgress: 0,
    researchLocalProgress: 0,
    beyondLocalProgress: 0,
    contactLocalProgress: 0,
    activeChapterId,
  });

  useEffect(() => {
    metricsRef.current.activeChapterId = activeChapterId;
  }, [activeChapterId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId: number | null = null;
    let cachedSections: ChapterLayoutMetric[] = [];
    let cachedMaxScroll = 1;

    const measureLayout = () => {
      const vh = Math.max(window.innerHeight, 1);
      cachedMaxScroll = Math.max(document.documentElement.scrollHeight - vh, 1);
      cachedSections = STORY_CHAPTERS.map((ch) => {
        const el = document.getElementById(`chapter-${ch.id}`);
        if (!el) return { id: ch.id, top: 0, height: vh };
        const rect = el.getBoundingClientRect();
        return {
          id: ch.id,
          top: rect.top + window.scrollY,
          height: Math.max(rect.height, 1),
        };
      });
    };

    const update = () => {
      rafId = null;
      if (cachedSections.length === 0) {
        measureLayout();
      }
      const scrollY = window.scrollY;
      const vh = Math.max(window.innerHeight, 1);
      const mapped = mapLayoutToCanonicalProgress(
        scrollY,
        vh,
        cachedMaxScroll,
        cachedSections
      );

      metricsRef.current.totalProgress = mapped.canonicalProgress;
      metricsRef.current.rawProgress = mapped.rawProgress;
      metricsRef.current.launchProgress = Math.min(Math.max(scrollY / (vh * 0.9), 0), 1);
      metricsRef.current.technologyLocalProgress =
        mapped.chapterLocalProgress.technology ?? 0;
      metricsRef.current.researchLocalProgress =
        mapped.chapterLocalProgress['completed-missions'] ?? 0;
      metricsRef.current.beyondLocalProgress = mapped.chapterLocalProgress.beyond ?? 0;
      metricsRef.current.contactLocalProgress = mapped.chapterLocalProgress.contact ?? 0;
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(update);
    };

    const onResize = () => {
      measureLayout();
      onScroll();
    };

    measureLayout();
    update();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize);
      STORY_CHAPTERS.forEach((ch) => {
        const el = document.getElementById(`chapter-${ch.id}`);
        if (el) resizeObserver?.observe(el);
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return metricsRef;
}

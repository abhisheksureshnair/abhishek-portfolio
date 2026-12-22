'use client';

import React, { useEffect, useState } from 'react';
import { storyStore } from '../state/storyStore';
import type { StoryPerformanceStats } from '../types/kingdom.types';

/**
 * Development-only WebGL performance diagnostics HUD (or enabled via ?perf=1).
 * Reads real renderer telemetry from storyStore.getPerfStats() at 1 Hz.
 */
export const StoryPerfHud: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [stats, setStats] = useState<StoryPerformanceStats>(() => storyStore.getPerfStats());

  useEffect(() => {
    const isDev = process.env.NODE_ENV === 'development';
    const hasQuery = typeof window !== 'undefined' && window.location.search.includes('perf=1');
    if (!isDev && !hasQuery) return;
    const initTimer = window.setTimeout(() => setVisible(true), 0);

    const timer = window.setInterval(() => {
      setStats({ ...storyStore.getPerfStats() });
    }, 500);

    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
    };
  }, []);

  if (!visible) return null;

  const frameMs = stats.fps > 0 ? (1000 / stats.fps).toFixed(1) : '—';

  return (
    <aside
      aria-label="Story Performance Diagnostics"
      className="pointer-events-none fixed bottom-4 left-16 z-30 rounded-lg bg-[#0d1422]/75 border border-white/15 backdrop-blur-md px-3 py-2 text-[10px] font-mono text-white/90 leading-relaxed shadow-lg"
    >
      <div className="text-[#f3d28b] uppercase tracking-widest mb-0.5">Perf Telemetry</div>
      <div>
        FPS: <span className="text-white font-semibold">{stats.fps}</span> ({frameMs} ms)
      </div>
      <div>
        Draw calls: <span className="text-white font-semibold">{stats.drawCalls}</span> | Tris:{' '}
        <span className="text-white font-semibold">{stats.triangles.toLocaleString()}</span>
      </div>
      <div>
        Geoms: {stats.geometries} | Tex: {stats.textures}
      </div>
    </aside>
  );
};

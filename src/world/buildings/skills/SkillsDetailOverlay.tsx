'use client';

import React from 'react';
import { X, ArrowLeft, Code2, Smartphone, Server, Cpu } from 'lucide-react';
import { SKILLS_TOWER_METADATA } from './skillsMetadata';
import { useWorldStore, worldStore } from '../../stores/worldStore';
import { FrontendLabOverlay } from './FrontendLabOverlay';
import { MobileLabOverlay } from './MobileLabOverlay';
import { BackendLabOverlay } from './BackendLabOverlay';
import { AILabOverlay } from './AILabOverlay';

export const SkillsDetailOverlay: React.FC = () => {
  const activeBuilding = useWorldStore((s) => s.activeInteriorBuilding);
  const hqInteriorPhase = useWorldStore((s) => s.hqInteriorPhase);
  const expandedId = useWorldStore((s) => s.hqExpandedPanel);

  if (activeBuilding !== 'skills' || hqInteriorPhase !== 'inside' || !expandedId) {
    return null;
  }

  if (expandedId === 'skills:frontend') {
    return <FrontendLabOverlay />;
  }
  if (expandedId === 'skills:mobile') {
    return <MobileLabOverlay />;
  }
  if (expandedId === 'skills:backend') {
    return <BackendLabOverlay />;
  }
  if (expandedId === 'skills:ai') {
    return <AILabOverlay />;
  }

  const close = () => worldStore.getState().setHqExpandedPanel(null);

  const floorIdx =
    expandedId === 'skills:frontend'
      ? 1
      : expandedId === 'skills:mobile'
      ? 2
      : expandedId === 'skills:backend'
      ? 3
      : 8;

  const floorData =
    SKILLS_TOWER_METADATA.floors.find((f) => f.floorIndex === floorIdx) ||
    SKILLS_TOWER_METADATA.floors[1];

  const Icon =
    expandedId === 'skills:frontend'
      ? Code2
      : expandedId === 'skills:mobile'
      ? Smartphone
      : expandedId === 'skills:backend'
      ? Server
      : Cpu;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-md pointer-events-auto"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl bg-[#070b14]/95 border border-emerald-400/35 p-6 sm:p-8 shadow-2xl shadow-black/70 text-slate-100"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-widest uppercase text-emerald-400">
              <Icon className="w-4 h-4" />
              <span>{floorData.category} // {floorData.badge}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {floorData.department}
            </h2>
          </div>

          <button
            onClick={close}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Back to Exhibition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-5 space-y-4 text-sm text-zinc-300">
          <p className="leading-relaxed">{floorData.summary}</p>
          {expandedId === 'skills:ai' && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 font-mono">
              Note: Applied AI & Python skills reflect MCA AI specialization, independent builds (Echo Desktop AI), and ongoing learning alongside commercial software engineering experience.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
            {floorData.skills.map((skill) => (
              <div
                key={skill.name}
                className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white text-xs">{skill.name}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                    {skill.level}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug">
                  {skill.description}
                </p>
                <div className="text-[10px] font-mono text-cyan-300 pt-1">
                  Used in: {skill.projects.join(' • ')}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 flex justify-end">
          <button
            onClick={close}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-mono font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Exhibition [ESC / E]</span>
          </button>
        </div>
      </div>
    </div>
  );
};

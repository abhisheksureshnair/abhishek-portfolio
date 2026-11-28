'use client';

import React from 'react';
import { X, ArrowLeft, ExternalLink, Briefcase, Code2, Cpu, Sparkles } from 'lucide-react';
import {
  PERSONAL_INFO,
  ALL_PROJECTS,
  PROFESSIONAL_EXPERIENCE_DATA,
  INNSPARK_EMPLOYMENT,
  JOURNEY_TIMELINE,
} from '@/data/portfolioData';
import { useWorldStore, worldStore } from '../../stores/worldStore';

export const HQExhibitDetailOverlay: React.FC = () => {
  const hqInteriorPhase = useWorldStore((s) => s.hqInteriorPhase);
  const expandedId = useWorldStore((s) => s.hqExpandedPanel);

  if (hqInteriorPhase !== 'inside' || !expandedId) return null;

  const close = () => worldStore.getState().setHqExpandedPanel(null);

  const projectId = expandedId.startsWith('project:')
    ? expandedId.replace('project:', '')
    : null;
  const project = projectId ? ALL_PROJECTS.find((p) => p.id === projectId) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-md pointer-events-auto"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl bg-[#0a101d]/95 border border-cyan-400/35 p-6 sm:p-8 shadow-2xl shadow-black/70 text-slate-100"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-1">
            <div className="text-[11px] font-mono font-bold tracking-widest uppercase text-cyan-400">
              {expandedId === 'identity'
                ? 'Zone 01 // Identity Atrium'
                : project
                ? `Zone 02 // Projects Gallery — ${project.category}`
                : expandedId === 'journey'
                ? 'Zone 03 // Professional Journey'
                : 'Zone 04 // Technology Lab'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              {expandedId === 'identity'
                ? PERSONAL_INFO.name
                : project
                ? project.title
                : expandedId === 'journey'
                ? INNSPARK_EMPLOYMENT.company
                : 'Technology & Engineering Stack'}
            </h2>
          </div>

          <button
            onClick={close}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Back to Gallery"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Zone 1: Identity */}
        {expandedId === 'identity' && (
          <div className="py-5 space-y-4 text-sm text-zinc-300">
            <p className="text-cyan-300 font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>
                {PERSONAL_INFO.title} — {PERSONAL_INFO.subtitle}
              </span>
            </p>
            <p className="leading-relaxed">{PERSONAL_INFO.bioStory}</p>
            <div className="grid grid-cols-3 gap-3 pt-2 font-mono text-center">
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <div className="text-lg font-bold text-cyan-300">{PERSONAL_INFO.experienceYears}</div>
                <div className="text-[11px] text-zinc-400">Years Experience</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <div className="text-lg font-bold text-white">{ALL_PROJECTS.length}</div>
                <div className="text-[11px] text-zinc-400">Featured Builds</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <div className="text-lg font-bold text-amber-300">{PERSONAL_INFO.location}</div>
                <div className="text-[11px] text-zinc-400">Location</div>
              </div>
            </div>
          </div>
        )}

        {/* Zone 2: Project Detail */}
        {project && (
          <div className="py-5 space-y-4 text-sm text-zinc-300">
            <p className="text-cyan-200 font-medium">{project.subtitle}</p>
            <p className="leading-relaxed">{project.description}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {project.technologies.map((tech) => (
                <span
                  key={tech}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-400/30 text-cyan-200 text-xs font-mono"
                >
                  {tech}
                </span>
              ))}
            </div>
            {(project.liveUrl || project.githubUrl) && (
              <div className="flex flex-wrap gap-3 pt-2">
                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-mono font-bold"
                  >
                    <span>Live Demo</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {project.githubUrl && (
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-200 text-xs font-mono font-bold"
                  >
                    <span>GitHub Repository</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* Zone 3: Professional Journey */}
        {expandedId === 'journey' && (
          <div className="py-5 space-y-4 text-sm text-zinc-300">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30">
              <div className="flex items-center gap-2 font-semibold text-amber-200">
                <Briefcase className="w-4 h-4" />
                <span>{INNSPARK_EMPLOYMENT.officialTitle}</span>
              </div>
              <span className="text-xs font-mono text-amber-300">
                {INNSPARK_EMPLOYMENT.period} ({INNSPARK_EMPLOYMENT.status})
              </span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">
              {PROFESSIONAL_EXPERIENCE_DATA.description}
            </p>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {JOURNEY_TIMELINE.map((item) => (
                <div
                  key={`${item.period}-${item.title}`}
                  className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-white text-xs">{item.title}</div>
                    <div className="text-[11px] text-zinc-400">{item.organization}</div>
                  </div>
                  <span className="text-[11px] font-mono text-cyan-300 shrink-0">
                    {item.period}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Zone 4: Technology Lab */}
        {expandedId === 'tech_lab' && (
          <div className="py-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              { title: 'Frontend', icon: Code2, items: ['React.js', 'JavaScript', 'HTML', 'CSS'] },
              { title: 'Mobile', icon: Sparkles, items: ['React Native', 'Flutter'] },
              { title: 'Backend', icon: Cpu, items: ['Node.js', 'REST APIs'] },
              { title: 'AI & Learning', icon: Sparkles, items: ['Python', 'AI / LLM Integration'] },
            ].map((group) => (
              <div
                key={group.title}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2"
              >
                <div className="font-mono font-bold text-cyan-300 uppercase tracking-wider">
                  {group.title}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-400/25 text-slate-200 font-mono"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4 border-t border-white/10 flex justify-end">
          <button
            onClick={close}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-mono font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Gallery [ESC / E]</span>
          </button>
        </div>
      </div>
    </div>
  );
};

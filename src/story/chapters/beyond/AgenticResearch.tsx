'use client';

import React, { useState } from 'react';
import { Play, RotateCcw, StepForward } from 'lucide-react';
import {
  AGENT_RESEARCH_TASKS,
  runDeterministicAgentWorkflow,
} from '@/story/research/agentWorkflow';

export const AgenticResearch: React.FC = () => {
  const [taskId, setTaskId] = useState(AGENT_RESEARCH_TASKS[0].id);
  const steps = runDeterministicAgentWorkflow(taskId);
  const [visibleCount, setVisibleCount] = useState(steps.length);

  return (
    <div className="space-y-3">
      <p className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#6499C9]">
        DETERMINISTIC STATE-MACHINE WORKFLOW (SIMULATED LOCAL TOOLS)
      </p>

      <div className="flex flex-wrap gap-1.5">
        {AGENT_RESEARCH_TASKS.map((task) => {
          const active = task.id === taskId;
          return (
            <button
              key={task.id}
              type="button"
              onClick={() => {
                setTaskId(task.id);
                setVisibleCount(steps.length);
              }}
              className={`story-mono text-[10px] px-2.5 py-1 rounded border transition-colors ${
                active
                  ? 'border-[#C69C63]/60 bg-[#142238]/85 text-[#E7ECF4]'
                  : 'border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]'
              }`}
            >
              {task.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setVisibleCount(steps.length)}
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded border border-[#C69C63]/50 bg-[#142238]/80 text-[#E7ECF4]"
        >
          <Play className="w-3 h-3" />
          <span>Run All</span>
        </button>
        <button
          type="button"
          onClick={() =>
            setVisibleCount((c) => (c >= steps.length ? 1 : c + 1))
          }
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]"
        >
          <StepForward className="w-3 h-3" />
          <span>Step ({Math.min(visibleCount, steps.length)}/{steps.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTaskId(AGENT_RESEARCH_TASKS[0].id);
            setVisibleCount(1);
          }}
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
      </div>

      <div className="space-y-1.5" aria-live="polite">
        {steps.slice(0, visibleCount).map((step) => (
          <div
            key={`${taskId}-${step.index}`}
            className="rounded border border-[#E7ECF4]/12 bg-[#0B101B]/80 px-3 py-2 text-xs space-y-0.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="story-mono text-[10px] uppercase tracking-[0.14em] text-[#C69C63]">
                {step.index + 1}. {step.phase}
              </span>
              {step.toolName && (
                <span className="story-mono text-[10px] text-[#6499C9]">
                  tool: {step.toolName}
                </span>
              )}
            </div>
            <p className="text-[#E7ECF4]/90 leading-relaxed">{step.output}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

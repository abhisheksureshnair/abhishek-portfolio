'use client';

import React, { useState } from 'react';
import { Play, RotateCcw, StepForward } from 'lucide-react';
import {
  PYTHON_PIPELINE_PRESETS,
  runPythonPipelineSimulation,
} from '@/story/research/pythonPipeline';

export const PythonResearch: React.FC = () => {
  const [inputJson, setInputJson] = useState(PYTHON_PIPELINE_PRESETS[0].json);
  const [visibleSteps, setVisibleSteps] = useState(5);

  const result = runPythonPipelineSimulation(inputJson);

  const handleReset = () => {
    setInputJson(PYTHON_PIPELINE_PRESETS[0].json);
    setVisibleSteps(5);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#6499C9]">
          BROWSER SIMULATION OF PYTHON / FASTAPI VALIDATION PIPELINE
        </p>
        <div className="flex items-center gap-1.5">
          {PYTHON_PIPELINE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setInputJson(preset.json);
                setVisibleSteps(5);
              }}
              className="story-mono text-[10px] px-2 py-1 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="story-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
          JSON Payload Input
        </span>
        <textarea
          value={inputJson}
          onChange={(e) => setInputJson(e.target.value)}
          rows={4}
          className="mt-1 w-full rounded bg-[#0B101B] border border-[#E7ECF4]/15 p-2.5 story-mono text-xs text-[#E7ECF4] focus:outline-none focus:border-[#C69C63]"
        />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setVisibleSteps(5)}
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded border border-[#C69C63]/50 bg-[#142238]/80 text-[#E7ECF4]"
        >
          <Play className="w-3 h-3" />
          <span>Run Pipeline</span>
        </button>
        <button
          type="button"
          onClick={() =>
            setVisibleSteps((s) => (s >= result.steps.length ? 1 : s + 1))
          }
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]"
        >
          <StepForward className="w-3 h-3" />
          <span>Step ({Math.min(visibleSteps, result.steps.length)}/{result.steps.length})</span>
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
      </div>

      <div className="space-y-1.5" aria-live="polite">
        {result.steps.slice(0, visibleSteps).map((step) => (
          <div
            key={step.stage}
            className={`rounded border px-3 py-2 text-xs ${
              step.status === 'error'
                ? 'border-red-400/40 bg-red-950/30 text-red-200'
                : 'border-[#E7ECF4]/12 bg-[#0B101B]/80 text-[#E7ECF4]/90'
            }`}
          >
            <span className="story-mono text-[10px] uppercase tracking-[0.14em] text-[#C69C63] mr-2">
              {step.stage}:
            </span>
            <span>{step.detail}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

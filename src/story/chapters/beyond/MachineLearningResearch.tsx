'use client';

import React, { useState } from 'react';
import { RotateCcw, TrendingDown } from 'lucide-react';
import {
  createInitialNetworkParams,
  runForwardPass,
  runTrainStep,
} from '@/story/research/neuralNetwork';

export const MachineLearningResearch: React.FC = () => {
  const [x0, setX0] = useState(0.75);
  const [x1, setX1] = useState(0.35);
  const [target, setTarget] = useState(0.85);
  const [params, setParams] = useState(createInitialNetworkParams);
  const [lastLoss, setLastLoss] = useState<number | null>(null);
  const [stepCount, setStepCount] = useState(0);

  const forward = runForwardPass([x0, x1], params);

  const handleTrainStep = () => {
    const res = runTrainStep([x0, x1], target, params);
    setParams(res.params);
    setLastLoss(res.lossAfter);
    setStepCount((c) => c + 1);
  };

  const handleReset = () => {
    setX0(0.75);
    setX1(0.35);
    setTarget(0.85);
    setParams(createInitialNetworkParams());
    setLastLoss(null);
    setStepCount(0);
  };

  return (
    <div className="space-y-3">
      <p className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#6499C9]">
        EDUCATIONAL TOY NEURAL NETWORK (2 → 3 → 1 SIGMOID)
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block bg-[#0B101B] border border-[#E7ECF4]/12 rounded p-2.5">
          <span className="story-mono text-[10px] text-[#94A3B8] block">
            Input x₀ = {x0.toFixed(2)}
          </span>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.05}
            value={x0}
            onChange={(e) => setX0(Number(e.target.value))}
            className="w-full mt-1 accent-[#C69C63]"
          />
        </label>
        <label className="block bg-[#0B101B] border border-[#E7ECF4]/12 rounded p-2.5">
          <span className="story-mono text-[10px] text-[#94A3B8] block">
            Input x₁ = {x1.toFixed(2)}
          </span>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.05}
            value={x1}
            onChange={(e) => setX1(Number(e.target.value))}
            className="w-full mt-1 accent-[#C69C63]"
          />
        </label>
        <label className="block bg-[#0B101B] border border-[#E7ECF4]/12 rounded p-2.5">
          <span className="story-mono text-[10px] text-[#94A3B8] block">
            Target y = {target.toFixed(2)}
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="w-full mt-1 accent-[#6499C9]"
          />
        </label>
      </div>

      {/* Compact SVG 2 -> 3 -> 1 topology diagram */}
      <div className="rounded border border-[#E7ECF4]/12 bg-[#0B101B]/85 p-3">
        <svg
          viewBox="0 0 320 110"
          className="w-full h-24"
          role="img"
          aria-label="2-3-1 neural network topology"
        >
          {[32, 78].map((iy, i) =>
            [20, 55, 90].map((hy, j) => (
              <line
                key={`i${i}-h${j}`}
                x1={50}
                y1={iy}
                x2={160}
                y2={hy}
                stroke="#6499C9"
                strokeOpacity={0.35}
                strokeWidth={1.2}
              />
            ))
          )}
          {[20, 55, 90].map((hy, j) => (
            <line
              key={`h${j}-o`}
              x1={160}
              y1={hy}
              x2={270}
              y2={55}
              stroke="#C69C63"
              strokeOpacity={0.45}
              strokeWidth={1.4}
            />
          ))}
          {[
            { y: 32, label: x0.toFixed(2) },
            { y: 78, label: x1.toFixed(2) },
          ].map((n, idx) => (
            <g key={`in-${idx}`}>
              <circle cx={50} cy={n.y} r={13} fill="#142238" stroke="#6499C9" />
              <text x={50} y={n.y + 3} textAnchor="middle" fill="#E7ECF4" fontSize="8">
                {n.label}
              </text>
            </g>
          ))}
          {[20, 55, 90].map((y, idx) => (
            <g key={`hid-${idx}`}>
              <circle cx={160} cy={y} r={13} fill="#142238" stroke="#C69C63" />
              <text x={160} y={y + 3} textAnchor="middle" fill="#E7ECF4" fontSize="8">
                {forward.hiddenAct[idx].toFixed(2)}
              </text>
            </g>
          ))}
          <circle cx={270} cy={55} r={16} fill="#142238" stroke="#C69C63" strokeWidth={1.5} />
          <text x={270} y={58} textAnchor="middle" fill="#E7ECF4" fontSize="9">
            {forward.prediction.toFixed(3)}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTrainStep}
            className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded border border-[#C69C63]/50 bg-[#142238]/80 text-[#E7ECF4]"
          >
            <TrendingDown className="w-3 h-3" />
            <span>Train 1 Step ({stepCount})</span>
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

        <span className="story-mono text-[11px] text-[#E7ECF4]" aria-live="polite">
          ŷ = {forward.prediction.toFixed(4)}
          {lastLoss !== null ? ` • MSE = ${lastLoss.toFixed(5)}` : ''}
        </span>
      </div>
    </div>
  );
};

'use client';

import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { runAttentionDemo } from '@/story/research/attention';

const DEFAULT_PROMPT = 'Python RAG pipeline retrieves grounded context';

export const LLMResearch: React.FC = () => {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const result = runAttentionDemo(prompt);

  return (
    <div className="space-y-3">
      <p className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#6499C9]">
        SIMPLIFIED TOKENIZATION &amp; SCALED DOT-PRODUCT ATTENTION (ILLUSTRATIVE)
      </p>

      <div className="flex gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          aria-label="Input text for simplified attention"
          className="flex-1 rounded bg-[#0B101B] border border-[#E7ECF4]/15 px-3 py-1.5 story-mono text-xs text-[#E7ECF4] focus:outline-none focus:border-[#C69C63]"
        />
        <button
          type="button"
          onClick={() => setPrompt(DEFAULT_PROMPT)}
          aria-label="Reset prompt"
          className="px-2.5 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {result.tokens.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {result.tokens.map((tok, idx) => (
              <span
                key={`${tok}-${idx}`}
                className="story-mono text-[10px] px-2 py-0.5 rounded bg-[#142238]/75 border border-[#6499C9]/35 text-[#E7ECF4]"
              >
                {idx}: {tok}
              </span>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[10px] story-mono border-collapse">
              <thead>
                <tr>
                  <th className="text-left text-[#94A3B8] p-1">Q \ K</th>
                  {result.tokens.map((t, i) => (
                    <th key={`h-${i}`} className="text-center text-[#94A3B8] p-1">
                      {t.slice(0, 6)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.attentionMatrix.map((row, rIdx) => (
                  <tr key={`r-${rIdx}`}>
                    <td className="text-[#C69C63] p-1">
                      {result.tokens[rIdx].slice(0, 6)}
                    </td>
                    {row.map((val, cIdx) => (
                      <td
                        key={`c-${cIdx}`}
                        className="text-center p-1 border border-[#E7ECF4]/10 text-[#E7ECF4]"
                        style={{
                          backgroundColor: `rgba(198, 156, 99, ${(val * 0.65).toFixed(2)})`,
                        }}
                      >
                        {val.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1">
            <p className="story-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
              Illustrative Next-Token Softmax Candidates
            </p>
            <div className="flex flex-wrap gap-2">
              {result.nextTokenCandidates.map((cand) => (
                <span
                  key={cand.token}
                  className="story-mono text-[10px] px-2 py-1 rounded bg-[#0B101B] border border-[#E7ECF4]/15 text-[#E7ECF4]"
                >
                  {cand.token}: {(cand.probability * 100).toFixed(1)}%
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

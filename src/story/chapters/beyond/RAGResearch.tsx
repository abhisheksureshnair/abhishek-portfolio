'use client';

import React, { useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import {
  RAG_EXAMPLE_QUESTIONS,
  runLocalRagPipeline,
} from '@/story/research/ragPipeline';

export const RAGResearch: React.FC = () => {
  const [query, setQuery] = useState(RAG_EXAMPLE_QUESTIONS[0]);
  const result = runLocalRagPipeline(query);

  return (
    <div className="space-y-3">
      <p className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#6499C9]">
        LOCAL LEXICAL TF-IDF COSINE RETRIEVAL OVER {result.totalChunks} BUNDLED CHUNKS
      </p>

      <div className="flex flex-wrap gap-1.5">
        {RAG_EXAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setQuery(q)}
            className="story-mono text-[10px] px-2 py-1 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4] text-left"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="RAG retrieval query"
            className="w-full rounded bg-[#0B101B] border border-[#E7ECF4]/15 pl-8 pr-3 py-1.5 story-mono text-xs text-[#E7ECF4] focus:outline-none focus:border-[#C69C63]"
          />
        </div>
        <button
          type="button"
          onClick={() => setQuery(RAG_EXAMPLE_QUESTIONS[0])}
          aria-label="Reset RAG query"
          className="px-2.5 py-1.5 rounded border border-[#E7ECF4]/15 bg-[#0B101B] text-[#94A3B8] hover:text-[#E7ECF4]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-1.5" aria-live="polite">
        {result.hits.map((hit) => (
          <div
            key={hit.chunk.id}
            className="rounded border border-[#E7ECF4]/12 bg-[#0B101B]/80 p-2.5 text-xs space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="story-mono text-[10px] text-[#C69C63]">
                {hit.chunk.source}
              </span>
              <span className="story-mono text-[10px] text-[#6499C9]">
                TF-IDF cosine: {hit.score.toFixed(4)}
              </span>
            </div>
            <p className="text-[#94A3B8] leading-relaxed">{hit.chunk.text}</p>
          </div>
        ))}
      </div>

      <div className="rounded border border-[#C69C63]/35 bg-[#142238]/60 p-2.5 text-xs text-[#E7ECF4]">
        <span className="block story-mono text-[10px] uppercase tracking-[0.14em] text-[#C69C63] mb-1">
          Simulated / Extractive Output
        </span>
        {result.simulatedResponse}
      </div>
    </div>
  );
};

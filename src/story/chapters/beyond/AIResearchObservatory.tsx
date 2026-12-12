'use client';

import React, { useState } from 'react';
import {
  AI_RESEARCH_DOMAINS,
  AIResearchDomainId,
} from '@/story/config/aiResearchPresets';
import { CERTIFICATIONS_DATA } from '@/data/portfolioData';
import { BeyondNarrative } from '@/story/chapters/beyond/BeyondNarrative';
import { ResearchNavigation } from '@/story/chapters/beyond/ResearchNavigation';
import { PythonResearch } from '@/story/chapters/beyond/PythonResearch';
import { MachineLearningResearch } from '@/story/chapters/beyond/MachineLearningResearch';
import { LLMResearch } from '@/story/chapters/beyond/LLMResearch';
import { RAGResearch } from '@/story/chapters/beyond/RAGResearch';
import { AgenticResearch } from '@/story/chapters/beyond/AgenticResearch';

interface AIResearchObservatoryProps {
  onContinueJourney: () => void;
}

export const AIResearchObservatory: React.FC<AIResearchObservatoryProps> = ({
  onContinueJourney,
}) => {
  const [selectedId, setSelectedId] =
    useState<AIResearchDomainId>('python-backend');

  const active =
    AI_RESEARCH_DOMAINS.find((d) => d.id === selectedId) ??
    AI_RESEARCH_DOMAINS[0];
  const aiCerts = CERTIFICATIONS_DATA.filter((c) => c.id !== 'cert-packt-react');

  return (
    <div
      data-interactive-ui="true"
      data-protected-region="true"
      className="space-y-5 bg-[#050810]/74 sm:bg-[#050810]/62 p-4 sm:p-6 rounded-xl border border-[#E7ECF4]/10"
    >
      <BeyondNarrative />

      <ResearchNavigation
        selectedId={selectedId}
        onSelect={setSelectedId}
        onContinueJourney={onContinueJourney}
      />

      <div
        role="tabpanel"
        aria-labelledby={`ai-research-tab-${active.id}`}
        className="border-t border-[#E7ECF4]/12 pt-4 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#C69C63]">
              RESEARCH MODULE — {active.code}
            </p>
            <h3 className="story-heading text-xl sm:text-2xl font-bold text-[#E7ECF4] mt-1">
              {active.title}
            </h3>
          </div>
          <span className="story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded border text-[#6499C9] border-[#6499C9]/35 bg-[#6499C9]/10">
            {active.classification}
          </span>
        </div>

        <p className="text-sm text-[#94A3B8] leading-relaxed">{active.summary}</p>
        <p className="text-xs text-[#E7ECF4]/80 border-l-2 border-[#6499C9]/50 pl-3">
          {active.learningContext}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {active.technologies.map((tech) => (
            <span
              key={tech}
              className="story-mono text-[11px] text-[#E7ECF4] bg-[#0B101B] border border-[#E7ECF4]/14 px-2.5 py-1 rounded"
            >
              {tech}
            </span>
          ))}
        </div>

        <div className="pt-1">
          {active.id === 'python-backend' && <PythonResearch />}
          {active.id === 'machine-learning' && <MachineLearningResearch />}
          {active.id === 'llm-attention' && <LLMResearch />}
          {active.id === 'rag-pipeline' && <RAGResearch />}
          {active.id === 'agentic-ai' && <AgenticResearch />}
        </div>

        <div className="border-t border-[#E7ECF4]/10 pt-3">
          <p className="story-mono text-[10px] uppercase tracking-[0.16em] text-[#94A3B8] mb-2">
            VERIFIED AI &amp; PYTHON CERTIFICATIONS
          </p>
          <ul className="space-y-1 text-xs text-[#94A3B8]">
            {aiCerts.map((cert) => (
              <li key={cert.id}>
                <span className="text-[#E7ECF4] font-medium">{cert.title}</span> —{' '}
                {cert.issuer} ({cert.issued})
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

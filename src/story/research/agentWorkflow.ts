import { runLocalRagPipeline } from '@/story/research/ragPipeline';

export interface AgentWorkflowStep {
  index: number;
  phase:
    | 'Goal'
    | 'Planner'
    | 'Tool Selection'
    | 'Tool Execution'
    | 'Observation'
    | 'Evaluation'
    | 'Completion';
  toolName?: string;
  toolInput?: string;
  output: string;
}

export interface AgentWorkflowTask {
  id: string;
  label: string;
  goal: string;
}

export const AGENT_RESEARCH_TASKS: AgentWorkflowTask[] = [
  {
    id: 'rag-lookup',
    label: 'Search Bundled Docs',
    goal: 'Find how TF-IDF ranks chunks in the bundled notes.',
  },
  {
    id: 'compare-records',
    label: 'Compare Verified Builds',
    goal: 'Compare FlowSync and Echo Desktop AI architectures.',
  },
  {
    id: 'compute-metrics',
    label: 'Compute Study Summary',
    goal: 'Count verified AI/Python certifications from portfolio records.',
  },
];

const MAX_ITERATIONS = 5;

/**
 * Deterministic educational state-machine workflow demonstrating bounded
 * tool selection, execution, observation, and completion (no live LLM or external side effects).
 */
export function runDeterministicAgentWorkflow(taskId: string): AgentWorkflowStep[] {
  const task =
    AGENT_RESEARCH_TASKS.find((t) => t.id === taskId) ?? AGENT_RESEARCH_TASKS[0];

  const steps: AgentWorkflowStep[] = [
    {
      index: 0,
      phase: 'Goal',
      output: `Goal received (max_iterations=${MAX_ITERATIONS}, local read-only tools): "${task.goal}"`,
    },
  ];

  if (task.id === 'rag-lookup') {
    const rag = runLocalRagPipeline('TF-IDF retrieval document chunks');
    const top = rag.hits[0];
    steps.push(
      {
        index: 1,
        phase: 'Planner',
        output: 'Plan: query local bundled knowledge base using read-only lexical search tool.',
      },
      {
        index: 2,
        phase: 'Tool Selection',
        toolName: 'search_bundled_docs',
        toolInput: 'query="TF-IDF retrieval document chunks"',
        output: 'Selected bounded tool: search_bundled_docs.',
      },
      {
        index: 3,
        phase: 'Tool Execution',
        toolName: 'search_bundled_docs',
        output: top
          ? `Top match [${top.chunk.source}] (cosine=${top.score}): ${top.chunk.text}`
          : 'No matching chunk found.',
      },
      {
        index: 4,
        phase: 'Observation',
        output: `Observed ${rag.hits.filter((h) => h.score > 0).length} matching chunks within iteration budget (1/${MAX_ITERATIONS}).`,
      },
      {
        index: 5,
        phase: 'Completion',
        output: top
          ? `Completed: ${top.chunk.text} (Source: ${top.chunk.source})`
          : 'Completed with empty result.',
      }
    );
    return steps;
  }

  if (task.id === 'compare-records') {
    steps.push(
      {
        index: 1,
        phase: 'Planner',
        output: 'Plan: read structured project records for FlowSync and Echo Desktop AI.',
      },
      {
        index: 2,
        phase: 'Tool Selection',
        toolName: 'compare_project_records',
        toolInput: 'ids=["flowsync", "echo-desktop-ai"]',
        output: 'Selected bounded tool: compare_project_records.',
      },
      {
        index: 3,
        phase: 'Tool Execution',
        toolName: 'compare_project_records',
        output:
          'FlowSync: Web SPA (React + Vite + Node.js + Socket.IO + MongoDB + NVIDIA NIM). Echo Desktop AI: Desktop (Electron + React + Browser Extensions + LLM APIs).',
      },
      {
        index: 4,
        phase: 'Observation',
        output: 'Both are Independent Personal Builds (2024) targeting distinct runtimes (Web vs Electron).',
      },
      {
        index: 5,
        phase: 'Completion',
        output:
          'Completed comparison: FlowSync focuses on real-time team collaboration & sprint risk scoring; Echo Desktop AI focuses on ambient desktop/browser context.',
      }
    );
    return steps;
  }

  steps.push(
    {
      index: 1,
      phase: 'Planner',
      output: 'Plan: filter verified certifications excluding non-AI frontend certificate.',
    },
    {
      index: 2,
      phase: 'Tool Selection',
      toolName: 'count_ai_certifications',
      toolInput: 'filter="AI & Python"',
      output: 'Selected bounded tool: count_ai_certifications.',
    },
    {
      index: 3,
      phase: 'Tool Execution',
      toolName: 'count_ai_certifications',
      output:
        'Counted 3 verified AI/Python/ML certifications: IBM Python for Data Science, AI & Development (2024); Microsoft Advanced AI & ML Capstone (2025); IBM ML Capstone (2025).',
    },
    {
      index: 4,
      phase: 'Observation',
      output: 'All 3 records verified against portfolioData.ts within 1 tool call.',
    },
    {
      index: 5,
      phase: 'Completion',
      output: 'Completed: 3 AI/Python/ML certifications verified (2024–2025).',
    }
  );
  return steps;
}

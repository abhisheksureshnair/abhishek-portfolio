export type AIResearchDomainId =
  | 'python-backend'
  | 'machine-learning'
  | 'llm-attention'
  | 'rag-pipeline'
  | 'agentic-ai';

export interface AIResearchDomainPreset {
  id: AIResearchDomainId;
  code: string;
  title: string;
  shortTitle: string;
  classification: string;
  summary: string;
  learningContext: string;
  technologies: string[];
}

export const AI_RESEARCH_DOMAINS: AIResearchDomainPreset[] = [
  {
    id: 'python-backend',
    code: '01',
    title: 'Python & Backend Engineering',
    shortTitle: 'Python Pipeline',
    classification: 'Active Learning / Personal Study',
    summary:
      'Expanding beyond JavaScript/TypeScript full-stack engineering into Python data processing, schema validation, and API workflows.',
    learningContext:
      'Supported by IBM Python for Data Science, AI & Development (2024) certification.',
    technologies: ['Python', 'NumPy', 'Pandas', 'FastAPI Concepts', 'JSON Validation'],
  },
  {
    id: 'machine-learning',
    code: '02',
    title: 'Machine Learning',
    shortTitle: 'Machine Learning',
    classification: 'Academic Specialization & Study',
    summary:
      'Exploring supervised learning, neural network forward propagation, loss evaluation, and gradient descent fundamentals.',
    learningContext:
      'Supported by MCA AI Specialization (2024–2026) and IBM/Microsoft ML Capstone certifications (2025).',
    technologies: ['Supervised Learning', 'Neural Networks', 'Gradient Descent', 'Model Evaluation'],
  },
  {
    id: 'llm-attention',
    code: '03',
    title: 'Generative AI & Large Language Models',
    shortTitle: 'LLM & Attention',
    classification: 'Applied LLM Integration (Built) + Study',
    summary:
      'Integrating LLM APIs (NVIDIA NIM in FlowSync, multi-provider endpoints in Echo Desktop AI) while studying tokenization and attention mechanics.',
    learningContext:
      'Applied LLM integration built in FlowSync & Echo Desktop AI (2024); transformer math studied as active learning.',
    technologies: ['NVIDIA NIM', 'LLM APIs', 'Tokenization', 'Scaled Dot-Product Attention'],
  },
  {
    id: 'rag-pipeline',
    code: '04',
    title: 'Retrieval-Augmented Generation',
    shortTitle: 'RAG Pipeline',
    classification: 'Active Learning / Personal Experiment',
    summary:
      'Studying document chunking, lexical/vector retrieval, similarity scoring, and grounded context construction for domain-specific queries.',
    learningContext:
      'Active exploration extending LLM integration experience into grounded retrieval pipelines.',
    technologies: ['Chunking', 'TF-IDF Cosine Similarity', 'Context Augmentation', 'Grounding'],
  },
  {
    id: 'agentic-ai',
    code: '05',
    title: 'Agentic AI',
    shortTitle: 'Agentic AI',
    classification: 'Active Learning / Personal Experiment',
    summary:
      'Designing bounded tool-use state machines with explicit planning, execution, observation, and iteration-limit safeguards.',
    learningContext:
      'Active exploration building on async task-risk workflows in FlowSync.',
    technologies: ['Tool Use', 'State Machines', 'Bounded Loops', 'Structured Outputs'],
  },
];

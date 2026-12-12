export interface RagChunk {
  id: string;
  source: string;
  text: string;
}

export interface RagRetrievalHit {
  chunk: RagChunk;
  score: number;
  matchedTerms: string[];
}

export interface RagPipelineResult {
  query: string;
  queryTerms: string[];
  totalChunks: number;
  hits: RagRetrievalHit[];
  constructedContext: string;
  simulatedResponse: string;
}

export const BUNDLED_RAG_DOCUMENTS: RagChunk[] = [
  {
    id: 'doc-1',
    source: 'engineering-notes/rag-chunking.md',
    text: 'Document chunking splits source files into bounded passages with overlap so retrieval preserves local technical context.',
  },
  {
    id: 'doc-2',
    source: 'engineering-notes/lexical-tfidf.md',
    text: 'TF-IDF weights terms by inverse document frequency, emphasizing specific technical keywords over common filler words.',
  },
  {
    id: 'doc-3',
    source: 'portfolio/flowsync-ai.md',
    text: 'FlowSync pairs React and Socket.IO collaboration rooms with async NVIDIA NIM task risk scoring and OpenRouteService ETAs.',
  },
  {
    id: 'doc-4',
    source: 'portfolio/python-study.md',
    text: 'Python exploration builds on IBM Data Science and Microsoft AI coursework covering NumPy, Pandas, and ML evaluation.',
  },
  {
    id: 'doc-5',
    source: 'engineering-notes/agent-safety.md',
    text: 'Deterministic agent workflows enforce iteration limits, bounded tool permissions, and explicit completion checks.',
  },
];

export const RAG_EXAMPLE_QUESTIONS = [
  'How does TF-IDF retrieval rank document chunks?',
  'What AI capabilities are used in FlowSync?',
  'How do agent workflows enforce safety limits?',
];

function tokenizeTerms(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

/**
 * Local lexical TF-IDF + cosine similarity retrieval over bundled technical notes.
 * Accurately labeled as lexical TF-IDF (not neural embeddings) with zero-vector safety.
 */
export function runLocalRagPipeline(rawQuery: string): RagPipelineResult {
  const query = rawQuery.trim().slice(0, 160);
  const queryTerms = tokenizeTerms(query);

  if (queryTerms.length === 0) {
    return {
      query,
      queryTerms: [],
      totalChunks: BUNDLED_RAG_DOCUMENTS.length,
      hits: [],
      constructedContext: '',
      simulatedResponse: 'Enter a technical question to run local TF-IDF retrieval.',
    };
  }

  const docTermLists = BUNDLED_RAG_DOCUMENTS.map((c) => tokenizeTerms(c.text));
  const vocab = Array.from(new Set([...queryTerms, ...docTermLists.flat()]));

  const df = new Map<string, number>();
  vocab.forEach((term) => {
    const count = docTermLists.filter((terms) => terms.includes(term)).length;
    df.set(term, count);
  });

  const N = BUNDLED_RAG_DOCUMENTS.length;
  const toTfIdf = (terms: string[]): number[] => {
    const len = Math.max(terms.length, 1);
    return vocab.map((term) => {
      const tf = terms.filter((t) => t === term).length / len;
      const docFreq = df.get(term) ?? 0;
      const idf = Math.log((N + 1) / (docFreq + 1)) + 1;
      return tf * idf;
    });
  };

  const cosineSim = (a: number[], b: number[]): number => {
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    if (denom <= 1e-9) return 0;
    return Number((dot / denom).toFixed(4));
  };

  const qVec = toTfIdf(queryTerms);

  const hits: RagRetrievalHit[] = BUNDLED_RAG_DOCUMENTS.map((chunk, idx) => {
    const dTerms = docTermLists[idx];
    const score = cosineSim(qVec, toTfIdf(dTerms));
    const matchedTerms = Array.from(
      new Set(queryTerms.filter((qt) => dTerms.includes(qt)))
    );
    return { chunk, score, matchedTerms };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const relevant = hits.filter((h) => h.score > 0);
  const constructedContext = (relevant.length > 0 ? relevant : [hits[0]])
    .map((h) => `[${h.chunk.source}] ${h.chunk.text}`)
    .join('\n');

  const simulatedResponse =
    relevant.length > 0
      ? `Extractive Summary (no live LLM connected): ${relevant[0].chunk.text}`
      : 'No lexical overlap found in bundled documents. Try keywords like TF-IDF, FlowSync, Python, or agent.';

  return {
    query,
    queryTerms,
    totalChunks: BUNDLED_RAG_DOCUMENTS.length,
    hits,
    constructedContext,
    simulatedResponse,
  };
}

export interface AttentionDemoResult {
  tokens: string[];
  embeddings: number[][];
  attentionMatrix: number[][];
  nextTokenCandidates: { token: string; probability: number }[];
}

export function tokenizeSimplified(text: string): string[] {
  const cleaned = text.trim().slice(0, 140);
  if (!cleaned) return [];
  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
}

function deterministicEmbedding(token: string): number[] {
  const dims = [0, 0, 0, 0];
  for (let i = 0; i < token.length; i++) {
    const code = token.charCodeAt(i);
    dims[i % 4] += Math.sin(code * 0.37 + i * 0.71);
  }
  const norm = Math.sqrt(dims.reduce((s, v) => s + v * v, 0));
  const safeNorm = Math.max(norm, 1e-6);
  return dims.map((v) => Number((v / safeNorm).toFixed(3)));
}

export function stableSoftmax(logits: number[]): number[] {
  if (logits.length === 0) return [];
  const maxLogit = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(Math.min(Math.max(v - maxLogit, -40), 0)));
  const sum = Math.max(
    exps.reduce((acc, v) => acc + v, 0),
    1e-9
  );
  return exps.map((v) => Number((v / sum).toFixed(4)));
}

/**
 * Simplified educational scaled dot-product self-attention demonstration.
 * Illustrative next-token candidates are deterministically scored from the final token.
 */
export function runAttentionDemo(inputText: string): AttentionDemoResult {
  const tokens = tokenizeSimplified(inputText);
  if (tokens.length === 0) {
    return {
      tokens: [],
      embeddings: [],
      attentionMatrix: [],
      nextTokenCandidates: [],
    };
  }

  const embeddings = tokens.map(deterministicEmbedding);
  const scale = Math.sqrt(4);

  const attentionMatrix = embeddings.map((q) => {
    const logits = embeddings.map((k) => {
      let dot = 0;
      for (let d = 0; d < 4; d++) {
        dot += q[d] * k[d];
      }
      return dot / scale;
    });
    return stableSoftmax(logits);
  });

  const last = tokens[tokens.length - 1].toLowerCase();
  const candidatePool =
    last.includes('rag') || last.includes('retrieval')
      ? ['context', 'chunks', 'vectors', 'grounding']
      : last.includes('python') || last.includes('model')
        ? ['pipeline', 'inference', 'weights', 'validation']
        : ['system', 'context', 'tokens', 'output'];

  const candidateLogits = candidatePool.map((cand, idx) => {
    const candEmb = deterministicEmbedding(cand);
    const lastEmb = embeddings[embeddings.length - 1];
    let dot = 0;
    for (let d = 0; d < 4; d++) dot += candEmb[d] * lastEmb[d];
    return dot * 2.1 + (candidatePool.length - idx) * 0.25;
  });
  const probs = stableSoftmax(candidateLogits);

  return {
    tokens,
    embeddings,
    attentionMatrix,
    nextTokenCandidates: candidatePool.map((token, idx) => ({
      token,
      probability: probs[idx],
    })),
  };
}

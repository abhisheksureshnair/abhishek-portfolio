export interface PythonPipelineStepResult {
  stage: 'Input' | 'Validation' | 'Transformation' | 'Processing' | 'API Response';
  status: 'ok' | 'error';
  detail: string;
  payload: unknown;
}

export interface PythonPipelineRunResult {
  valid: boolean;
  error?: string;
  steps: PythonPipelineStepResult[];
  responseJson: string;
}

export const PYTHON_PIPELINE_PRESETS: { label: string; json: string }[] = [
  {
    label: 'Telemetry Batch',
    json: JSON.stringify(
      {
        vessel: 'BTH-01',
        samples: [12.4, 14.1, 13.8, 15.2],
        unit: 'km/s',
      },
      null,
      2
    ),
  },
  {
    label: 'Document Chunks',
    json: JSON.stringify(
      {
        source: 'research_notes',
        tokens: [128, 256, 192, 310],
        normalize: true,
      },
      null,
      2
    ),
  },
];

/**
 * Deterministic browser-side simulation of a Python/FastAPI validation and
 * transformation pipeline (no server-side Python runtime required).
 */
export function runPythonPipelineSimulation(rawJson: string): PythonPipelineRunResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return {
      valid: false,
      error: `JSON parse error: ${message}`,
      steps: [
        {
          stage: 'Input',
          status: 'error',
          detail: `Failed to parse JSON: ${message}`,
          payload: rawJson,
        },
      ],
      responseJson: JSON.stringify({ status: 422, detail: message }, null, 2),
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const msg = 'Expected a JSON object payload.';
    return {
      valid: false,
      error: msg,
      steps: [
        { stage: 'Input', status: 'ok', detail: 'Parsed JSON value.', payload: parsed },
        { stage: 'Validation', status: 'error', detail: msg, payload: null },
      ],
      responseJson: JSON.stringify({ status: 422, detail: msg }, null, 2),
    };
  }

  const record = parsed as Record<string, unknown>;
  const numericKey = Array.isArray(record.samples)
    ? 'samples'
    : Array.isArray(record.tokens)
      ? 'tokens'
      : null;

  if (!numericKey) {
    const msg = 'Validation requires a numeric array field ("samples" or "tokens").';
    return {
      valid: false,
      error: msg,
      steps: [
        { stage: 'Input', status: 'ok', detail: 'Parsed JSON object.', payload: record },
        { stage: 'Validation', status: 'error', detail: msg, payload: null },
      ],
      responseJson: JSON.stringify({ status: 422, detail: msg }, null, 2),
    };
  }

  const rawList = record[numericKey] as unknown[];
  const numbers = rawList.map((n) => Number(n)).filter((n) => Number.isFinite(n));
  if (numbers.length === 0) {
    const msg = `Field "${numericKey}" must contain at least one finite number.`;
    return {
      valid: false,
      error: msg,
      steps: [
        { stage: 'Input', status: 'ok', detail: 'Parsed JSON object.', payload: record },
        { stage: 'Validation', status: 'error', detail: msg, payload: null },
      ],
      responseJson: JSON.stringify({ status: 422, detail: msg }, null, 2),
    };
  }

  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  const span = Math.max(max - min, 1e-6);
  const normalized = numbers.map((v) => Number(((v - min) / span).toFixed(4)));
  const mean = Number(
    (numbers.reduce((acc, v) => acc + v, 0) / numbers.length).toFixed(4)
  );

  const responseObj = {
    status: 200,
    count: numbers.length,
    mean,
    min,
    max,
    normalized,
  };

  return {
    valid: true,
    steps: [
      {
        stage: 'Input',
        status: 'ok',
        detail: `Received JSON payload (${Object.keys(record).length} keys).`,
        payload: record,
      },
      {
        stage: 'Validation',
        status: 'ok',
        detail: `Validated "${numericKey}" (${numbers.length} finite numeric entries).`,
        payload: numbers,
      },
      {
        stage: 'Transformation',
        status: 'ok',
        detail: 'Min-max normalized values into [0, 1].',
        payload: normalized,
      },
      {
        stage: 'Processing',
        status: 'ok',
        detail: `Computed summary statistics (mean=${mean}, min=${min}, max=${max}).`,
        payload: { mean, min, max },
      },
      {
        stage: 'API Response',
        status: 'ok',
        detail: 'Serialized FastAPI-style JSON response (200 OK).',
        payload: responseObj,
      },
    ],
    responseJson: JSON.stringify(responseObj, null, 2),
  };
}

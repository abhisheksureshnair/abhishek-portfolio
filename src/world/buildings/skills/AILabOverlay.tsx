'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  ArrowLeft,
  Cpu,
  Terminal,
  GitMerge,
  Brain,
  Box,
  FileSearch,
  Layers,
  Play,
  SkipForward,
  RotateCcw,
} from 'lucide-react';
import { worldStore } from '../../stores/worldStore';

type AITab = 'python' | 'ml' | 'nn' | 'pytorch' | 'rag' | 'architecture';

interface PythonStep {
  line: number;
  vars: Record<string, string>;
  iteration: string;
  output: string;
}

const PYTHON_EXAMPLES: {
  title: string;
  code: string[];
  steps: PythonStep[];
}[] = [
  {
    title: 'List Loop & Accumulation',
    code: [
      'numbers = [2, 4, 6, 8]',
      'total = 0',
      'for number in numbers:',
      '    total += number',
      'print(total)',
    ],
    steps: [
      { line: 1, vars: { numbers: '[2, 4, 6, 8]' }, iteration: 'Init', output: '' },
      { line: 2, vars: { numbers: '[2, 4, 6, 8]', total: '0' }, iteration: 'Init', output: '' },
      { line: 4, vars: { numbers: '[2, 4, 6, 8]', total: '2', number: '2' }, iteration: '1 / 4', output: '' },
      { line: 4, vars: { numbers: '[2, 4, 6, 8]', total: '6', number: '4' }, iteration: '2 / 4', output: '' },
      { line: 4, vars: { numbers: '[2, 4, 6, 8]', total: '12', number: '6' }, iteration: '3 / 4', output: '' },
      { line: 4, vars: { numbers: '[2, 4, 6, 8]', total: '20', number: '8' }, iteration: '4 / 4', output: '' },
      { line: 5, vars: { numbers: '[2, 4, 6, 8]', total: '20', number: '8' }, iteration: 'Done', output: '20' },
    ],
  },
  {
    title: 'Filtering Scores with List Comprehension',
    code: [
      'scores = [72, 85, 91]',
      'passed = [s for s in scores if s >= 80]',
      'print(len(passed))',
    ],
    steps: [
      { line: 1, vars: { scores: '[72, 85, 91]' }, iteration: 'Init', output: '' },
      { line: 2, vars: { scores: '[72, 85, 91]', passed: '[85, 91]' }, iteration: 'Filtered', output: '' },
      { line: 3, vars: { scores: '[72, 85, 91]', passed: '[85, 91]' }, iteration: 'Done', output: '2' },
    ],
  },
];

const RAG_DOCS = [
  {
    id: 'echo',
    title: 'Echo Desktop AI — Architecture Notes',
    text: 'Echo Desktop AI is a cross-platform desktop assistant built with Electron.js, React, and Node.js. It pairs with browser extensions (Chrome, Brave, Edge, Firefox) to capture active context and route prompts to LLM integrations for summarization and code extraction.',
    chunks: [
      {
        id: 'c1',
        text: 'Echo Desktop AI uses Electron.js, React, and Node.js to provide a cross-platform desktop assistant overlay.',
        keywords: ['electron', 'react', 'node', 'desktop', 'assistant'],
      },
      {
        id: 'c2',
        text: 'Browser extensions for Chrome, Brave, Edge, and Firefox send active page context to Echo for summarization and code extraction.',
        keywords: ['browser', 'extension', 'chrome', 'summarization', 'code', 'context'],
      },
      {
        id: 'c3',
        text: 'LLM integration handles conversational queries and structured responses without forcing manual copy-paste.',
        keywords: ['llm', 'conversational', 'query', 'ai', 'prompt'],
      },
    ],
  },
  {
    id: 'portfolio',
    title: 'Portfolio Engineering Summary',
    text: 'Abhishek S Nair is a Software Developer with 3+ years of experience across Web, Mobile, and AI applications. Previous employment at InnSpark Solutions Pvt. Ltd. (Jun 2023 – Nov 2026) included React Native, Flutter, WebSockets, and Bluetooth BLE projects.',
    chunks: [
      {
        id: 'p1',
        text: 'Previous employment: Analyst — Software Development at InnSpark Solutions Pvt. Ltd. (Jun 2023 – Nov 2026).',
        keywords: ['innspark', 'employment', 'jun', 'nov', '2026', 'analyst', 'experience'],
      },
      {
        id: 'p2',
        text: 'Mobile and real-time engineering includes React Native, Flutter, Google Maps API, Socket.IO, and Bluetooth BLE.',
        keywords: ['react', 'native', 'flutter', 'ble', 'bluetooth', 'websocket', 'mobile'],
      },
      {
        id: 'p3',
        text: 'Python, PyTorch, and Machine Learning are areas of ongoing learning and personal project exploration.',
        keywords: ['python', 'pytorch', 'machine', 'learning', 'ai'],
      },
    ],
  },
];

const RAG_STAGES = [
  'DOCUMENT',
  'TEXT EXTRACTION',
  'CHUNKING',
  'EMBEDDINGS',
  'VECTOR SEARCH',
  'RETRIEVAL',
  'LLM',
  'ANSWER',
];

const AI_ARCH_STAGES = [
  { id: 'ui', title: 'User Interface', role: 'Collects prompts/documents and renders grounded answers with citations.' },
  { id: 'api', title: 'Backend API', role: 'Validates inputs, enforces rate limits, and keeps API keys on the server.' },
  { id: 'proc', title: 'Document Processing', role: 'Extracts clean text and splits documents into overlapping semantic chunks.' },
  { id: 'emb', title: 'Embedding Model', role: 'Maps text chunks and user queries into dense numerical vectors.' },
  { id: 'idx', title: 'Vector Index', role: 'Stores chunk embeddings and metadata for fast nearest-neighbor lookup.' },
  { id: 'ret', title: 'Retrieval', role: 'Selects the top-K relevant chunks matching the query vector.' },
  { id: 'llm', title: 'Language Model', role: 'Synthesizes an answer constrained to the retrieved context.' },
  { id: 'res', title: 'Generated Response', role: 'Returns the final answer alongside source chunk references.' },
];

export const AILabOverlay: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AITab>('python');

  // 1. Python Execution Lab state
  const [exIdx, setExIdx] = useState<number>(0);
  const [pyStepIdx, setPyStepIdx] = useState<number>(0);

  // 2. ML Pipeline state
  const [mlDataset, setMlDataset] = useState<'housing' | 'commute'>('housing');
  const [mlStage, setMlStage] = useState<number>(5);
  const [featA, setFeatA] = useState<number>(1400);
  const [featB, setFeatB] = useState<number>(3);

  // 3. Neural Network state (actual mathematical forward pass)
  const [nnX1, setNnX1] = useState<number>(0.7);
  const [nnX2, setNnX2] = useState<number>(0.4);

  // 4. PyTorch Station state
  const [ptMultiplier, setPtMultiplier] = useState<number>(2);
  const [gradX, setGradX] = useState<number>(3.0);

  // 5. RAG Engine state
  const [ragDocId, setRagDocId] = useState<string>('echo');
  const [ragQuery, setRagQuery] = useState<string>('How do browser extensions work with Echo?');
  const [ragStage, setRagStage] = useState<number>(0);
  const [ragMatchedIds, setRagMatchedIds] = useState<string[]>([]);
  const [ragAnswer, setRagAnswer] = useState<string>('');

  // 6. AI Architecture state
  const [selectedArchId, setSelectedArchId] = useState<string>('ret');

  const close = () => worldStore.getState().setHqExpandedPanel(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'e') {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentPy = PYTHON_EXAMPLES[exIdx];
  const currentStep = currentPy.steps[pyStepIdx];

  // Real mathematical forward pass for 2 -> 3 (ReLU) -> 1 (Sigmoid) demo network
  const nnCalc = useMemo(() => {
    const wIn = [
      [0.8, -0.4],
      [0.5, 0.9],
      [-0.3, 0.7],
    ];
    const bHid = [0.1, -0.1, 0.05];
    const hidden = wIn.map((w, i) => Math.max(0, w[0] * nnX1 + w[1] * nnX2 + bHid[i]));
    const wOut = [0.7, 0.85, 0.45];
    const z = hidden[0] * wOut[0] + hidden[1] * wOut[1] + hidden[2] * wOut[2] - 0.25;
    const output = 1 / (1 + Math.exp(-z));
    return { hidden, z, output };
  }, [nnX1, nnX2]);

  const trigger3DSignal = () => {
    window.dispatchEvent(new CustomEvent('ai-lab-signal'));
  };

  // ML deterministic prediction
  const mlPrediction = useMemo(() => {
    if (mlDataset === 'housing') {
      const normSize = (featA - 800) / 1600;
      const normRooms = (featB - 1) / 4;
      const priceLakhs = Math.round(35 + normSize * 75 + normRooms * 22);
      return {
        label: `Estimated Price: ₹${priceLakhs} Lakhs (Simulated)`,
        normText: `Normalized: size=${normSize.toFixed(2)}, rooms=${normRooms.toFixed(2)}`,
      };
    }
    const normDist = featA / 40;
    const normTraffic = featB / 10;
    const mins = Math.round(8 + normDist * 38 + normTraffic * 18);
    return {
      label: `Estimated Commute: ${mins} min (Simulated)`,
      normText: `Normalized: dist=${normDist.toFixed(2)}, traffic=${normTraffic.toFixed(2)}`,
    };
  }, [mlDataset, featA, featB]);

  const ragDoc = RAG_DOCS.find((d) => d.id === ragDocId) || RAG_DOCS[0];

  const runRagSimulation = () => {
    setRagStage(1);
    const tokens = ragQuery
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2);

    const scored = ragDoc.chunks
      .map((ch) => {
        const hits = tokens.filter(
          (t) => ch.keywords.includes(t) || ch.text.toLowerCase().includes(t)
        ).length;
        return { ch, hits };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits);

    RAG_STAGES.forEach((_, idx) => {
      window.setTimeout(() => setRagStage(idx + 1), idx * 140);
    });

    trigger3DSignal();

    if (scored.length === 0) {
      setRagMatchedIds([]);
      setRagAnswer(
        'No supporting chunks found in the selected document for this query. Grounded mode refuses to fabricate an unsupported answer.'
      );
    } else {
      const top = scored.slice(0, 2).map((s) => s.ch);
      setRagMatchedIds(top.map((c) => c.id));
      setRagAnswer(
        `Grounded from ${top.length} retrieved chunk(s): ${top.map((c) => c.text).join(' ')}`
      );
    }
  };

  const selectedArch = AI_ARCH_STAGES.find((s) => s.id === selectedArchId) || AI_ARCH_STAGES[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md pointer-events-auto"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-3xl bg-[#070b14]/95 border border-violet-400/35 p-5 sm:p-7 shadow-2xl shadow-black/80 text-slate-100 max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-widest uppercase text-violet-400">
              <Cpu className="w-4 h-4" />
              <span>ZONE 04 // PYTHON &amp; AI RESEARCH LAB</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-bold text-white mt-0.5">
              Python • ML Pipeline • Neural Nets • PyTorch • RAG
            </h2>
            <p className="text-[11px] font-mono text-amber-300/90 mt-1">
              Note: Python, PyTorch &amp; ML are areas of ongoing learning and project development. These workstations are educational simulations.
            </p>
          </div>
          <button
            onClick={close}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Back to Exhibition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 py-3 border-b border-white/10">
          {[
            { id: 'python', label: '1. Python Exec', icon: Terminal },
            { id: 'ml', label: '2. ML Pipeline', icon: GitMerge },
            { id: 'nn', label: '3. Neural Net', icon: Brain },
            { id: 'pytorch', label: '4. PyTorch', icon: Box },
            { id: 'rag', label: '5. RAG Engine', icon: FileSearch },
            { id: 'architecture', label: '6. AI Arch', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as AITab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-violet-500/20 border border-violet-400 text-violet-200'
                    : 'bg-white/[0.03] border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="py-4 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* TAB 1: Deterministic Python Execution Simulator */}
          {activeTab === 'python' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-cyan-300">
                    {currentPy.title} (Deterministic Simulator)
                  </span>
                  <button
                    onClick={() => {
                      setExIdx((i) => (i + 1) % PYTHON_EXAMPLES.length);
                      setPyStepIdx(0);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-[11px] font-mono cursor-pointer"
                  >
                    Next Example
                  </button>
                </div>

                <div className="rounded-xl bg-slate-950 border border-white/10 p-3 font-mono space-y-1">
                  {currentPy.code.map((line, i) => {
                    const lineNo = i + 1;
                    const isCurrent = currentStep.line === lineNo;
                    return (
                      <div
                        key={lineNo}
                        className={`px-2 py-0.5 rounded ${
                          isCurrent ? 'bg-violet-500/25 text-white font-bold' : 'text-zinc-400'
                        }`}
                      >
                        <span className="text-zinc-600 mr-2">{lineNo}</span>
                        {line}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setPyStepIdx(currentPy.steps.length - 1)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-mono font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Run</span>
                  </button>
                  <button
                    onClick={() =>
                      setPyStepIdx((s) => Math.min(currentPy.steps.length - 1, s + 1))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-violet-200 font-mono font-bold cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Step</span>
                  </button>
                  <button
                    onClick={() => setPyStepIdx(0)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-zinc-300 font-mono cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="font-mono font-bold text-violet-300 uppercase">
                  Execution State (No eval — Pre-verified Steps)
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-white/10 font-mono space-y-1">
                  <div className="text-zinc-400">
                    Current Line: <span className="text-white">{currentStep.line}</span> • Iteration:{' '}
                    <span className="text-cyan-300">{currentStep.iteration}</span>
                  </div>
                  <div className="pt-1 text-zinc-300">
                    Variables: {JSON.stringify(currentStep.vars)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-white/10 font-mono">
                  <div className="text-[10px] text-zinc-400 uppercase mb-1">Console Output</div>
                  <div className="text-emerald-300 font-bold">
                    {currentStep.output || '(waiting for print statement)'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ML Pipeline */}
          {activeTab === 'ml' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-white/[0.03] border border-white/10">
                <span className="font-mono font-bold text-cyan-300">
                  Dataset Selection (Educational Simulation)
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setMlDataset('housing');
                      setFeatA(1400);
                      setFeatB(3);
                    }}
                    className={`px-3 py-1 rounded-lg font-mono border cursor-pointer ${
                      mlDataset === 'housing'
                        ? 'bg-violet-500/25 border-violet-400 text-white'
                        : 'bg-slate-900 border-white/10 text-zinc-400'
                    }`}
                  >
                    Housing Features
                  </button>
                  <button
                    onClick={() => {
                      setMlDataset('commute');
                      setFeatA(16);
                      setFeatB(5);
                    }}
                    className={`px-3 py-1 rounded-lg font-mono border cursor-pointer ${
                      mlDataset === 'commute'
                        ? 'bg-violet-500/25 border-violet-400 text-white'
                        : 'bg-slate-900 border-white/10 text-zinc-400'
                    }`}
                  >
                    Commute ETA
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {['DATASET', 'PREPROCESSING', 'TRAINING', 'EVALUATION', 'PREDICTION'].map(
                  (st, idx) => (
                    <button
                      key={st}
                      onClick={() => setMlStage(idx + 1)}
                      className={`p-2.5 rounded-xl border font-mono text-[11px] cursor-pointer ${
                        mlStage === idx + 1
                          ? 'bg-violet-500/25 border-violet-400 text-white font-bold'
                          : 'bg-white/[0.03] border-white/10 text-zinc-300'
                      }`}
                    >
                      0{idx + 1}. {st}
                    </button>
                  )
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                  <div className="font-mono text-violet-300 font-bold">Input Features</div>
                  <label className="block space-y-1">
                    <span className="font-mono text-zinc-300">
                      {mlDataset === 'housing' ? `House Size: ${featA} sqft` : `Distance: ${featA} km`}
                    </span>
                    <input
                      type="range"
                      min={mlDataset === 'housing' ? 800 : 2}
                      max={mlDataset === 'housing' ? 2400 : 40}
                      value={featA}
                      onChange={(e) => setFeatA(Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-zinc-300">
                      {mlDataset === 'housing' ? `Rooms: ${featB}` : `Traffic Index: ${featB}/10`}
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={mlDataset === 'housing' ? 5 : 10}
                      value={featB}
                      onChange={(e) => setFeatB(Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-2">
                  <div className="font-mono text-cyan-300 font-bold">Deterministic Model Output</div>
                  <div className="text-sm font-bold text-white">{mlPrediction.label}</div>
                  <div className="font-mono text-[11px] text-zinc-300">{mlPrediction.normText}</div>
                  <div className="text-[11px] text-zinc-400 pt-1">
                    80/20 Train-Validation split concept • Demonstration linear fit (not a real-world trained benchmark).
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Interactive Neural Network (Actual Forward Pass) */}
          {activeTab === 'nn' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                <div className="font-mono font-bold text-cyan-300 uppercase">
                  2 → 3 (ReLU) → 1 (Sigmoid) Forward Pass
                </div>
                <label className="block space-y-1">
                  <span className="font-mono text-zinc-300">Input A (x1): {nnX1.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={nnX1}
                    onChange={(e) => {
                      setNnX1(Number(e.target.value));
                      trigger3DSignal();
                    }}
                    className="w-full"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-mono text-zinc-300">Input B (x2): {nnX2.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={nnX2}
                    onChange={(e) => {
                      setNnX2(Number(e.target.value));
                      trigger3DSignal();
                    }}
                    className="w-full"
                  />
                </label>
                <p className="text-[11px] text-zinc-400">
                  Small demonstration network with fixed educational weights (not a production-trained model).
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5 font-mono">
                <div className="text-violet-300 font-bold">Computed Forward Pass</div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-white/10">
                  Hidden ReLU: [{nnCalc.hidden.map((h) => h.toFixed(3)).join(', ')}]
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-white/10">
                  Weighted Sum z = {nnCalc.z.toFixed(3)}
                </div>
                <div className="p-3 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 font-bold">
                  Output σ(z) = {nnCalc.output.toFixed(4)}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PyTorch Research Station */}
          {activeTab === 'pytorch' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                <div className="font-mono font-bold text-violet-300 uppercase">
                  Tensor Operations (Educational Simulation)
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 border border-white/10 font-mono text-[11px] text-cyan-200">
{`import torch
x = torch.tensor([1.0, 2.0, 3.0]) # shape: (3,)
y = x * ${ptMultiplier}
print(y)`}
                </pre>
                <label className="block space-y-1">
                  <span className="font-mono text-zinc-300">Scalar Multiplier: {ptMultiplier}</span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={ptMultiplier}
                    onChange={(e) => setPtMultiplier(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-white/10 font-mono text-emerald-300">
                  Output: tensor([{(1 * ptMultiplier).toFixed(1)}, {(2 * ptMultiplier).toFixed(1)}, {(3 * ptMultiplier).toFixed(1)}])
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                <div className="font-mono font-bold text-cyan-300 uppercase">
                  Autograd Scalar Derivative (Simulation)
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 border border-white/10 font-mono text-[11px] text-violet-200">
{`x = torch.tensor(${gradX.toFixed(1)}, requires_grad=True)
y = x ** 2   # y = ${(gradX * gradX).toFixed(2)}
y.backward() # dy/dx = 2*x`}
                </pre>
                <label className="block space-y-1">
                  <span className="font-mono text-zinc-300">x = {gradX.toFixed(1)}</span>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.5}
                    value={gradX}
                    onChange={(e) => setGradX(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-white/10 font-mono text-amber-300">
                  x.grad = {(2 * gradX).toFixed(2)} (No live PyTorch runtime in browser)
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: RAG Knowledge Engine */}
          {activeTab === 'rag' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-[11px] font-mono text-amber-200">
                Mode: Educational RAG Simulation (no external FastAPI/vector backend configured in this repo). Queries match document chunks deterministically and refuse unsupported questions.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                  <div className="flex gap-2">
                    {RAG_DOCS.map((d) => (
                      <button
                        key={d.id}
                        onClick={() => {
                          setRagDocId(d.id);
                          setRagMatchedIds([]);
                          setRagAnswer('');
                        }}
                        className={`px-3 py-1 rounded-lg font-mono border cursor-pointer ${
                          ragDocId === d.id
                            ? 'bg-violet-500/25 border-violet-400 text-white'
                            : 'bg-slate-950 border-white/10 text-zinc-400'
                        }`}
                      >
                        {d.title.split('—')[0].trim()}
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] text-zinc-300 p-2.5 rounded-xl bg-slate-950 border border-white/10">
                    {ragDoc.text}
                  </div>
                  <div className="space-y-1.5">
                    {ragDoc.chunks.map((ch) => {
                      const hit = ragMatchedIds.includes(ch.id);
                      return (
                        <div
                          key={ch.id}
                          className={`p-2 rounded-lg border text-[11px] ${
                            hit
                              ? 'bg-emerald-500/15 border-emerald-400 text-emerald-100'
                              : 'bg-slate-950 border-white/10 text-zinc-400'
                          }`}
                        >
                          <span className="font-mono text-violet-300 mr-1.5">[{ch.id}]</span>
                          {ch.text}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                  <div className="font-mono font-bold text-cyan-300">Ask Grounded Query</div>
                  <div className="flex gap-2">
                    <input
                      value={ragQuery}
                      onChange={(e) => setRagQuery(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-white/15 text-white font-mono text-xs"
                    />
                    <button
                      onClick={runRagSimulation}
                      className="px-3.5 py-1.5 rounded-xl bg-violet-500/25 border border-violet-400 text-white font-mono font-bold cursor-pointer"
                    >
                      Run RAG
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {RAG_STAGES.map((st, idx) => (
                      <div
                        key={st}
                        className={`px-1.5 py-1 rounded text-center font-mono text-[9px] border ${
                          ragStage > idx
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                            : 'bg-slate-950 border-white/10 text-zinc-500'
                        }`}
                      >
                        {st}
                      </div>
                    ))}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-white/10 text-zinc-200 leading-relaxed min-h-[84px]">
                    {ragAnswer || 'Submit a question to retrieve supporting chunks and view a grounded answer.'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: AI Architecture Gallery */}
          {activeTab === 'architecture' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {AI_ARCH_STAGES.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setSelectedArchId(st.id)}
                    className={`p-3 rounded-2xl border text-left font-mono cursor-pointer ${
                      selectedArchId === st.id
                        ? 'bg-violet-500/25 border-violet-400 text-white font-bold'
                        : 'bg-white/[0.03] border-white/10 text-zinc-300'
                    }`}
                  >
                    {st.title}
                  </button>
                ))}
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-1.5">
                <div className="font-mono font-bold text-cyan-300">{selectedArch.title}</div>
                <p className="text-zinc-200">{selectedArch.role}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 flex justify-end">
          <button
            onClick={close}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/50 text-violet-200 text-xs font-mono font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Exhibition [ESC / E]</span>
          </button>
        </div>
      </div>
    </div>
  );
};

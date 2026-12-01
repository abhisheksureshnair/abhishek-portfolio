'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowLeft,
  Code2,
  GitBranch,
  Zap,
  Sliders,
  Layers,
  Play,
  RotateCcw,
} from 'lucide-react';
import { worldStore } from '../../stores/worldStore';
import type { FrontendTreeNodeId } from './SkillsFrontendLab3D';

type LabTab = 'tree' | 'event-flow' | 'ui-builder' | 'tech-stack';

interface ComponentNodeInfo {
  id: FrontendTreeNodeId;
  parent: FrontendTreeNodeId | null;
  children: FrontendTreeNodeId[];
  props: string;
  role: string;
}

const COMPONENT_TREE: Record<FrontendTreeNodeId, ComponentNodeInfo> = {
  App: {
    id: 'App',
    parent: null,
    children: ['Header', 'Navigation', 'Dashboard', 'Footer'],
    props: 'theme, showNav, count',
    role: 'Root shell holding shared application state and composing top-level layout regions.',
  },
  Header: {
    id: 'Header',
    parent: 'App',
    children: [],
    props: 'title, theme, onToggleNav',
    role: 'Displays app branding, active theme badge, and navigation drawer toggle.',
  },
  Navigation: {
    id: 'Navigation',
    parent: 'App',
    children: [],
    props: 'isOpen, activeRoute',
    role: 'Conditionally rendered sidebar/navigation links controlled by parent state.',
  },
  Dashboard: {
    id: 'Dashboard',
    parent: 'App',
    children: ['StatsCard', 'ActivityChart'],
    props: 'count, density',
    role: 'Main workspace container passing state slices down to data display children.',
  },
  StatsCard: {
    id: 'StatsCard',
    parent: 'Dashboard',
    children: [],
    props: 'count, onIncrement',
    role: 'Leaf metric card displaying interactive counter state and triggering updates.',
  },
  ActivityChart: {
    id: 'ActivityChart',
    parent: 'Dashboard',
    children: [],
    props: 'count, theme',
    role: 'Visualizes derived values reactively whenever parent state changes.',
  },
  Footer: {
    id: 'Footer',
    parent: 'App',
    children: [],
    props: 'version, status',
    role: 'Persistent bottom status bar anchored outside the dynamic dashboard region.',
  },
};

const EVENT_FLOW_STAGES = [
  {
    step: 1,
    title: 'User Click',
    term: 'DOM Pointer / Click Event',
    detail: 'Visitor clicks "+1 Increment" in StatsCard. The browser dispatches a native click event.',
  },
  {
    step: 2,
    title: 'Event Handler',
    term: 'React SyntheticEvent Callback',
    detail: 'onClick invokes handleIncrement(), wrapping the native event in a cross-browser SyntheticEvent.',
  },
  {
    step: 3,
    title: 'State Update',
    term: 'setCount(prev => prev + 1)',
    detail: 'React queues a functional state update on the component fiber and schedules a render pass.',
  },
  {
    step: 4,
    title: 'Component Re-render',
    term: 'Virtual DOM Reconciliation',
    detail: 'React re-evaluates Dashboard & StatsCard, diffing the new JSX tree against the previous fiber.',
  },
  {
    step: 5,
    title: 'Updated UI',
    term: 'Committed DOM Mutation',
    detail: 'Only the changed text node and bar height are committed to the real browser DOM.',
  },
];

const TECH_SHOWCASE = [
  {
    id: 'react',
    name: 'React.js',
    color: 'text-cyan-300 border-cyan-400/40 bg-cyan-500/10',
    purpose: 'Declarative component composition, state-driven UI updates, and efficient reconciliation.',
    explanation:
      'Breaks complex interfaces into reusable components (like App → Dashboard → StatsCard) where UI is a pure function of state and props.',
    example: 'const [count, setCount] = useState(0);\nreturn <StatsCard value={count} onAdd={() => setCount(c => c + 1)} />;',
    connection:
      'Powers the Component Tree hierarchy and live UI Builder state updates demonstrated in this lab.',
  },
  {
    id: 'js',
    name: 'JavaScript (ES6+)',
    color: 'text-amber-300 border-amber-400/40 bg-amber-500/10',
    purpose: 'Event handling, asynchronous logic, state transformations, and runtime interactivity.',
    explanation:
      'Drives user interactions via event listeners, closures, immutable state updates, and async data flows.',
    example: 'const handleIncrement = () => {\n  setState((prev) => ({ ...prev, count: prev.count + 1 }));\n};',
    connection:
      'Executes the Event Flow pipeline from user click through handler execution to state mutation.',
  },
  {
    id: 'html',
    name: 'HTML5',
    color: 'text-orange-300 border-orange-400/40 bg-orange-500/10',
    purpose: 'Semantic document structure, keyboard accessibility, and landmark hierarchy.',
    explanation:
      'Provides meaningful elements (<header>, <nav>, <main>, <footer>) and ARIA attributes so assistive tools and browsers parse layout cleanly.',
    example: '<main aria-label="Dashboard">\n  <section><button type="button">+1</button></section>\n</main>',
    connection:
      'Forms the semantic regions (Header, Navigation, Dashboard, Footer) rendered by the component tree.',
  },
  {
    id: 'css',
    name: 'CSS3 & Tailwind',
    color: 'text-sky-300 border-sky-400/40 bg-sky-500/10',
    purpose: 'Responsive layout, theme tokens, spacing density, and smooth visual transitions.',
    explanation:
      'Uses CSS Grid, Flexbox, and utility/token classes to adapt theme colors, panel visibility, and card spacing without layout shift.',
    example: 'className={theme === "emerald" ? "bg-emerald-950 border-emerald-400" : "bg-slate-900"}',
    connection:
      'Applies live theme switching, sidebar layout collapse, and density changes in the UI Builder.',
  },
];

export const FrontendLabOverlay: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LabTab>('tree');
  const [selectedNode, setSelectedNode] = useState<FrontendTreeNodeId>('Dashboard');
  const [flowStage, setFlowStage] = useState<number>(0);
  const [isAnimatingFlow, setIsAnimatingFlow] = useState<boolean>(false);

  // Real React state for the Interactive UI Builder
  const [builderTheme, setBuilderTheme] = useState<'cyber' | 'light' | 'emerald'>('cyber');
  const [showNav, setShowNav] = useState<boolean>(true);
  const [counter, setCounter] = useState<number>(3);
  const [cardDensity, setCardDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [selectedTechId, setSelectedTechId] = useState<string>('react');

  const close = () => worldStore.getState().setHqExpandedPanel(null);

  // Sync selected component node to the 3D sculpture
  const selectNode = (id: FrontendTreeNodeId) => {
    setSelectedNode(id);
    window.dispatchEvent(new CustomEvent('frontend-lab-node-select', { detail: { nodeId: id } }));
  };

  // Trigger simulated JavaScript Event Flow animation
  const triggerEventFlow = () => {
    setFlowStage(1);
    setIsAnimatingFlow(true);
  };

  useEffect(() => {
    if (!isAnimatingFlow) return;
    const timer = window.setInterval(() => {
      setFlowStage((prev) => {
        if (prev >= 5) {
          setIsAnimatingFlow(false);
          return 5;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isAnimatingFlow]);

  // Allow Esc or E to return to first-person exploration cleanly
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

  const nodeInfo = COMPONENT_TREE[selectedNode];
  const isChildOfSelected = (id: FrontendTreeNodeId) => nodeInfo.children.includes(id);
  const isParentOfSelected = (id: FrontendTreeNodeId) => nodeInfo.parent === id;

  const themePreviewClasses =
    builderTheme === 'light'
      ? 'bg-slate-100 text-slate-900 border-slate-300'
      : builderTheme === 'emerald'
      ? 'bg-emerald-950/90 text-emerald-50 border-emerald-400/40'
      : 'bg-slate-900/95 text-slate-100 border-cyan-400/35';

  const selectedTech = TECH_SHOWCASE.find((t) => t.id === selectedTechId) || TECH_SHOWCASE[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md pointer-events-auto"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-3xl bg-[#070b14]/95 border border-cyan-400/35 p-5 sm:p-7 shadow-2xl shadow-black/80 text-slate-100 max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-widest uppercase text-cyan-400">
              <Code2 className="w-4 h-4" />
              <span>ZONE 01 // INTERACTIVE FRONTEND ENGINEERING LAB</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-bold text-white mt-0.5">
              React • JavaScript • HTML5 • CSS3 Architecture
            </h2>
          </div>
          <button
            onClick={close}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Back to Exhibition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap gap-2 py-3 border-b border-white/10">
          {[
            { id: 'tree', label: '1. Component Tree', icon: GitBranch },
            { id: 'event-flow', label: '2. JS Event Flow', icon: Zap },
            { id: 'ui-builder', label: '3. Live UI Builder', icon: Sliders },
            { id: 'tech-stack', label: '4. Core Technologies', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as LabTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-200'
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
        <div className="py-4 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'tree' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Interactive Hierarchy */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-cyan-300 font-bold">
                    Component Hierarchy (Click Node)
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    Synced with 3D Lab
                  </span>
                </div>
                <div className="space-y-1.5 font-mono text-xs">
                  {(
                    [
                      { id: 'App', indent: 0 },
                      { id: 'Header', indent: 1 },
                      { id: 'Navigation', indent: 1 },
                      { id: 'Dashboard', indent: 1 },
                      { id: 'StatsCard', indent: 2 },
                      { id: 'ActivityChart', indent: 2 },
                      { id: 'Footer', indent: 1 },
                    ] as { id: FrontendTreeNodeId; indent: number }[]
                  ).map((item) => {
                    const isSel = selectedNode === item.id;
                    const isRel = isParentOfSelected(item.id) || isChildOfSelected(item.id);
                    return (
                      <button
                        key={item.id}
                        onClick={() => selectNode(item.id)}
                        style={{ marginLeft: `${item.indent * 18}px` }}
                        className={`w-[calc(100%-36px)] text-left px-3 py-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-between ${
                          isSel
                            ? 'bg-cyan-500/25 border-cyan-400 text-white font-bold'
                            : isRel
                            ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                            : 'bg-slate-900/70 border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <span>&lt;{item.id} /&gt;</span>
                        <span className="text-[10px] uppercase">
                          {isSel
                            ? 'Selected'
                            : isParentOfSelected(item.id)
                            ? 'Parent'
                            : isChildOfSelected(item.id)
                            ? 'Child'
                            : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="p-3 rounded-xl bg-slate-900/90 border border-white/10 text-xs space-y-1">
                  <div className="font-mono text-cyan-300 font-bold">
                    &lt;{nodeInfo.id}&gt; • props: {nodeInfo.props}
                  </div>
                  <p className="text-zinc-300 leading-snug">{nodeInfo.role}</p>
                </div>
              </div>

              {/* Sample App Preview */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="text-xs font-mono uppercase tracking-wider text-emerald-300 font-bold">
                  Sample Application Preview
                </div>
                <div
                  className={`p-3 rounded-xl border space-y-2 transition-all ${
                    selectedNode === 'App'
                      ? 'border-cyan-400 bg-cyan-950/25'
                      : 'border-white/15 bg-slate-950/80'
                  }`}
                >
                  <div
                    onClick={() => selectNode('Header')}
                    className={`px-3 py-2 rounded-lg border text-xs font-mono cursor-pointer ${
                      selectedNode === 'Header'
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-white/10 bg-white/[0.03] text-zinc-300'
                    }`}
                  >
                    Header — App Bar &amp; Theme Toggle
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div
                      onClick={() => selectNode('Navigation')}
                      className={`p-2.5 rounded-lg border text-[11px] font-mono cursor-pointer ${
                        selectedNode === 'Navigation'
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400'
                      }`}
                    >
                      Navigation
                      <div className="mt-2 space-y-1 text-[10px]">
                        <div className="h-2 rounded bg-white/15" />
                        <div className="h-2 w-4/5 rounded bg-white/10" />
                      </div>
                    </div>
                    <div
                      onClick={() => selectNode('Dashboard')}
                      className={`col-span-2 p-2.5 rounded-lg border space-y-2 cursor-pointer ${
                        selectedNode === 'Dashboard'
                          ? 'border-cyan-400 bg-cyan-500/15'
                          : 'border-white/10 bg-white/[0.02]'
                      }`}
                    >
                      <div className="text-[11px] font-mono text-zinc-300">Dashboard</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            selectNode('StatsCard');
                          }}
                          className={`p-2 rounded border text-[10px] font-mono ${
                            selectedNode === 'StatsCard'
                              ? 'border-cyan-400 bg-cyan-500/25 text-white'
                              : 'border-white/10 bg-slate-900 text-zinc-300'
                          }`}
                        >
                          StatsCard
                          <div className="text-sm font-bold text-cyan-300 mt-1">42</div>
                        </div>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            selectNode('ActivityChart');
                          }}
                          className={`p-2 rounded border text-[10px] font-mono ${
                            selectedNode === 'ActivityChart'
                              ? 'border-cyan-400 bg-cyan-500/25 text-white'
                              : 'border-white/10 bg-slate-900 text-zinc-300'
                          }`}
                        >
                          ActivityChart
                          <div className="flex items-end gap-1 h-5 mt-1">
                            <span className="w-2 h-2 bg-emerald-400/70 rounded-sm" />
                            <span className="w-2 h-4 bg-emerald-400/80 rounded-sm" />
                            <span className="w-2 h-5 bg-cyan-400 rounded-sm" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div
                    onClick={() => selectNode('Footer')}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-mono cursor-pointer ${
                      selectedNode === 'Footer'
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400'
                    }`}
                  >
                    Footer — Status &amp; Build Info
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'event-flow' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                <div>
                  <div className="text-xs font-mono font-bold text-amber-300 uppercase">
                    Simulated React State Dispatch Pipeline
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Trigger a simulated user click to trace how JavaScript events update React state and re-render the DOM.
                  </p>
                </div>
                <button
                  onClick={triggerEventFlow}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 text-xs font-mono font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Trigger Click Event</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                {EVENT_FLOW_STAGES.map((st) => {
                  const isActive = flowStage === st.step;
                  const isPassed = flowStage > st.step;
                  return (
                    <button
                      key={st.step}
                      onClick={() => {
                        setIsAnimatingFlow(false);
                        setFlowStage(st.step);
                      }}
                      className={`text-left p-3 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                        isActive
                          ? 'bg-cyan-500/20 border-cyan-400 shadow-lg shadow-cyan-500/15'
                          : isPassed
                          ? 'bg-emerald-500/10 border-emerald-400/40'
                          : 'bg-white/[0.02] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                        Stage 0{st.step}
                      </div>
                      <div className="text-xs font-bold text-white">{st.title}</div>
                      <div className="text-[10px] font-mono text-amber-300">{st.term}</div>
                      <p className="text-[11px] text-zinc-300 leading-snug">{st.detail}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'ui-builder' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Live React Controls */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-300 font-bold">
                  Real React State Controls
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono text-zinc-400">Theme Prop</div>
                  <div className="flex gap-2">
                    {(['cyber', 'emerald', 'light'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setBuilderTheme(t)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono border capitalize cursor-pointer ${
                          builderTheme === t
                            ? 'bg-cyan-500/25 border-cyan-400 text-white font-bold'
                            : 'bg-slate-900 border-white/10 text-zinc-400'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-zinc-300">Navigation Panel</span>
                  <button
                    onClick={() => setShowNav((v) => !v)}
                    className="px-3 py-1.5 rounded-lg text-xs font-mono border border-cyan-400/50 bg-cyan-500/15 text-cyan-200 cursor-pointer"
                  >
                    {showNav ? 'Visible (Toggle Off)' : 'Hidden (Toggle On)'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-zinc-300">Counter State</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setCounter((c) => Math.max(0, c - 1))}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-xs font-mono cursor-pointer"
                    >
                      -1
                    </button>
                    <button
                      onClick={() => setCounter((c) => c + 1)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-mono cursor-pointer"
                    >
                      +1
                    </button>
                    <button
                      onClick={() => setCounter(0)}
                      className="p-1.5 rounded-lg bg-slate-900 border border-white/15 text-zinc-400 hover:text-white cursor-pointer"
                      aria-label="Reset counter"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-zinc-300">Card Density Prop</span>
                  <div className="flex gap-1.5">
                    {(['comfortable', 'compact'] as const).map((d) => (
                      <button
                        key={d}
                        onClick={() => setCardDensity(d)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono border capitalize cursor-pointer ${
                          cardDensity === d
                            ? 'bg-cyan-500/25 border-cyan-400 text-white'
                            : 'bg-slate-900 border-white/10 text-zinc-400'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <pre className="p-3 rounded-xl bg-slate-950 border border-white/10 text-[11px] font-mono text-emerald-300 overflow-x-auto">
                  {JSON.stringify({ theme: builderTheme, showNav, counter, cardDensity }, null, 2)}
                </pre>
              </div>

              {/* Resulting Live React UI */}
              <div className={`p-4 rounded-2xl border transition-all space-y-3 ${themePreviewClasses}`}>
                <div className="flex items-center justify-between border-b border-current/15 pb-2">
                  <span className="text-xs font-mono font-bold">Live Sample App</span>
                  <span className="text-[10px] font-mono opacity-75">theme: {builderTheme}</span>
                </div>
                <div className="flex gap-3">
                  {showNav && (
                    <aside className="w-24 shrink-0 p-2 rounded-xl border border-current/15 bg-current/[0.04] text-[11px] font-mono space-y-1.5">
                      <div className="font-bold">Nav</div>
                      <div className="opacity-75">Overview</div>
                      <div className="opacity-75">Metrics</div>
                    </aside>
                  )}
                  <main className="flex-1 space-y-2">
                    <div
                      className={`rounded-xl border border-current/15 bg-current/[0.04] ${
                        cardDensity === 'compact' ? 'p-2.5' : 'p-4'
                      }`}
                    >
                      <div className="text-[11px] font-mono opacity-75">Active Counter</div>
                      <div className="text-2xl font-bold mt-0.5">{counter}</div>
                    </div>
                    <div
                      className={`rounded-xl border border-current/15 bg-current/[0.04] ${
                        cardDensity === 'compact' ? 'p-2' : 'p-3.5'
                      }`}
                    >
                      <div className="text-[11px] font-mono opacity-75">
                        Density: {cardDensity}
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-current/15 overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 transition-all"
                          style={{ width: `${Math.min(100, counter * 12)}%` }}
                        />
                      </div>
                    </div>
                  </main>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tech-stack' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {TECH_SHOWCASE.map((tech) => {
                  const isSel = selectedTechId === tech.id;
                  return (
                    <button
                      key={tech.id}
                      onClick={() => setSelectedTechId(tech.id)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        isSel
                          ? `${tech.color} font-bold`
                          : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-mono">{tech.name}</div>
                    </button>
                  );
                })}
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 text-xs">
                <div className="font-mono text-sm font-bold text-white">{selectedTech.name}</div>
                <div>
                  <span className="font-mono text-cyan-300 uppercase text-[10px]">Purpose: </span>
                  <span className="text-zinc-200">{selectedTech.purpose}</span>
                </div>
                <p className="text-zinc-300 leading-relaxed">{selectedTech.explanation}</p>
                <pre className="p-3 rounded-xl bg-slate-950 border border-white/10 text-[11px] font-mono text-cyan-200 overflow-x-auto">
                  {selectedTech.example}
                </pre>
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-200">
                  <span className="font-mono font-bold">Lab Connection: </span>
                  {selectedTech.connection}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 flex justify-end">
          <button
            onClick={close}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-mono font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Exhibition [ESC / E]</span>
          </button>
        </div>
      </div>
    </div>
  );
};

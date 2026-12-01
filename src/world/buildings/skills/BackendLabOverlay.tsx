'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowLeft,
  Server,
  Terminal,
  Radio,
  Database,
  ShieldAlert,
  BookOpen,
  RotateCcw,
  Send,
} from 'lucide-react';
import { worldStore } from '../../stores/worldStore';
import {
  backendSimulatorStore,
  type SimulatedWsClient,
} from './backendSimulatorStore';

type BackendTab = 'api' | 'websocket' | 'database' | 'reliability' | 'projects';

type ErrorSimType = '400' | '401' | '404' | '500' | 'timeout' | 'latency';

const ERROR_SCENARIOS: Record<
  ErrorSimType,
  {
    code: string;
    title: string;
    why: string;
    handling: string;
    retryable: boolean;
    retryReason: string;
  }
> = {
  '400': {
    code: '400 Bad Request',
    title: 'Malformed or Invalid Payload',
    why: 'Request body failed schema validation (e.g., missing required device name).',
    handling: 'Show field-level validation error to the user immediately.',
    retryable: false,
    retryReason: 'Do NOT retry — resending identical invalid input will fail identically.',
  },
  '401': {
    code: '401 Unauthorized',
    title: 'Missing or Expired Token',
    why: 'JWT bearer token is missing, malformed, or expired.',
    handling: 'Prompt token refresh or re-authentication before repeating request.',
    retryable: false,
    retryReason: 'Do NOT blindly retry — credentials must be refreshed first.',
  },
  '404': {
    code: '404 Not Found',
    title: 'Resource Does Not Exist',
    why: 'The requested device ID was deleted or never existed.',
    handling: 'Remove stale reference from client UI and inform the user.',
    retryable: false,
    retryReason: 'Do NOT retry — resource absence is not a transient network fault.',
  },
  '500': {
    code: '500 Internal Server Error',
    title: 'Transient Server Exception',
    why: 'Upstream server or worker encountered an unexpected runtime error.',
    handling: 'Log correlation ID, show fallback state, and apply bounded retry for safe reads.',
    retryable: true,
    retryReason: 'Safe GET reads can retry with exponential backoff (max 3 attempts); avoid retrying unsafe POST writes without idempotency keys.',
  },
  timeout: {
    code: '504 / Network Timeout',
    title: 'Request Exceeded Timeout Budget',
    why: 'Upstream database or network hop did not respond within the client timeout window.',
    handling: 'Abort pending request via AbortController and surface retry option.',
    retryable: true,
    retryReason: 'Transient network timeout — bounded exponential backoff (200ms → 400ms → 800ms) up to 3 attempts.',
  },
  latency: {
    code: '200 OK (High Latency)',
    title: 'Degraded Response Time (~950ms)',
    why: 'High network congestion or unindexed query delayed response delivery.',
    handling: 'Display non-blocking loading indicator and cache previous valid UI state.',
    retryable: false,
    retryReason: 'Request succeeded slowly — retrying would amplify server load.',
  },
};

export const BackendLabOverlay: React.FC = () => {
  const [activeTab, setActiveTab] = useState<BackendTab>('api');
  const [simState, setSimState] = useState(() => backendSimulatorStore.getState());

  // API Command Center form state
  const [postName, setPostName] = useState('Telemetry Gateway');
  const [postStatus, setPostStatus] = useState<'online' | 'offline'>('online');
  const [targetId, setTargetId] = useState<number>(1);
  const [putStatus, setPutStatus] = useState<'online' | 'offline'>('offline');
  const [lifecycleStep, setLifecycleStep] = useState<number>(0);

  // Error & Reliability state
  const [selectedError, setSelectedError] = useState<ErrorSimType>('500');
  const [retryAttempts, setRetryAttempts] = useState<number>(0);
  const [retryStatusText, setRetryStatusText] = useState<string>('Idle');

  useEffect(() => {
    return backendSimulatorStore.subscribe(() => {
      setSimState({ ...backendSimulatorStore.getState() });
    });
  }, []);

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

  const runLifecycleAnimation = () => {
    setLifecycleStep(1);
    [2, 3, 4, 5, 6, 7].forEach((step, idx) => {
      window.setTimeout(() => setLifecycleStep(step), (idx + 1) * 180);
    });
  };

  const handleGet = () => {
    backendSimulatorStore.executeGet();
    runLifecycleAnimation();
  };

  const handlePost = () => {
    backendSimulatorStore.executePost(postName, postStatus);
    runLifecycleAnimation();
  };

  const handlePut = () => {
    backendSimulatorStore.executePut(targetId, putStatus);
    runLifecycleAnimation();
  };

  const handleDelete = () => {
    backendSimulatorStore.executeDelete(targetId);
    runLifecycleAnimation();
  };

  const handleSimulateError = (errType: ErrorSimType) => {
    setSelectedError(errType);
    setRetryAttempts(0);
    const info = ERROR_SCENARIOS[errType];
    setRetryStatusText(
      info.retryable
        ? `Failed (${info.code}). Eligible for bounded retry (max 3).`
        : `Failed (${info.code}). Not retried automatically.`
    );
  };

  const handleBoundedRetry = () => {
    const info = ERROR_SCENARIOS[selectedError];
    if (!info.retryable) {
      setRetryStatusText(`Retry blocked: ${info.retryReason}`);
      return;
    }
    if (retryAttempts >= 3) {
      setRetryStatusText('Max retry limit (3/3) reached. Circuit opened; manual reset required.');
      return;
    }
    const nextAttempt = retryAttempts + 1;
    const backoffMs = 200 * Math.pow(2, nextAttempt - 1);
    setRetryAttempts(nextAttempt);
    setRetryStatusText(
      `Attempt ${nextAttempt}/3 after ${backoffMs}ms conceptual backoff...`
    );
  };

  const errInfo = ERROR_SCENARIOS[selectedError];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md pointer-events-auto"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-3xl bg-[#070b14]/95 border border-amber-400/35 p-5 sm:p-7 shadow-2xl shadow-black/80 text-slate-100 max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-widest uppercase text-amber-400">
              <Server className="w-4 h-4" />
              <span>ZONE 03 // BACKEND &amp; REAL-TIME SYSTEMS LAB</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-bold text-white mt-0.5">
              Node.js • REST APIs • WebSockets • Reliability
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => backendSimulatorStore.resetAll()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-zinc-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              onClick={close}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Back to Exhibition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 py-3 border-b border-white/10">
          {[
            { id: 'api', label: '1. API Command Center', icon: Terminal },
            { id: 'websocket', label: '2. WebSocket Lab', icon: Radio },
            { id: 'database', label: '3. Database CRUD', icon: Database },
            { id: 'reliability', label: '4. Error & Retries', icon: ShieldAlert },
            { id: 'projects', label: '5. Verified Projects', icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as BackendTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 border border-amber-400 text-amber-200'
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
          {/* TAB 1: API Command Center + Request Lifecycle */}
          {activeTab === 'api' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Operations */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                  <div className="font-mono font-bold text-amber-300 uppercase">
                    REST API Simulator (/api/devices)
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleGet}
                      className="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 font-mono font-bold cursor-pointer"
                    >
                      GET /api/devices
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-white/10 space-y-2">
                    <div className="font-mono text-[11px] text-emerald-300 font-bold">
                      POST /api/devices
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={postName}
                        onChange={(e) => setPostName(e.target.value)}
                        placeholder="Device name"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-xs"
                      />
                      <select
                        value={postStatus}
                        onChange={(e) => setPostStatus(e.target.value as 'online' | 'offline')}
                        className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-xs"
                      >
                        <option value="online">online</option>
                        <option value="offline">offline</option>
                      </select>
                      <button
                        onClick={handlePost}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-mono font-bold cursor-pointer"
                      >
                        POST
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-white/10 space-y-2">
                    <div className="font-mono text-[11px] text-amber-300 font-bold">
                      PUT / DELETE by ID
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="number"
                        value={targetId}
                        onChange={(e) => setTargetId(Number(e.target.value))}
                        className="w-16 px-2 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-xs"
                      />
                      <select
                        value={putStatus}
                        onChange={(e) => setPutStatus(e.target.value as 'online' | 'offline')}
                        className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white font-mono text-xs"
                      >
                        <option value="online">online</option>
                        <option value="offline">offline</option>
                      </select>
                      <button
                        onClick={handlePut}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-mono font-bold cursor-pointer"
                      >
                        PUT
                      </button>
                      <button
                        onClick={handleDelete}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 font-mono font-bold cursor-pointer"
                      >
                        DELETE
                      </button>
                    </div>
                  </div>
                </div>

                {/* HTTP Response Viewer */}
                <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-2.5">
                  <div className="font-mono font-bold text-sky-300 uppercase">
                    HTTP Response Inspector
                  </div>
                  {simState.lastHttpResult ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40">
                          {simState.lastHttpResult.method} {simState.lastHttpResult.endpoint}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                          {simState.lastHttpResult.statusText}
                        </span>
                        <span className="text-zinc-400">
                          {simState.lastHttpResult.latencyMs}ms (simulated)
                        </span>
                      </div>
                      <p className="text-zinc-300">{simState.lastHttpResult.note}</p>
                      <pre className="p-3 rounded-xl bg-slate-950 border border-white/10 text-[11px] font-mono text-emerald-300 max-h-40 overflow-auto">
                        {simState.lastHttpResult.status === 204
                          ? '// 204 No Content — empty response body'
                          : JSON.stringify(simState.lastHttpResult.body, null, 2)}
                      </pre>
                    </>
                  ) : (
                    <p className="text-zinc-400">
                      Execute GET, POST, PUT, or DELETE to inspect live in-memory responses and trigger the 3D architecture packet.
                    </p>
                  )}
                </div>
              </div>

              {/* Illustrative Request Lifecycle */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-zinc-200 uppercase text-[11px]">
                    Illustrative Request Lifecycle (Not every backend uses this exact topology)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-7 gap-1.5">
                  {[
                    'Client',
                    'API Gateway',
                    'Route Handler',
                    'Data Service',
                    'Database',
                    'JSON Response',
                    'Client UI',
                  ].map((label, idx) => {
                    const active = lifecycleStep === idx + 1;
                    const passed = lifecycleStep > idx + 1;
                    return (
                      <div
                        key={label}
                        className={`px-2 py-1.5 rounded-lg border text-center font-mono text-[10px] ${
                          active
                            ? 'bg-sky-500/25 border-sky-400 text-white font-bold'
                            : passed
                            ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                            : 'bg-slate-950 border-white/10 text-zinc-400'
                        }`}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Real-Time WebSocket Lab */}
          {activeTab === 'websocket' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono font-bold text-sky-300 uppercase">
                    Simulated WebSocket Pub/Sub Broadcast
                  </div>
                  <p className="text-zinc-400 mt-0.5">
                    Connected clients receive simulated live events; disconnected clients receive none.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={simState.wsLatencyMs}
                    onChange={(e) => backendSimulatorStore.setWsLatency(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white font-mono"
                  >
                    <option value={40}>Latency: 40ms</option>
                    <option value={250}>Latency: 250ms</option>
                    <option value={650}>Latency: 650ms</option>
                  </select>
                  <button
                    onClick={() =>
                      backendSimulatorStore.broadcastWsEvent('Driver App (Simulated)', {
                        type: 'location_update',
                        vehicleId: 'BUS-01',
                        latitude: 10.8505,
                        longitude: 76.2711,
                        simulated: true,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/60 text-sky-200 font-mono font-bold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Broadcast Simulated Location</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {simState.wsClients.map((client: SimulatedWsClient) => (
                  <div
                    key={client.id}
                    className="p-3.5 rounded-2xl bg-slate-900/90 border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{client.label}</span>
                      <button
                        onClick={() => backendSimulatorStore.toggleWsClient(client.id)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono border cursor-pointer ${
                          client.connected
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                        }`}
                      >
                        {client.connected ? 'Connected' : 'Disconnected'}
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {client.messages.length === 0 ? (
                        <div className="text-[11px] font-mono text-zinc-500">
                          {client.connected ? 'Waiting for broadcast...' : 'Offline — no live events.'}
                        </div>
                      ) : (
                        client.messages.map((m) => (
                          <div
                            key={m.id}
                            className="p-2 rounded-lg bg-slate-950 border border-white/10 font-mono text-[10px] text-sky-200 break-all"
                          >
                            <div className="text-zinc-400">{m.receivedAt}</div>
                            {m.payload}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Shared Database Operations */}
          {activeTab === 'database' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-amber-300 uppercase">
                    Shared In-Memory Collection (Synchronized with API)
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {simState.devices.length} record(s)
                  </span>
                </div>
                <div className="space-y-2">
                  {simState.devices.map((dev) => (
                    <div
                      key={dev.id}
                      className="p-2.5 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-between"
                    >
                      <div className="font-mono">
                        <span className="text-amber-300">#{dev.id}</span>{' '}
                        <span className="text-white font-bold">{dev.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            backendSimulatorStore.executePut(
                              dev.id,
                              dev.status === 'online' ? 'offline' : 'online'
                            )
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                            dev.status === 'online'
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                              : 'bg-zinc-800 border-zinc-600 text-zinc-300'
                          }`}
                        >
                          {dev.status}
                        </button>
                        <button
                          onClick={() => backendSimulatorStore.executeDelete(dev.id)}
                          className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-mono cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Note: This is an in-memory educational simulation, not a persistent production database.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-2">
                <div className="font-mono font-bold text-sky-300 uppercase">
                  Query Execution Log
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {simState.dbQueryLog.length === 0 ? (
                    <div className="text-zinc-500 font-mono">No queries executed yet.</div>
                  ) : (
                    simState.dbQueryLog.map((q) => (
                      <div
                        key={q.id}
                        className={`p-2 rounded-lg border font-mono text-[11px] flex justify-between gap-2 ${
                          q.success
                            ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                            : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
                        }`}
                      >
                        <span>{q.op}</span>
                        <span>{q.detail}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Error Handling & Reliability */}
          {activeTab === 'reliability' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(['400', '401', '404', '500', 'timeout', 'latency'] as ErrorSimType[]).map((e) => (
                  <button
                    key={e}
                    onClick={() => handleSimulateError(e)}
                    className={`px-3 py-1.5 rounded-xl font-mono border cursor-pointer ${
                      selectedError === e
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                        : 'bg-white/[0.03] border-white/10 text-zinc-300'
                    }`}
                  >
                    {ERROR_SCENARIOS[e].code}
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-2.5">
                <div className="font-bold text-sm text-white">
                  {errInfo.code} — {errInfo.title}
                </div>
                <p className="text-zinc-300">
                  <span className="font-mono text-amber-300">Cause: </span>
                  {errInfo.why}
                </p>
                <p className="text-zinc-300">
                  <span className="font-mono text-sky-300">Client Handling: </span>
                  {errInfo.handling}
                </p>
                <p className="text-zinc-300">
                  <span className="font-mono text-emerald-300">Retry Policy: </span>
                  {errInfo.retryReason}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleBoundedRetry}
                    className="px-3.5 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-200 font-mono font-bold cursor-pointer"
                  >
                    Attempt Bounded Retry ({retryAttempts}/3)
                  </button>
                  <span className="font-mono text-[11px] text-amber-200">{retryStatusText}</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Verified Engineering Examples */}
          {activeTab === 'projects' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-400/30 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-sky-300 font-bold">
                  Professional Work (InnSpark)
                </div>
                <div className="font-bold text-white">TraqInn VTS &amp; Telemedicine</div>
                <p className="text-zinc-300 leading-snug">
                  Integrated REST APIs, real-time WebSocket / Socket.IO communication for live vehicle GPS telemetry and doctor-patient virtual consultations.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-emerald-300 font-bold">
                  Personal Project
                </div>
                <div className="font-bold text-white">FlowSync</div>
                <p className="text-zinc-300 leading-snug">
                  Full-stack MERN platform with Express.js REST APIs, JWT auth, MongoDB Atlas, and Socket.IO real-time collaboration rooms.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-amber-300 font-bold">
                  Educational Simulation
                </div>
                <div className="font-bold text-white">Skills Tower Backend Lab</div>
                <p className="text-zinc-300 leading-snug">
                  In-memory REST, WebSocket, CRUD, and retry-policy simulator built to demonstrate backend concepts interactively.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 flex justify-end">
          <button
            onClick={close}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-mono font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Exhibition [ESC / E]</span>
          </button>
        </div>
      </div>
    </div>
  );
};

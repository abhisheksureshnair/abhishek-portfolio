// Shared In-Memory Backend Simulator Store (Illustrative Simulation Only)
// Not connected to a persistent production database or live vehicle telemetry.

export interface SimulatedDeviceRecord {
  id: number;
  name: string;
  status: 'online' | 'offline';
}

export interface SimulatedHttpResult {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  status: number;
  statusText: string;
  latencyMs: number;
  body: unknown | null;
  note: string;
  timestamp: string;
}

export interface SimulatedWsMessage {
  id: string;
  from: string;
  payload: string;
  receivedAt: string;
}

export interface SimulatedWsClient {
  id: 'driver-app' | 'parent-app' | 'monitoring-dashboard';
  label: string;
  connected: boolean;
  subscribed: boolean;
  messages: SimulatedWsMessage[];
}

export interface BackendSimulatorState {
  devices: SimulatedDeviceRecord[];
  nextId: number;
  lastHttpResult: SimulatedHttpResult | null;
  dbQueryLog: { id: string; op: string; success: boolean; detail: string }[];
  wsLatencyMs: number;
  wsClients: SimulatedWsClient[];
}

const INITIAL_DEVICES: SimulatedDeviceRecord[] = [
  { id: 1, name: 'Bus Tracker', status: 'online' },
  { id: 2, name: 'Mobile Client', status: 'offline' },
];

const INITIAL_WS_CLIENTS: SimulatedWsClient[] = [
  { id: 'driver-app', label: 'Driver App', connected: true, subscribed: true, messages: [] },
  { id: 'parent-app', label: 'Parent App', connected: true, subscribed: true, messages: [] },
  {
    id: 'monitoring-dashboard',
    label: 'Monitoring Dashboard',
    connected: false,
    subscribed: true,
    messages: [],
  },
];

let state: BackendSimulatorState = {
  devices: INITIAL_DEVICES.map((d) => ({ ...d })),
  nextId: 3,
  lastHttpResult: null,
  dbQueryLog: [],
  wsLatencyMs: 60,
  wsClients: INITIAL_WS_CLIENTS.map((c) => ({ ...c, messages: [] })),
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

function trigger3DLifecycle(kind: 'http' | 'ws') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('backend-lab-lifecycle', { detail: { kind } }));
  }
}

function nowLabel(): string {
  return new Date().toLocaleTimeString();
}

export const backendSimulatorStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  getState(): BackendSimulatorState {
    return state;
  },

  resetAll() {
    state = {
      devices: INITIAL_DEVICES.map((d) => ({ ...d })),
      nextId: 3,
      lastHttpResult: null,
      dbQueryLog: [],
      wsLatencyMs: 60,
      wsClients: INITIAL_WS_CLIENTS.map((c) => ({ ...c, messages: [] })),
    };
    notify();
  },

  executeGet(): SimulatedHttpResult {
    const latencyMs = 38;
    const res: SimulatedHttpResult = {
      method: 'GET',
      endpoint: '/api/devices',
      status: 200,
      statusText: '200 OK',
      latencyMs,
      body: state.devices.map((d) => ({ ...d })),
      note: 'Retrieved current in-memory device collection.',
      timestamp: nowLabel(),
    };
    state = {
      ...state,
      lastHttpResult: res,
      dbQueryLog: [
        {
          id: `${Date.now()}-get`,
          op: 'READ /api/devices',
          success: true,
          detail: `Returned ${state.devices.length} record(s)`,
        },
        ...state.dbQueryLog.slice(0, 7),
      ],
    };
    trigger3DLifecycle('http');
    notify();
    return res;
  },

  executePost(name: string, status: 'online' | 'offline'): SimulatedHttpResult {
    const trimmed = name.trim();
    if (!trimmed) {
      const errRes: SimulatedHttpResult = {
        method: 'POST',
        endpoint: '/api/devices',
        status: 400,
        statusText: '400 Bad Request',
        latencyMs: 24,
        body: { error: 'Validation failed: device name is required.' },
        note: 'Rejected invalid payload before database insert.',
        timestamp: nowLabel(),
      };
      state = {
        ...state,
        lastHttpResult: errRes,
        dbQueryLog: [
          {
            id: `${Date.now()}-post-err`,
            op: 'INSERT /api/devices',
            success: false,
            detail: '400 Bad Request (empty name)',
          },
          ...state.dbQueryLog.slice(0, 7),
        ],
      };
      notify();
      return errRes;
    }

    const created: SimulatedDeviceRecord = {
      id: state.nextId,
      name: trimmed,
      status,
    };
    const nextDevices = [...state.devices, created];
    const res: SimulatedHttpResult = {
      method: 'POST',
      endpoint: '/api/devices',
      status: 201,
      statusText: '201 Created',
      latencyMs: 54,
      body: created,
      note: `Inserted record #${created.id} into simulated collection.`,
      timestamp: nowLabel(),
    };
    state = {
      ...state,
      devices: nextDevices,
      nextId: state.nextId + 1,
      lastHttpResult: res,
      dbQueryLog: [
        {
          id: `${Date.now()}-post`,
          op: `INSERT #${created.id}`,
          success: true,
          detail: `Created "${created.name}" (${created.status})`,
        },
        ...state.dbQueryLog.slice(0, 7),
      ],
    };
    trigger3DLifecycle('http');
    notify();
    return res;
  },

  executePut(id: number, status: 'online' | 'offline', name?: string): SimulatedHttpResult {
    const existing = state.devices.find((d) => d.id === id);
    if (!existing) {
      const errRes: SimulatedHttpResult = {
        method: 'PUT',
        endpoint: `/api/devices/${id}`,
        status: 404,
        statusText: '404 Not Found',
        latencyMs: 29,
        body: { error: `Device #${id} not found.` },
        note: 'Target record does not exist in simulated collection.',
        timestamp: nowLabel(),
      };
      state = {
        ...state,
        lastHttpResult: errRes,
        dbQueryLog: [
          {
            id: `${Date.now()}-put-err`,
            op: `UPDATE #${id}`,
            success: false,
            detail: '404 Not Found',
          },
          ...state.dbQueryLog.slice(0, 7),
        ],
      };
      notify();
      return errRes;
    }

    const updated: SimulatedDeviceRecord = {
      id: existing.id,
      name: name?.trim() ? name.trim() : existing.name,
      status,
    };
    const nextDevices = state.devices.map((d) => (d.id === id ? updated : d));
    const res: SimulatedHttpResult = {
      method: 'PUT',
      endpoint: `/api/devices/${id}`,
      status: 200,
      statusText: '200 OK',
      latencyMs: 46,
      body: updated,
      note: `Updated record #${id} in simulated collection.`,
      timestamp: nowLabel(),
    };
    state = {
      ...state,
      devices: nextDevices,
      lastHttpResult: res,
      dbQueryLog: [
        {
          id: `${Date.now()}-put`,
          op: `UPDATE #${id}`,
          success: true,
          detail: `${updated.name} → ${updated.status}`,
        },
        ...state.dbQueryLog.slice(0, 7),
      ],
    };
    trigger3DLifecycle('http');
    notify();
    return res;
  },

  executeDelete(id: number): SimulatedHttpResult {
    const existing = state.devices.find((d) => d.id === id);
    if (!existing) {
      const errRes: SimulatedHttpResult = {
        method: 'DELETE',
        endpoint: `/api/devices/${id}`,
        status: 404,
        statusText: '404 Not Found',
        latencyMs: 27,
        body: { error: `Device #${id} not found.` },
        note: 'Cannot delete missing record.',
        timestamp: nowLabel(),
      };
      state = {
        ...state,
        lastHttpResult: errRes,
        dbQueryLog: [
          {
            id: `${Date.now()}-del-err`,
            op: `DELETE #${id}`,
            success: false,
            detail: '404 Not Found',
          },
          ...state.dbQueryLog.slice(0, 7),
        ],
      };
      notify();
      return errRes;
    }

    const nextDevices = state.devices.filter((d) => d.id !== id);
    const res: SimulatedHttpResult = {
      method: 'DELETE',
      endpoint: `/api/devices/${id}`,
      status: 204,
      statusText: '204 No Content',
      latencyMs: 41,
      body: null,
      note: `Deleted record #${id}. HTTP 204 returns no response body.`,
      timestamp: nowLabel(),
    };
    state = {
      ...state,
      devices: nextDevices,
      lastHttpResult: res,
      dbQueryLog: [
        {
          id: `${Date.now()}-del`,
          op: `DELETE #${id}`,
          success: true,
          detail: `Removed "${existing.name}"`,
        },
        ...state.dbQueryLog.slice(0, 7),
      ],
    };
    trigger3DLifecycle('http');
    notify();
    return res;
  },

  toggleWsClient(clientId: SimulatedWsClient['id']) {
    state = {
      ...state,
      wsClients: state.wsClients.map((c) =>
        c.id === clientId ? { ...c, connected: !c.connected } : c
      ),
    };
    notify();
  },

  setWsLatency(ms: number) {
    state = { ...state, wsLatencyMs: ms };
    notify();
  },

  broadcastWsEvent(from: string, payloadObj: Record<string, unknown>) {
    const payload = JSON.stringify(payloadObj);
    const deliver = () => {
      const msg: SimulatedWsMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        from,
        payload,
        receivedAt: nowLabel(),
      };
      state = {
        ...state,
        wsClients: state.wsClients.map((c) =>
          c.connected && c.subscribed
            ? { ...c, messages: [msg, ...c.messages.slice(0, 5)] }
            : c
        ),
      };
      trigger3DLifecycle('ws');
      notify();
    };

    if (typeof window !== 'undefined' && state.wsLatencyMs > 0) {
      window.setTimeout(deliver, state.wsLatencyMs);
    } else {
      deliver();
    }
  },
};

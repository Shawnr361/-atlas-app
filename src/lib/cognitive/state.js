// ============================================================
// LAYER 0: FOUNDATION — Unified Cognitive State
// ============================================================
// Single internal state that every capability reads from and writes to.
// Rather than passing information between disconnected modules, every
// brain, memory system, perception input, and action updates and reads
// from this same evolving cognitive state — the "unified consciousness."
// ============================================================

const state = {
  // Working memory — ephemeral, current conversation context
  working: {
    lastInput: null,
    lastResponse: null,
    timestamp: null,
    activeBrains: [],
    pendingActions: [],
  },

  // Current session
  session: {
    startTime: Date.now(),
    interactions: 0,
    brainsUsed: new Set(),
    memoryRoutes: new Set(),
  },

  // Cognitive metrics — continuously updated
  metrics: {
    totalInteractions: 0,
    averageLatency: 0,
    accuracyScore: 0,
    brainUsage: {},
    memoryUsage: {},
    toolSuccessRate: 0,
    evolutionProposals: 0,
    capabilitiesInstalled: 0,
  },

  // Current task queue
  taskQueue: [],

  // Active agents
  agents: [],

  // Pending approval requests
  pendingApprovals: [],

  // Evolution state
  evolution: {
    lastCheck: null,
    activeProposals: 0,
    appliedChanges: 0,
    revertedChanges: 0,
  },

  // Perception state
  perception: {
    cameraActive: false,
    micActive: false,
    clipboardAvailable: typeof navigator !== 'undefined' && !!navigator.clipboard,
    screenCaptureActive: false,
  },

  // Knowledge graph cache
  knowledgeCache: new Map(),

  // Active model — not tied to a single LLM
  activeModel: 'automatic',

  // Connected devices
  devices: [],
};

export function getCognitiveState() {
  return state;
}

export function updateState(path, value) {
  const keys = path.split('.');
  let obj = state;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!obj[keys[i]]) obj[keys[i]] = {};
    obj = obj[keys[i]];
  }
  obj[keys[keys.length - 1]] = value;
}

export function resetWorkingMemory() {
  state.working = {
    lastInput: null,
    lastResponse: null,
    timestamp: null,
    activeBrains: [],
    pendingActions: [],
  };
}

export function recordBrainUsage(brainId) {
  state.metrics.brainUsage[brainId] = (state.metrics.brainUsage[brainId] || 0) + 1;
  state.session.brainsUsed.add(brainId);
}

export function recordMemoryRoute(memoryType) {
  state.metrics.memoryUsage[memoryType] = (state.metrics.memoryUsage[memoryType] || 0) + 1;
  state.session.memoryRoutes.add(memoryType);
}

export function setActiveModel(model) {
  state.activeModel = model;
}

export function registerDevice(device) {
  const existing = state.devices.find(d => d.id === device.id);
  if (!existing) {
    state.devices.push(device);
  } else {
    Object.assign(existing, device);
  }
}
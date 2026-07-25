// ============================================================
// LAYER 5: ORCHESTRATION — The Unified Cognitive Engine
// ============================================================
// Integrates reasoning, memory, perception, planning, learning, coding,
// and autonomous optimization into a single continuously improving
// architecture. Runs with asyncio-equivalent parallelism (Promise.all).
// Not tied to a single agent, single LLM, or single interface.
// Maintains a single internal cognitive state.
// The nanobots render 3D with every response — preserved from the
// existing architecture.
// ============================================================

import { base44 } from '@/api/base44Client';
import { enforceRules } from './rules';
import { getCognitiveState, updateState, recordBrainUsage } from './state';
import { routeInput, executeBrainsInParallel, synthesizeResponse, BRAIN_CONFIGS } from './brains';
import { routeMemory } from './memory';
import { needsVerification, verifyInformation } from './verification';
import { checkEvolutionOpportunity } from './evolution';
import { analyzeForNanotech } from '@/lib/nanotechEngine';

export async function runCognitivePipeline(input, context = {}) {
  const startTime = Date.now();
  const state = getCognitiveState();

  // === Layer 0: Rule enforcement ===
  enforceRules({ action: 'process_input', description: 'Process user input' }, { approved: true });

  // === Layer 0: Log to audit ===
  try {
    await base44.entities.AuditLog.create({
      action: 'cognitive_pipeline',
      category: 'Action',
      description: `Processing: ${input.substring(0, 200)}`,
      brain: 'executive',
      approved: true,
      risk_level: 'None',
    });
  } catch {}

  // === Layer 1: Update unified cognitive state ===
  state.working.lastInput = input;
  state.working.timestamp = Date.now();
  state.metrics.totalInteractions++;
  state.session.interactions++;

  // === Layer 5: Executive brain routes input (asyncio equivalent) ===
  const routing = await routeInput(state, input, context);
  state.working.activeBrains = routing.brains || ['reasoning'];

  // === Layer 1: Activate brains in parallel (asyncio multitasking) ===
  const brainResults = await executeBrainsInParallel(
    routing.brains || ['reasoning'],
    state,
    input,
    { brainContext: context }
  );

  // === Layer 4: Verification (if needed) ===
  let verified = null;
  if (routing.needs_verification || needsVerification(input)) {
    try {
      verified = await verifyInformation(input, brainResults);
    } catch {}
  }

  // === Layer 1: Synthesize response ===
  const synthesis = await synthesizeResponse(input, brainResults, routing, verified);

  // === Layer 1: Route memory ===
  try {
    await routeMemory(input, synthesis.response, routing);
  } catch {}

  // === Layer 4: Evolution check (non-blocking — fire and forget) ===
  checkEvolutionOpportunity(input, synthesis.response).catch(() => {});

  // === Layer 3: Record performance metric ===
  const latency = Date.now() - startTime;
  try {
    await base44.entities.PerformanceMetric.create({
      metric_name: 'pipeline_latency',
      metric_type: 'Latency',
      value: latency,
      unit: 'ms',
      brain: 'executive',
      context: input.substring(0, 100),
    });
  } catch {}

  // Update state metrics
  const prevAvg = state.metrics.averageLatency;
  const count = state.metrics.totalInteractions;
  state.metrics.averageLatency = (prevAvg * (count - 1) + latency) / count;

  // === Nanotech viz — nanobots render 3D with EVERY response ===
  let vizType = synthesis.vizType || 'ambient';
  let simParams = null;
  try {
    const nanoResult = analyzeForNanotech(synthesis.response, input);
    if (nanoResult?.vizType) vizType = nanoResult.vizType;
    if (nanoResult?.simParams) simParams = nanoResult.simParams;
  } catch {}

  return {
    response: synthesis.response,
    vizType,
    simParams,
    metadata: {
      brainsUsed: routing.brains || ['reasoning'],
      memoryRoutes: routing.memory_routes || ['conversation', 'working'],
      verified: !!verified,
      confidence: synthesis.confidence || 0.7,
      evolutionTriggered: true,
      latency,
      routing: routing.reasoning || 'Heuristic routing',
    },
  };
}

// Async task scheduler — concurrent multitasking (asyncio equivalent)
// Tasks run in parallel with a concurrency limit, so multiple brains,
// memory writes, and background operations execute simultaneously.
const MAX_CONCURRENT = 5;
const taskQueue = [];
let activeCount = 0;

export function scheduleTask(task, priority = 'normal') {
  const priorities = { low: 3, normal: 2, high: 1, critical: 0 };
  taskQueue.push({ ...task, priority: priorities[priority] || 2, addedAt: Date.now() });
  taskQueue.sort((a, b) => a.priority - b.priority || a.addedAt - b.addedAt);
  processQueue();
}

async function processQueue() {
  // Fill all available concurrency slots
  while (activeCount < MAX_CONCURRENT && taskQueue.length > 0) {
    const task = taskQueue.shift();
    activeCount++;

    // Fire task without awaiting — concurrent execution
    task.execute()
      .catch(async (e) => {
        try {
          await base44.entities.AuditLog.create({
            action: 'task_error',
            category: 'Action',
            description: `Task failed: ${e.message}`,
            brain: task.brain || 'executive',
            approved: true,
            risk_level: 'Low',
          });
        } catch {}
      })
      .finally(() => {
        activeCount--;
        // If more tasks are queued, keep draining
        if (taskQueue.length > 0) processQueue();
      });
  }
}

export function getEngineStatus() {
  const state = getCognitiveState();
  return {
    totalInteractions: state.metrics.totalInteractions,
    averageLatency: Math.round(state.metrics.averageLatency),
    brainsUsed: Array.from(state.session.brainsUsed),
    memoryRoutesUsed: Array.from(state.session.memoryRoutes),
    activeProposals: state.evolution.activeProposals,
    appliedChanges: state.evolution.appliedChanges,
    revertedChanges: state.evolution.revertedChanges,
    pendingTasks: taskQueue.length,
    activeTasks: activeCount,
    maxConcurrency: MAX_CONCURRENT,
    multitasking: activeCount > 0,
    availableBrains: BRAIN_CONFIGS.length,
    brainUsage: { ...state.metrics.brainUsage },
    memoryUsage: { ...state.metrics.memoryUsage },
  };
}
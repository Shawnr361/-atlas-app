/**
 * ATLAS Researcher Engine
 *
 * A continuous self-improvement system that uses internet research to
 * learn about every aspect of ATLAS's build — nanobot displays, response
 * quality, visual rendering, memory systems, sensory awareness, etc.
 *
 * The researcher periodically picks an aspect, searches the internet for
 * the latest techniques and best practices, and stores the findings as
 * KnowledgeNode entries. This makes ATLAS sharper and more intelligent
 * with every research cycle.
 *
 * Research aspects:
 *   - Nanobot 3D display techniques
 *   - Conversational response quality
 *   - Three.js visual rendering optimization
 *   - Memory & learning systems
 *   - Sensory awareness & ambient intelligence
 *   - Self-evolution & autonomous improvement
 *   - Creative visualization & generative patterns
 *   - Pipeline optimization & latency reduction
 */
import { base44 } from '@/api/base44Client';

const RESEARCH_ASPECTS = [
  {
    id: 'nanobot_display',
    label: 'Nanobot 3D Display Techniques',
    query: 'latest techniques for 3D nanobot swarm visualizations using Three.js particle systems and procedural geometry in 2025-2026',
  },
  {
    id: 'response_quality',
    label: 'Conversational AI Response Quality',
    query: 'best practices for improving conversational AI response quality natural language generation and personality consistency 2025',
  },
  {
    id: 'visual_rendering',
    label: 'Three.js Rendering Optimization',
    query: 'Three.js WebGL performance optimization shader techniques and real-time rendering improvements 2025 2026',
  },
  {
    id: 'memory_system',
    label: 'AI Memory & Learning Systems',
    query: 'AI memory systems persistent learning knowledge graphs and contextual recall techniques 2025',
  },
  {
    id: 'sensory_awareness',
    label: 'Ambient Intelligence & Sensing',
    query: 'ambient intelligence environmental sensing device APIs and context-aware computing techniques 2025',
  },
  {
    id: 'self_evolution',
    label: 'Self-Evolving AI Systems',
    query: 'self-improving AI systems autonomous optimization evolutionary algorithms and meta-learning 2025 2026',
  },
  {
    id: 'creative_visualization',
    label: 'Generative 3D Art & Patterns',
    query: 'generative 3D art procedural geometry creative pattern generation and computational aesthetics 2025',
  },
  {
    id: 'pipeline_optimization',
    label: 'Response Pipeline Architecture',
    query: 'AI response pipeline architecture parallel processing latency reduction and real-time system design 2025',
  },
];

let researchInterval = null;
let lastResearchTime = 0;
let currentAspectIndex = 0;
const RESEARCH_COOLDOWN = 90 * 60 * 1000; // 90 minutes between cycles
const STORAGE_KEY = 'atlas_researcher_state';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { lastTime: 0, aspectIndex: 0, totalRuns: 0 };
  } catch {
    return { lastTime: 0, aspectIndex: 0, totalRuns: 0 };
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function getResearchAspects() {
  return RESEARCH_ASPECTS;
}

export function getResearcherStatus() {
  const state = loadState();
  const nextAspect = RESEARCH_ASPECTS[state.aspectIndex % RESEARCH_ASPECTS.length];
  const timeSinceLast = Date.now() - state.lastTime;
  const timeUntilNext = Math.max(0, RESEARCH_COOLDOWN - timeSinceLast);
  return {
    running: researchInterval !== null,
    totalRuns: state.totalRuns || 0,
    lastRun: state.lastTime || null,
    nextAspect: nextAspect?.label || null,
    timeUntilNext: Math.round(timeUntilNext / 1000),
  };
}

/**
 * Trigger a research cycle for a specific aspect (or the next one in rotation).
 */
export async function triggerResearch(aspectId) {
  const state = loadState();

  let aspect;
  if (aspectId) {
    aspect = RESEARCH_ASPECTS.find((a) => a.id === aspectId);
  } else {
    aspect = RESEARCH_ASPECTS[state.aspectIndex % RESEARCH_ASPECTS.length];
    state.aspectIndex = (state.aspectIndex + 1) % RESEARCH_ASPECTS.length;
  }

  if (!aspect) return null;

  try {
    const res = await base44.functions.invoke('atlasResearcher', {
      aspect: aspect.label,
      query: aspect.query,
    });

    state.lastTime = Date.now();
    state.totalRuns = (state.totalRuns || 0) + 1;
    saveState(state);
    lastResearchTime = state.lastTime;

    return res.data;
  } catch (e) {
    console.error('[RESEARCHER] Research failed:', e?.message || e);
    return null;
  }
}

/**
 * Start the background researcher — runs an initial cycle after 30s,
 * then continues every 90 minutes, cycling through all aspects.
 */
export function startResearcher() {
  if (researchInterval) return;

  const state = loadState();
  lastResearchTime = state.lastTime || 0;

  // Initial research after 30 seconds (gives the app time to settle)
  setTimeout(() => {
    const s = loadState();
    if (Date.now() - (s.lastTime || 0) >= RESEARCH_COOLDOWN) {
      triggerResearch();
    }
  }, 30000);

  // Check every 5 minutes if it's time for another cycle
  researchInterval = setInterval(() => {
    if (Date.now() - lastResearchTime >= RESEARCH_COOLDOWN) {
      triggerResearch();
    }
  }, 5 * 60 * 1000);
}

export function stopResearcher() {
  if (researchInterval) {
    clearInterval(researchInterval);
    researchInterval = null;
  }
}

/**
 * Get recent research findings stored as KnowledgeNodes.
 */
export async function getRecentResearch(limit = 10) {
  try {
    return await base44.entities.KnowledgeNode.filter(
      { source: 'Verification' },
      '-created_date',
      limit
    );
  } catch {
    return [];
  }
}
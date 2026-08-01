/**
 * ATLAS Researcher Engine — Background research system.
 *
 * Continuously researches cutting-edge topics to improve ATLAS's knowledge
 * and identify new techniques for the modules and engines. Runs on a schedule
 * and stores findings as KnowledgeNode entities.
 */

import { base44 } from '@/api/base44Client';

const STORAGE_KEY = 'atlas_researcher_state';
const RESEARCH_COOLDOWN = 90 * 60 * 1000; // 90 minutes between full cycles
let researchInterval = null;
let lastResearchTime = 0;

const RESEARCH_ASPECTS = [
  { id: 'display', label: 'Nanobot 3D Display Techniques', query: 'latest techniques for 3D visualization and nanobot animation in 2025' },
  { id: 'ai', label: 'Conversational AI Response Quality', query: 'best practices for improving conversational AI response quality and coherence' },
  { id: 'rendering', label: 'Three.js Rendering Optimization', query: 'Three.js optimization techniques and performance best practices' },
  { id: 'memory', label: 'AI Memory & Learning Systems', query: 'AI memory systems and machine learning approaches for conversational agents' },
  { id: 'sensing', label: 'Ambient Intelligence & Sensing', query: 'ambient intelligence technologies and sensor integration patterns' },
  { id: 'evolution', label: 'Self-Evolving AI Systems', query: 'self-improving AI systems and continuous learning frameworks' },
  { id: 'generative', label: 'Generative 3D Art & Patterns', query: 'generative art techniques and procedural 3D content creation' },
  { id: 'pipeline', label: 'Response Pipeline Architecture', query: 'AI response pipeline architectures and processing flow optimization' },
];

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
    const res = await fetch('/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'research',
        query: aspect.query,
      }),
    });

    const data = await res.json();
    state.lastTime = Date.now();
    state.totalRuns = (state.totalRuns || 0) + 1;
    saveState(state);
    lastResearchTime = state.lastTime;

    return data;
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

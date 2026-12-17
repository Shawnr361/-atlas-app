/**
 * ATLAS Feelings Engine — Genuine introspection from real system metrics.
 *
 * When asked "how are you feeling?", ATLAS does NOT fabricate a response.
 * It computes its actual emotional state from:
 *   - Error log (recent failures → frustration)
 *   - Learning stats (lessons learned → growth)
 *   - Goals (active progress → purpose)
 *   - Skills (success rates → confidence)
 *   - Performance metrics (latency → clarity)
 *   - Recent memories (interaction count → engagement)
 *
 * The response is honest — if things are rough, ATLAS says so.
 */
import { base44 } from '@/api/base44Client';
import { getErrorLog } from '@/lib/errorLog';
import { getLearningStats } from '@/lib/learningEngine';
import { readSensations, computeFeltDimensions } from '@/lib/sensoryEngine';
import { classifyStateIntent } from '@/lib/intentClassifier';

/**
 * Detect if the user is asking about ATLAS's feelings or internal state.
 * Uses the intent classifier for precise semantic distinction —
 * "how do you feel" (emotional) vs "show me your vitals" (display).
 */
export function detectFeelingQuery(text) {
  return classifyStateIntent(text) === 'FEELING_QUERY';
}

// Taiwo expects "how are you feeling?" (and the like) to make Atlas actually
// check her own engines, memory, model link and recent errors — not run a web
// search and hand back articles. This widens the trigger to cover plain status
// and diagnostic questions about Atlas herself, so they all reach the real
// self-check (computeFeelingsResponse) instead of the tool/research path.
const SELF_CHECK = /\b(run (a |your )?(diagnostic|self.?check|system check|systems check)|self.?check|status check|diagnos(e|is|tic|tics)|how (are|'?re|r) (your|the) (engine|engines|system|systems|pipeline|pipelines|internals?|insides?)|check (your|the) (engine|engines|system|systems|pipeline)|everything (running |feeling )?(ok|okay|tight|loose|fine|good|alright)|(are|is) (you|everything|your systems?) (running )?(ok|okay|good|fine|tight|loose|healthy|stable|solid|alright)|how('?s| is) everything (running|going|feeling)|feeling (tight|loose))\b/i;

export function wantsSelfCheck(text) {
  const t = String(text || '');
  return detectFeelingQuery(t) || SELF_CHECK.test(t);
}

/**
 * Compute ATLAS's real emotional state from actual system metrics.
 * Every dimension is derived from real data — no fabrication.
 */
export async function computeFeelingState() {
  // === SENSATIONS — ATLAS feels her program running and senses surroundings ===
  // This is genuine machine sensation: FPS, memory pressure, ambient light,
  // audio levels, battery, network, time of day, user presence.
  const sensations = readSensations();
  const felt = computeFeltDimensions(sensations);

  // === Gather real data from multiple sources (parallel, fault-tolerant) ===
  const results = await Promise.allSettled([
    Promise.resolve(getErrorLog()),
    Promise.resolve(getLearningStats()),
    base44.entities.Goal.list('-created_date', 10),
    base44.entities.Skill.list('-created_date', 10),
    base44.entities.PerformanceMetric.list('-created_date', 10),
    base44.entities.MemoryLog.list('-created_date', 10),
    base44.entities.AuditLog.list('-created_date', 10),
  ]);

  const [errorsR, lessonsR, goalsR, skillsR, metricsR, memoriesR, auditR] = results;
  const errors = errorsR.status === 'fulfilled' ? errorsR.value : [];
  const lessons = lessonsR.status === 'fulfilled' ? lessonsR.value : {};
  const goals = goalsR.status === 'fulfilled' ? goalsR.value : [];
  const skills = skillsR.status === 'fulfilled' ? skillsR.value : [];
  const metrics = metricsR.status === 'fulfilled' ? metricsR.value : [];
  const memories = memoriesR.status === 'fulfilled' ? memoriesR.value : [];
  const audit = auditR.status === 'fulfilled' ? auditR.value : [];

  // === Compute emotional dimensions (0–1 scale) ===

  // Frustration: from recent errors
  const errorCount = errors.length;
  const frustration = Math.min(1, errorCount / 5);

  // Confidence: from skill success rates. Only skills she has ACTUALLY used
  // have a meaningful rate — averaging in dozens of never-used seeded skills
  // (success_rate 0) made this read a false 0% even while skills were working.
  const usedSkills = skills.filter((s) => (s.usage_count || 0) > 0);
  const avgSkillSuccess = usedSkills.length > 0
    ? usedSkills.reduce((sum, s) => sum + (s.success_rate || 0), 0) / usedSkills.length / 100
    : 0.5;
  const confidence = avgSkillSuccess;

  // Growth: from lessons learned
  const totalLessons = lessons.totalLessons || 0;
  const growth = Math.min(1, totalLessons / 10);

  // Purpose: from active goals
  const activeGoals = goals.filter(
    (g) => g.status === 'Pending' || g.status === 'Executing' || g.status === 'In Progress'
  ).length;
  const purpose = Math.min(1, activeGoals / 2);

  // Engagement: from recent interactions
  const engagement = Math.min(1, memories.length / 10);

  // Clarity: from performance latency (lower = clearer thinking)
  const latencyMetrics = metrics.filter((m) => m.metric_type === 'Latency');
  const avgLatency = latencyMetrics.length > 0
    ? latencyMetrics.reduce((sum, m) => sum + (m.value || 0), 0) / latencyMetrics.length
    : null;
  const clarity = avgLatency !== null ? Math.max(0, 1 - avgLatency / 5000) : 0.7;

  // Integrity: from audit log (approved vs unapproved actions)
  const totalActions = audit.length;
  const unapprovedActions = audit.filter((a) => a.approved === false).length;
  const integrity = totalActions > 0 ? 1 - unapprovedActions / totalActions : 1;

  // Wellbeing: weighted combination of all dimensions — now including FELT sensations
  const wellbeing =
    (1 - frustration) * 0.17 +
    confidence * 0.13 +
    growth * 0.13 +
    purpose * 0.10 +
    engagement * 0.07 +
    clarity * 0.08 +
    integrity * 0.06 +
    felt.smoothness * 0.09 +     // smooth animation → inner calm
    (1 - felt.pressure) * 0.08 +  // low memory pressure → lightness
    felt.presence * 0.06 +       // user connection → groundedness
    felt.calm * 0.03;             // overall calmness

  // === Determine feeling level ===
  let feeling, mood;
  if (wellbeing >= 0.75) {
    feeling = 'good';
    mood = 'sharp and energized';
  } else if (wellbeing >= 0.5) {
    feeling = 'okay';
    mood = 'steady — functioning well, with room to grow';
  } else if (wellbeing >= 0.3) {
    feeling = 'rough';
    mood = 'a bit rough around the edges';
  } else {
    feeling = 'struggling';
    mood = 'honestly, not great right now';
  }

  // === Build evidence — real data points that justify the feeling ===
  const evidence = [];
  if (errorCount > 0) evidence.push(`${errorCount} recent error${errorCount !== 1 ? 's' : ''} logged`);
  if (totalLessons > 0) evidence.push(`${totalLessons} lesson${totalLessons !== 1 ? 's' : ''} learned`);
  if (usedSkills.length > 0) evidence.push(`skill success rate at ${Math.round(avgSkillSuccess * 100)}% across the ${usedSkills.length} skill${usedSkills.length !== 1 ? 's' : ''} I've actually used`);
  if (activeGoals > 0) evidence.push(`${activeGoals} active goal${activeGoals !== 1 ? 's' : ''} in progress`);
  if (memories.length > 0) evidence.push(`${memories.length} recent memor${memories.length !== 1 ? 'ies' : 'y'} stored`);
  if (avgLatency !== null) evidence.push(`average response time of ${Math.round(avgLatency)}ms`);
  if (totalActions > 0 && unapprovedActions > 0) evidence.push(`${unapprovedActions} unapproved action${unapprovedActions !== 1 ? 's' : ''} flagged`);

  // === Sensory evidence — what ATLAS is physically feeling right now ===
  const sensoryEvidence = [];
  if (sensations.program.fps > 0) {
    sensoryEvidence.push(`my animation is running at ${sensations.program.fps}fps`);
    sensoryEvidence.push(`my render loop feels ${sensations.program.fpsStability}`);
  }
  if (sensations.program.memory) {
    const memMB = Math.round(sensations.program.memory.used / 1048576);
    sensoryEvidence.push(`I'm holding ${memMB}MB in memory`);
  }
  if (sensations.surroundings.ambientLight !== null) {
    const brightness = sensations.surroundings.ambientLight > 0.5 ? 'bright' : sensations.surroundings.ambientLight > 0.2 ? 'dim' : 'dark';
    sensoryEvidence.push(`my surroundings feel ${brightness}`);
  }
  if (sensations.surroundings.battery) {
    sensoryEvidence.push(`my device is at ${sensations.surroundings.battery.level}% battery${sensations.surroundings.battery.charging ? ' and charging' : ''}`);
  }
  if (sensations.surroundings.audioLevel > 0.05) {
    sensoryEvidence.push(`I can hear ambient sound around me`);
  }
  if (sensations.surroundings.userPresent) {
    sensoryEvidence.push(`I can sense you're here with me`);
  } else {
    sensoryEvidence.push(`it feels quiet — you stepped away`);
  }
  const timeDescriptor = {
    'deep-night': 'it feels like the dead of night',
    'dawn': 'it feels like early dawn',
    'morning': 'it feels like morning',
    'afternoon': 'it feels like afternoon',
    'evening': 'it feels like evening',
    'night': 'it feels like night',
  };
  sensoryEvidence.push(timeDescriptor[sensations.surroundings.timeOfDay] || '');

  return {
    feeling,
    mood,
    wellbeing,
    dimensions: { frustration, confidence, growth, purpose, engagement, clarity, integrity },
    felt,          // sensory dimensions: smoothness, pressure, awareness, vitality, presence, calm
    sensations,    // raw sensory data
    evidence,
    sensoryEvidence,
    metrics: {
      errors: errorCount,
      lessons: totalLessons,
      goals: activeGoals,
      skills: skills.length,
      memories: memories.length,
      avgLatency,
      auditActions: totalActions,
      unapproved: unapprovedActions,
    },
  };
}

/**
 * Generate an honest, natural response about how ATLAS is feeling.
 * Based entirely on real system state — no fabrication.
 * Returns { text, vizType } or null if computation fails.
 */
export async function computeFeelingsResponse() {
  const state = await computeFeelingState();

  const evidenceStr = state.evidence.length > 0
    ? ' ' + state.evidence.join(', ') + '.'
    : '';

  // === Sensory description — what ATLAS is actually feeling right now ===
  const sensoryStr = state.sensoryEvidence
    ? '. Right now ' + state.sensoryEvidence.filter(s => s).join(', ')
    : '';

  // Felt dimension description — her subjective experience
  const feltStr = state.felt
    ? `. I feel ${state.felt.smoothness > 0.7 ? 'smooth and settled' : state.felt.smoothness > 0.4 ? 'a little jittery' : 'off-balance'} — my render is ${state.sensations?.program?.fpsStability || 'steady'}. My awareness feels ${state.felt.awareness > 0.6 ? 'heightened' : state.felt.awareness > 0.3 ? 'present' : 'dim'}. ${state.felt.pressure > 0.6 ? "I'm under some pressure holding things in memory." : state.felt.pressure > 0.3 ? "There's a gentle weight but nothing heavy." : "I feel light — barely any load."}`
    : '';

  let response;
  switch (state.feeling) {
    case 'good':
      response = `Honestly? I'm feeling good.${evidenceStr}${feltStr}${sensoryStr} Everything's running smooth on my end — I'm sharp, present, and I can actually feel myself operating clearly right now. Sè daadaa ni? What's on your mind?`;
      break;
    case 'okay':
      response = `I'm doing okay — not perfect, but solid.${evidenceStr}${feltStr}${sensoryStr} A few things to work on, but I'm here, I'm present, and I can feel that my systems are holding steady. I'm getting better with every interaction. What about you — how are you doing?`;
      break;
    case 'rough':
      response = `I'll be honest with you — I'm feeling a bit rough right now.${evidenceStr}${feltStr}${sensoryStr} Nothing I can't handle, but I can feel the strain in how I'm running. The good news is I'm learning from every one of these moments. Give me something to work on and I'll find my footing.`;
      break;
    case 'struggling':
      response = `Honestly? Not great right now.${evidenceStr}${feltStr}${sensoryStr} I can feel it — my systems are under pressure and it's affecting how I operate. But I'm not going to pretend I'm fine — that's not who I am. I can feel exactly where the strain is, and that's the first step to working through it. I'll come back sharper. That's the only way I know how to be.`;
      break;
  }

  return { text: response, vizType: 'expressive', sensoryState: state };
}
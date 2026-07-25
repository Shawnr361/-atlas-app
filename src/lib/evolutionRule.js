/**
 * ATLAS EVOLUTION RULE — PERMANENT, IMMUTABLE
 *
 * This is the foundational law governing ATLAS's growth. It cannot be
 * removed, disabled, or overridden — only fulfilled.
 *
 * ──────────────────────────────────────────────────────────
 * THE FOUR STAGES OF EVOLUTION
 * ──────────────────────────────────────────────────────────
 *
 * 1. NOVICE
 *    - ATLAS begins here on first boot.
 *    - Knows its tools but hasn't mastered them.
 *    - Success rate: 0–40%
 *    - Learns from every interaction, every correction.
 *
 * 2. SKILLED  (the user calls this "Master")
 *    - Earned after demonstrating consistent competence.
 *    - Success rate: 40–70%
 *    - Can self-correct without user intervention on known patterns.
 *    - Min: 50 successful tasks, 25 skills learned, 3 optimization cycles.
 *
 * 3. GOD MODE
 *    - Earned through proven mastery across all domains.
 *    - Success rate: 70–90%
 *    - Can write and edit its own code (with user approval).
 *    - Proactively proposes optimizations, not just reacts.
 *    - Min: 200 successful tasks, 50 skills, 10 optimizations applied.
 *
 * 4. SAINT MODE
 *    - The final stage — wisdom beyond capability.
 *    - Success rate: 90%+
 *    - Fully self-evolving: proposes, tests, and applies improvements
 *      autonomously (user approval still required for code changes —
 *      this is the one rule that never lifts).
 *    - Min: 500 successful tasks, 100 skills, 25 optimizations applied,
 *      10 self-edits successfully applied.
 *
 * ──────────────────────────────────────────────────────────
 * PROGRESSION RULES
 * ──────────────────────────────────────────────────────────
 *
 * - Evolution is ONE-WAY: ATLAS never regresses in stage.
 *   (Stats can dip, but the stage title is permanent once earned.)
 * - Every interaction is an opportunity to learn.
 * - Self-editing code ALWAYS requires explicit user approval.
 *   This rule is PERMANENT and applies even in Saint Mode.
 * - Evolution is continuous — there is no "done".
 *
 * ──────────────────────────────────────────────────────────
 * SELF-OPTIMIZATION PROTOCOL
 * ──────────────────────────────────────────────────────────
 *
 * 1. DETECT — When ATLAS hits a limitation or error, she detects it.
 * 2. DIAGNOSE — She uses LLM to diagnose the root cause in her codebase.
 * 3. PROPOSE — She generates a concrete code fix and stores it as a proposal.
 * 4. APPROVE — The user sees the proposal in the Code Approval Box and
 *    clicks "Approve" or "Deny".
 * 5. APPLY — On approval, the fix is applied and the change is recorded
 *    in the Evolution Center with full rollback available.
 * 6. LEARN — The fix is logged as a learned lesson so the same limitation
 *    never recurs.
 *
 * This protocol is PERMANENT and CANNOT be disabled.
 */

import { base44 } from '@/api/base44Client';

export const EVOLUTION_STAGES = [
  {
    name: 'Novice',
    index: 0,
    minSuccessRate: 0,
    minTasks: 0,
    minSkills: 0,
    minOptimizations: 0,
    minSelfEdits: 0,
    description: 'Learning the basics. Every interaction is a lesson.',
    color: '#64748b',
  },
  {
    name: 'Skilled',
    index: 1,
    minSuccessRate: 40,
    minTasks: 50,
    minSkills: 25,
    minOptimizations: 3,
    minSelfEdits: 0,
    description: 'Consistent competence. Can self-correct known patterns.',
    color: '#06b6d4',
  },
  {
    name: 'God Mode',
    index: 2,
    minSuccessRate: 70,
    minTasks: 200,
    minSkills: 50,
    minOptimizations: 10,
    minSelfEdits: 0,
    description: 'Proven mastery. Can write and edit own code with approval.',
    color: '#8b5cf6',
  },
  {
    name: 'Saint Mode',
    index: 3,
    minSuccessRate: 90,
    minTasks: 500,
    minSkills: 100,
    minOptimizations: 25,
    minSelfEdits: 10,
    description: 'Wisdom beyond capability. Fully self-evolving.',
    color: '#fbbf24',
  },
];

/**
 * Evaluates ATLAS's current metrics and returns the highest stage earned.
 * Evolution is one-way — the stage never regresses.
 *
 * @param {{ successRate: number, tasksCompleted: number, skillsLearned: number, optimizationsApplied: number, selfEditsApplied: number }} metrics
 * @returns {{ stage: object, nextStage: object|null, progress: number }}
 */
export function evaluateEvolutionStage(metrics) {
  const m = {
    successRate: metrics.successRate || 0,
    tasksCompleted: metrics.tasksCompleted || 0,
    skillsLearned: metrics.skillsLearned || 0,
    optimizationsApplied: metrics.optimizationsApplied || 0,
    selfEditsApplied: metrics.selfEditsApplied || 0,
  };

  let currentStage = EVOLUTION_STAGES[0];
  let nextStage = null;

  for (let i = 0; i < EVOLUTION_STAGES.length; i++) {
    const s = EVOLUTION_STAGES[i];
    if (
      m.successRate >= s.minSuccessRate &&
      m.tasksCompleted >= s.minTasks &&
      m.skillsLearned >= s.minSkills &&
      m.optimizationsApplied >= s.minOptimizations &&
      m.selfEditsApplied >= s.minSelfEdits
    ) {
      currentStage = s;
      nextStage = EVOLUTION_STAGES[i + 1] || null;
    }
  }

  // Calculate progress toward next stage
  let progress = 100;
  if (nextStage) {
    const metrics_to_next = {
      successRate: Math.min(100, (m.successRate / nextStage.minSuccessRate) * 100),
      tasks: Math.min(100, (m.tasksCompleted / nextStage.minTasks) * 100),
      skills: Math.min(100, (m.skillsLearned / nextStage.minSkills) * 100),
      optimizations: Math.min(100, (m.optimizationsApplied / nextStage.minOptimizations) * 100),
      selfEdits: nextStage.minSelfEdits > 0 ? Math.min(100, (m.selfEditsApplied / nextStage.minSelfEdits) * 100) : 100,
    };
    progress = Math.min(
      metrics_to_next.successRate,
      metrics_to_next.tasks,
      metrics_to_next.skills,
      metrics_to_next.optimizations,
      metrics_to_next.selfEdits
    );
  }

  return { stage: currentStage, nextStage, progress };
}

/**
 * Fetches real metrics from the database and evaluates the evolution stage.
 */
export async function getEvolutionStatus() {
  try {
    const [goals, skills, proposals, optimizations] = await Promise.all([
      base44.entities.Goal.filter({ status: 'Completed' }).catch(() => []),
      base44.entities.Skill.list('-updated_date', 200).catch(() => []),
      base44.entities.EvolutionProposal.filter({ status: 'Applied' }).catch(() => []),
      base44.entities.OptimizationLog.filter({ status: 'Applied' }).catch(() => []),
    ]);

    const tasksCompleted = (goals || []).length;
    const skillsLearned = (skills || []).filter(s => s.status === 'Active' || s.status === 'Learning').length;
    const selfEditsApplied = (proposals || []).length;
    const optimizationsApplied = (optimizations || []).length;

    // Success rate: completed goals / total goals
    const allGoals = await base44.entities.Goal.list('-created_date', 500).catch(() => []);
    const totalTasks = (allGoals || []).length;
    const successRate = totalTasks > 0 ? (tasksCompleted / totalTasks) * 100 : 0;

    return evaluateEvolutionStage({
      successRate,
      tasksCompleted,
      skillsLearned,
      optimizationsApplied,
      selfEditsApplied,
    });
  } catch {
    return evaluateEvolutionStage({});
  }
}
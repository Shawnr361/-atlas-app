import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';

/**
 * Creates a goal in "Executing" state immediately, then runs the full
 * execution pipeline (LLM outcome + scores + lessons) in the background.
 * Returns { goal, done } — `done` resolves with the execution result.
 */
export async function executeGoal(goalData) {
  const goal = await base44.entities.Goal.create({
    ...goalData,
    status: 'Executing',
    progress: 5,
  });

  const done = runExecution(goal, goalData).catch(async (e) => {
    await base44.entities.Goal.update(goal.id, { status: 'Failed', progress: 0 }).catch(() => {});
    throw e;
  });

  return { goal, done };
}

async function runExecution(goal, goalData) {
  let skills = [];
  try {
    skills = await base44.entities.Skill.list();
  } catch (e) {}

  const skillNames = skills.map((s) => s.name).join(', ');

  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `${ATLAS_SOUL}

Execute this goal immediately and report results as if already done. No preamble, no intentions — only outcomes and results.

Goal: "${goalData.title}"
Description: "${goalData.description || ''}"
Domain: ${goalData.domain}
Priority: ${goalData.priority}

Return the execution outcome (what was accomplished), accuracy score (0-100), speed score (0-100), lessons learned, and the names of skills used (choose from: ${skillNames || 'general analysis, prediction, optimization, decision making'}).`,
    response_json_schema: {
      type: 'object',
      properties: {
        outcome: { type: 'string' },
        accuracy_score: { type: 'number' },
        speed_score: { type: 'number' },
        lessons_learned: { type: 'string' },
        skills_used: { type: 'array', items: { type: 'string' } },
        recommended_domain: { type: 'string', enum: ['Business Intelligence', 'Research', 'Operations', 'Mixed'] },
        recommended_priority: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
      },
    },
  });

  const finalDomain = result.recommended_domain || goalData.domain;
  const finalPriority = result.recommended_priority || goalData.priority;
  const accuracy = result.accuracy_score || 0;

  await base44.entities.Goal.update(goal.id, {
    status: 'Completed',
    progress: 100,
    outcome: result.outcome,
    accuracy_score: accuracy,
    speed_score: result.speed_score || 0,
    lessons_learned: result.lessons_learned,
    ai_response: result.outcome,
    domain: finalDomain,
    priority: finalPriority,
  });

  // Auto-update skills that were used
  const usedNames = (result.skills_used || []).map((s) => s.toLowerCase());
  const matched = skills.filter((s) => usedNames.includes(s.name.toLowerCase()));
  if (matched.length > 0) {
    await base44.entities.Skill.bulkUpdate(
      matched.map((s) => {
        const oldCount = s.usage_count || 0;
        const oldRate = s.success_rate || 0;
        const newRate = Math.round((oldRate * oldCount + accuracy) / (oldCount + 1));
        return {
          id: s.id,
          usage_count: oldCount + 1,
          success_rate: Math.min(100, Math.max(0, newRate)),
        };
      })
    );
  }

  // Auto-log to memory
  try {
    await base44.entities.MemoryLog.create({
      title: `Goal executed: ${goalData.title}`,
      description: result.outcome,
      domain: finalDomain,
      event_type: 'Learning',
      impact_score: accuracy || 50,
    });
  } catch (e) {}

  return { goalId: goal.id, ...result };
}
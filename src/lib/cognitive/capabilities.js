// ============================================================
// LAYER 4: EVOLUTION — Capability Manager
// ============================================================
// Renamed from "Skill Manager" — a capability is broader than a skill.
// A capability could be: a module, API, workflow, prompt template,
// model, or composite of all the above. Thinking in terms of capabilities
// gives ATLAS much more flexibility. Capabilities can be composed into
// complex workflows. The AI can create its own tools (with approval).
// ============================================================

import { base44 } from '@/api/base44Client';

export const CAPABILITY_TYPES = [
  { id: 'Module',    description: 'A code module or function' },
  { id: 'API',       description: 'An API integration' },
  { id: 'Workflow',  description: 'A browser automation or multi-step workflow' },
  { id: 'Prompt',    description: 'A prompt template' },
  { id: 'Model',     description: 'A machine learning model' },
  { id: 'Composite', description: 'A combination of multiple capabilities' },
];

export async function createCapability(data) {
  try {
    return await base44.entities.CapabilityRecord.create({
      ...data,
      version: '1.0.0',
      status: 'Draft',
      success_rate: 0,
      usage_count: 0,
      composable: data.composable !== false,
    });
  } catch { return null; }
}

export async function listCapabilities(status) {
  try {
    const query = status ? { status } : {};
    return await base44.entities.CapabilityRecord.filter(query, '-created_date', 100);
  } catch { return []; }
}

export async function getCapability(id) {
  try { return await base44.entities.CapabilityRecord.get(id); }
  catch { return null; }
}

export async function updateCapability(id, data) {
  try { return await base44.entities.CapabilityRecord.update(id, data); }
  catch { return null; }
}

export async function activateCapability(id) {
  try { return await base44.entities.CapabilityRecord.update(id, { status: 'Active' }); }
  catch { return null; }
}

export async function deprecateCapability(id) {
  try { return await base44.entities.CapabilityRecord.update(id, { status: 'Deprecated' }); }
  catch { return null; }
}

export async function recordCapabilityUsage(id, success) {
  try {
    const cap = await base44.entities.CapabilityRecord.get(id);
    if (!cap) return;
    const newCount = (cap.usage_count || 0) + 1;
    const newRate = (((cap.success_rate || 0) * (cap.usage_count || 0)) + (success ? 1 : 0)) / newCount;
    await base44.entities.CapabilityRecord.update(id, { usage_count: newCount, success_rate: newRate });
  } catch {}
}

export async function composeCapabilities(capabilityIds, name, goal) {
  const caps = await Promise.all(capabilityIds.map(id => getCapability(id)));
  const validCaps = caps.filter(c => c);

  return await createCapability({
    name,
    description: `Composite capability: ${validCaps.map(c => c.name).join(' + ')}`,
    type: 'Composite',
    goal,
    required_tools: JSON.stringify(validCaps.map(c => c.name)),
    required_permissions: JSON.stringify(validCaps.flatMap(c => {
      try { return JSON.parse(c.required_permissions || '[]'); }
      catch { return []; }
    })),
    workflow: JSON.stringify(validCaps.map(c => ({ capability: c.name, workflow: c.workflow }))),
    evaluation_criteria: 'Composite success measured by overall task completion',
    source: 'AI-composed',
  });
}

export async function proposeCapability(goal, context = {}) {
  const prompt = `You are ATLAS's Capability Manager. Design a reusable capability for the following goal.

Goal: ${goal}
Context: ${JSON.stringify(context).substring(0, 300)}

Define a capability with:
- name: Short, descriptive name
- description: What it does
- type: Module, API, Workflow, Prompt, Model, or Composite
- required_tools: Tools needed (LLM, web search, file access, etc.)
- required_permissions: Permissions needed
- workflow: Step-by-step workflow
- evaluation_criteria: How to measure success

Respond as JSON.`;

  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          type: { type: 'string' },
          required_tools: { type: 'string' },
          required_permissions: { type: 'string' },
          workflow: { type: 'string' },
          evaluation_criteria: { type: 'string' },
        },
      },
    });

    if (result?.name) {
      return await createCapability({ ...result, goal, source: 'AI-generated' });
    }
  } catch {}

  return null;
}
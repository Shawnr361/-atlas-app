/**
 * ATLAS Module Architect — Frontend detection and invocation.
 *
 * Detects when the user asks ATLAS to create/build/install a new module,
 * capability, or engine that she doesn't currently have. Triggers the
 * backend Module Architect agent to research the web, design the module,
 * and generate real source code for approval.
 */

import { base44 } from '@/api/base44Client';

// === Detect module creation intent ===
const MODULE_INTENT = /\b(create|build|make|install|add|develop|design|implement|set\s*up)\b\s+(?:a\s+|an\s+|the\s+)?(?:new\s+)?(module|engine|capability|feature|tool|integration|specialist|system)\b/i;
const NEED_MODULE = /\b(you\s+(?:don'?t|do\s+not|can'?t|cannot)\s+(?:have|support|do))|(missing|lacking|need\s+a\s+(?:new\s+)?(?:module|engine|capability|feature))|(add\s+(?:the\s+)?(?:ability|capability)\s+to)\b/i;
const CREATE_CAPABILITY = /\b(give\s+you\s+(?:the\s+)?(?:ability|capability|power))|(equip\s+you\s+with)|(enable\s+(?:you|this))\b/i;

export function detectModuleArchitectIntent(text) {
  if (!text || typeof text !== 'string') return null;

  // Direct module creation request
  if (MODULE_INTENT.test(text)) {
    const match = text.match(MODULE_INTENT);
    return {
      action: 'create_module',
      raw: text,
      capability_gap: text,
    };
  }

  // "You don't have X" / "You can't do Y" → create it
  if (NEED_MODULE.test(text) || CREATE_CAPABILITY.test(text)) {
    return {
      action: 'create_module',
      raw: text,
      capability_gap: text,
    };
  }

  // Explicit "build me a module for X" / "create an engine that does Y"
  const buildMatch = text.match(/\b(?:build|create|make|design)\s+(?:me\s+)?(?:a\s+|an\s+)?(?:new\s+)?(.+?)(?:\s+(?:module|engine|tool|system|capability|feature|integration)\b)/i);
  if (buildMatch) {
    return {
      action: 'create_module',
      raw: text,
      capability_gap: buildMatch[1].trim(),
    };
  }

  return null;
}

// === Invoke the Module Architect backend function ===
export async function invokeModuleArchitect(capabilityGap, userInput) {
  const res = await fetch('/api/atlas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'module-architect',
      capability_gap: capabilityGap,
      user_request: userInput || capabilityGap,
    }),
  });
  const data = await res.json();
  return data;
}

// === Apply an approved module — writes code to codebase via GitHub ===
export async function applyModule(mod) {
  const res = await fetch('/api/atlas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'apply-module',
      id: mod?.id,
      file_path: mod?.file_path,
      source_code: mod?.source_code,
      name: mod?.name,
    }),
  });
  const data = await res.json();
  return data;
}

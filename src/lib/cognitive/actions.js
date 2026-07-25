// ============================================================
// LAYER 3: ACTION — Tool Routing, Device Routing, Internet Routing
// ============================================================
// The AI needs capabilities beyond conversation. Every action passes
// through the permissions layer (rules.js). Dangerous actions require
// approval. All actions are logged.
// ============================================================

import { enforceRules } from './rules';
import { base44 } from '@/api/base44Client';

export const ACTION_REGISTRY = [
  { id: 'invoke_llm',      name: 'Invoke LLM',        riskLevel: 'None',     requiresApproval: false, category: 'Tool' },
  { id: 'web_search',      name: 'Web Search',        riskLevel: 'Low',      requiresApproval: false, category: 'Internet' },
  { id: 'send_email',      name: 'Send Email',        riskLevel: 'Medium',   requiresApproval: true,  category: 'External' },
  { id: 'file_upload',     name: 'Upload File',       riskLevel: 'Low',      requiresApproval: false, category: 'Device' },
  { id: 'file_read',       name: 'Read File',         riskLevel: 'Low',      requiresApproval: false, category: 'Device' },
  { id: 'camera_capture',  name: 'Camera Capture',    riskLevel: 'Medium',   requiresApproval: true,  category: 'Device' },
  { id: 'clipboard_read',  name: 'Read Clipboard',   riskLevel: 'Low',      requiresApproval: false, category: 'Device' },
  { id: 'create_entity',   name: 'Create Record',     riskLevel: 'Low',      requiresApproval: false, category: 'Tool' },
  { id: 'update_entity',   name: 'Update Record',     riskLevel: 'Medium',   requiresApproval: false, category: 'Tool' },
  { id: 'delete_entity',   name: 'Delete Record',     riskLevel: 'High',     requiresApproval: true,  category: 'Tool' },
  { id: 'generate_image',  name: 'Generate Image',    riskLevel: 'Low',      requiresApproval: false, category: 'Tool' },
  { id: 'generate_speech', name: 'Generate Speech',   riskLevel: 'Low',      requiresApproval: false, category: 'Tool' },
  { id: 'code_edit',       name: 'Edit Code',         riskLevel: 'Critical', requiresApproval: true,  category: 'Evolution' },
  { id: 'ui_edit',         name: 'Edit UI',           riskLevel: 'High',     requiresApproval: true,  category: 'Evolution' },
];

export async function executeAction(actionId, params = {}, context = {}) {
  const action = ACTION_REGISTRY.find(a => a.id === actionId);
  if (!action) throw new Error(`Unknown action: ${actionId}`);

  // Rule enforcement — every action passes through permissions layer
  const ruleCheck = enforceRules(
    { action: actionId, description: action.name },
    { approved: context.approved || !action.requiresApproval }
  );

  if (!ruleCheck.passed) {
    return { success: false, error: ruleCheck.violations[0]?.message, action: actionId };
  }

  // Log action
  try {
    await base44.entities.AuditLog.create({
      action: actionId,
      category: action.category,
      description: action.name,
      brain: context.brain || 'executive',
      details: JSON.stringify(params).substring(0, 500),
      approved: context.approved || !action.requiresApproval,
      risk_level: action.riskLevel,
    });
  } catch {}

  // Execute
  try {
    let result;
    switch (actionId) {
      case 'invoke_llm':
        result = await base44.integrations.Core.InvokeLLM(params);
        break;
      case 'web_search':
        result = await base44.integrations.Core.InvokeLLM({ ...params, add_context_from_internet: true });
        break;
      case 'send_email':
        result = await base44.integrations.Core.SendEmail(params);
        break;
      case 'file_upload':
        result = await base44.integrations.Core.UploadFile(params);
        break;
      case 'generate_image':
        result = await base44.integrations.Core.GenerateImage(params);
        break;
      case 'generate_speech':
        result = await base44.integrations.Core.GenerateSpeech(params);
        break;
      case 'create_entity':
        result = await base44.entities[params.entityName].create(params.data);
        break;
      case 'update_entity':
        result = await base44.entities[params.entityName].update(params.id, params.data);
        break;
      case 'delete_entity':
        result = await base44.entities[params.entityName].delete(params.id);
        break;
      default:
        result = { error: `Action ${actionId} not implemented` };
    }
    return { success: true, result, action: actionId };
  } catch (e) {
    return { success: false, error: e.message, action: actionId };
  }
}

export function getActionsByCategory(category) {
  return ACTION_REGISTRY.filter(a => a.category === category);
}

export function getDangerousActions() {
  return ACTION_REGISTRY.filter(a => a.requiresApproval);
}
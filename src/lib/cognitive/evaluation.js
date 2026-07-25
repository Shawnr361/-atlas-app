// ============================================================
// LAYER 4: EVOLUTION — Evaluation Protocol
// ============================================================
// Tests every subsystem before adoption. Ensures everything works
// perfectly. Run before applying any changes.
// ============================================================

import { base44 } from '@/api/base44Client';
import { checkRules, enforceRules, isDangerousAction, getRules } from './rules';
import { getCognitiveState, resetWorkingMemory } from './state';
import { BRAIN_CONFIGS, getSpecialistBrains } from './brains';
import { MEMORY_SYSTEMS, storeMemory, retrieveMemory } from './memory';
import { needsVerification } from './verification';
import { ACTION_REGISTRY, getDangerousActions } from './actions';
import { CAPABILITY_TYPES } from './capabilities';

export async function runEvaluation() {
  const results = {
    timestamp: new Date().toISOString(),
    tests: [],
    passed: 0,
    failed: 0,
    skipped: 0,
  };

  const test = (name, passed, details = '') => {
    results.tests.push({ name, status: passed ? 'passed' : 'failed', details });
    if (passed) results.passed++;
    else results.failed++;
  };

  // === TEST 1: Permanent Rules ===
  try {
    const rules = getRules();
    test('Rules: 11 permanent rules defined', rules.length === 11, `Found ${rules.length} rules`);

    test('Rules: Dangerous action detection', isDangerousAction('delete all memory'), 'Should detect danger');
    test('Rules: Safe action not flagged', !isDangerousAction('what is the weather'), 'Should not flag safe action');

    const blocked = checkRules({ action: 'delete_entity', description: 'Delete Record' }, { approved: false });
    test('Rules: Unapproved dangerous action blocked', !blocked.passed, 'Should block');

    const allowed = checkRules({ action: 'delete_entity', description: 'Delete Record' }, { approved: true });
    test('Rules: Approved dangerous action allowed', allowed.passed, 'Should allow');
  } catch (e) {
    test('Rules: Rule enforcement', false, e.message);
  }

  // === TEST 2: Cognitive State ===
  try {
    const state = getCognitiveState();
    test('State: Unified cognitive state accessible', !!state, 'State exists');
    test('State: Working memory initialized', !!state.working, 'Working memory exists');
    test('State: Metrics initialized', !!state.metrics, 'Metrics exist');
    test('State: Evolution state initialized', !!state.evolution, 'Evolution state exists');
    test('State: Perception state initialized', !!state.perception, 'Perception state exists');
  } catch (e) {
    test('State: Cognitive state', false, e.message);
  }

  // === TEST 3: Brain Specialists ===
  try {
    const specialists = getSpecialistBrains();
    test('Brains: 12 specialist brains defined', specialists.length === 12, `Found ${specialists.length} (expected 12)`);
    test('Brains: Executive brain present', !!BRAIN_CONFIGS.find(b => b.isRouter), 'Executive brain exists');
    test('Brains: Total 13 brains', BRAIN_CONFIGS.length === 13, `Found ${BRAIN_CONFIGS.length} total`);

    const reasoning = BRAIN_CONFIGS.find(b => b.id === 'reasoning');
    test('Brains: Reasoning brain has system prompt', !!reasoning?.systemPrompt, 'Has prompt');

    const coding = BRAIN_CONFIGS.find(b => b.id === 'coding');
    test('Brains: Coding brain detects code queries', coding?.canHandle('write a function'), 'Detects code');

    const math = BRAIN_CONFIGS.find(b => b.id === 'mathematics');
    test('Brains: Math brain detects calculations', math?.canHandle('calculate 5+5'), 'Detects math');

    const security = BRAIN_CONFIGS.find(b => b.id === 'security');
    test('Brains: Security brain present', !!security?.isSecurity, 'Security brain flagged');

    const mechanics = BRAIN_CONFIGS.find(b => b.id === 'mechanics');
    test('Brains: Advanced Mechanics brain present', !!mechanics, 'Mechanics brain exists');

    test('Brains: All have names and specialties', specialists.every(b => b.name && b.specialty), 'Complete');
  } catch (e) {
    test('Brains: Specialist brains', false, e.message);
  }

  // === TEST 4: Memory Systems ===
  try {
    test('Memory: 10 memory systems defined', MEMORY_SYSTEMS.length === 10, `Found ${MEMORY_SYSTEMS.length} (expected 10)`);

    const store = await storeMemory('working', { test: 'data' });
    test('Memory: Working memory store', !!store?.id, 'Stored');

    const retrieve = await retrieveMemory('working', { test: 'data' });
    test('Memory: Working memory retrieve', retrieve.length > 0, 'Retrieved');

    resetWorkingMemory();
    const afterReset = await retrieveMemory('working', { test: 'data' });
    test('Memory: Working memory reset', afterReset.length === 0, 'Cleared');

    test('Memory: All systems have id/name/type', MEMORY_SYSTEMS.every(m => m.id && m.name && m.type), 'Complete');

    const persistent = MEMORY_SYSTEMS.filter(m => m.type === 'persistent');
    const ephemeral = MEMORY_SYSTEMS.filter(m => m.type === 'ephemeral');
    test('Memory: Has persistent stores', persistent.length > 0, `${persistent.length} persistent`);
    test('Memory: Has ephemeral stores', ephemeral.length > 0, `${ephemeral.length} ephemeral`);
  } catch (e) {
    test('Memory: Memory systems', false, e.message);
  }

  // === TEST 5: Action Registry ===
  try {
    test('Actions: Action registry populated', ACTION_REGISTRY.length >= 10, `Found ${ACTION_REGISTRY.length} actions`);

    const dangerous = getDangerousActions();
    test('Actions: Dangerous actions require approval', dangerous.length > 0, `${dangerous.length} require approval`);

    test('Actions: LLM action exists', !!ACTION_REGISTRY.find(a => a.id === 'invoke_llm'), 'LLM action present');
    test('Actions: Code edit requires approval', ACTION_REGISTRY.find(a => a.id === 'code_edit')?.requiresApproval, 'Code edit gated');
    test('Actions: UI edit requires approval', ACTION_REGISTRY.find(a => a.id === 'ui_edit')?.requiresApproval, 'UI edit gated');
    test('Actions: All have risk levels', ACTION_REGISTRY.every(a => a.riskLevel), 'Complete');
    test('Actions: All have categories', ACTION_REGISTRY.every(a => a.category), 'Complete');
  } catch (e) {
    test('Actions: Action registry', false, e.message);
  }

  // === TEST 6: Verification ===
  try {
    test('Verification: Detects time-sensitive queries', needsVerification('what is the current price of oil'), 'Detected');
    test('Verification: Does not flag casual input', !needsVerification('hello how are you'), 'Not flagged');
    test('Verification: Detects factual queries', needsVerification('who is the president of Nigeria'), 'Detected');
    test('Verification: Detects comparison queries', needsVerification('compare react vs vue'), 'Detected');
  } catch (e) {
    test('Verification: Verification system', false, e.message);
  }

  // === TEST 7: Capability Types ===
  try {
    test('Capabilities: 6 capability types defined', CAPABILITY_TYPES.length === 6, `Found ${CAPABILITY_TYPES.length} (expected 6)`);
    test('Capabilities: Composite type exists', !!CAPABILITY_TYPES.find(t => t.id === 'Composite'), 'Composite type present');
    test('Capabilities: All types have descriptions', CAPABILITY_TYPES.every(t => t.description), 'Complete');
  } catch (e) {
    test('Capabilities: Capability types', false, e.message);
  }

  // === TEST 8: Entity Connectivity ===
  try {
    const audit = await base44.entities.AuditLog.create({
      action: 'evaluation_test', category: 'Action', description: 'Test entry',
      brain: 'evaluation', approved: true, risk_level: 'None',
    });
    test('Entities: AuditLog operational', !!audit?.id, 'Created');
    if (audit?.id) await base44.entities.AuditLog.delete(audit.id);
  } catch (e) {
    test('Entities: AuditLog', false, e.message);
  }

  try {
    const metric = await base44.entities.PerformanceMetric.create({
      metric_name: 'eval_test', metric_type: 'Latency', value: 100, unit: 'ms', brain: 'evaluation',
    });
    test('Entities: PerformanceMetric operational', !!metric?.id, 'Created');
    if (metric?.id) await base44.entities.PerformanceMetric.delete(metric.id);
  } catch (e) {
    test('Entities: PerformanceMetric', false, e.message);
  }

  try {
    const cap = await base44.entities.CapabilityRecord.create({
      name: 'Test Capability', type: 'Module', status: 'Draft',
    });
    test('Entities: CapabilityRecord operational', !!cap?.id, 'Created');
    if (cap?.id) await base44.entities.CapabilityRecord.delete(cap.id);
  } catch (e) {
    test('Entities: CapabilityRecord', false, e.message);
  }

  try {
    const node = await base44.entities.KnowledgeNode.create({
      concept: 'Test Concept', domain: 'Test',
    });
    test('Entities: KnowledgeNode operational', !!node?.id, 'Created');
    if (node?.id) await base44.entities.KnowledgeNode.delete(node.id);
  } catch (e) {
    test('Entities: KnowledgeNode', false, e.message);
  }

  try {
    const proposal = await base44.entities.EvolutionProposal.create({
      title: 'Test Proposal', category: 'Performance',
    });
    test('Entities: EvolutionProposal operational', !!proposal?.id, 'Created');
    if (proposal?.id) await base44.entities.EvolutionProposal.delete(proposal.id);
  } catch (e) {
    test('Entities: EvolutionProposal', false, e.message);
  }

  try {
    const agent = await base44.entities.AgentRecord.create({
      name: 'Test Agent', specialty: 'General',
    });
    test('Entities: AgentRecord operational', !!agent?.id, 'Created');
    if (agent?.id) await base44.entities.AgentRecord.delete(agent.id);
  } catch (e) {
    test('Entities: AgentRecord', false, e.message);
  }

  // === Summary ===
  results.success = results.failed === 0;
  results.summary = `${results.passed} passed, ${results.failed} failed, ${results.skipped} skipped out of ${results.tests.length} tests`;
  return results;
}
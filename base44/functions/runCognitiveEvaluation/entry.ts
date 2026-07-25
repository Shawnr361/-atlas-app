import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const results = { tests: [], passed: 0, failed: 0 };

    const test = (name, passed, details = '') => {
      results.tests.push({ name, status: passed ? 'passed' : 'failed', details });
      if (passed) results.passed++;
      else results.failed++;
    };

    // === Test 1: AuditLog entity ===
    try {
      const audit = await base44.asServiceRole.entities.AuditLog.create({
        action: 'eval_test', category: 'Action', description: 'Backend eval test',
        brain: 'evaluation', approved: true, risk_level: 'None',
      });
      test('AuditLog: create', !!audit?.id, audit?.id || 'no id');
      if (audit?.id) {
        const fetched = await base44.asServiceRole.entities.AuditLog.get(audit.id);
        test('AuditLog: get', !!fetched, 'retrieved');
        await base44.asServiceRole.entities.AuditLog.delete(audit.id);
        test('AuditLog: delete', true, 'deleted');
      }
    } catch (e) {
      test('AuditLog: CRUD', false, e.message);
    }

    // === Test 2: PerformanceMetric entity ===
    try {
      const metric = await base44.asServiceRole.entities.PerformanceMetric.create({
        metric_name: 'eval_test', metric_type: 'Latency', value: 42, unit: 'ms', brain: 'evaluation',
      });
      test('PerformanceMetric: create', !!metric?.id, metric?.id || 'no id');
      if (metric?.id) await base44.asServiceRole.entities.PerformanceMetric.delete(metric.id);
    } catch (e) {
      test('PerformanceMetric: CRUD', false, e.message);
    }

    // === Test 3: CapabilityRecord entity ===
    try {
      const cap = await base44.asServiceRole.entities.CapabilityRecord.create({
        name: 'Eval Test Cap', type: 'Module', status: 'Draft',
      });
      test('CapabilityRecord: create', !!cap?.id, cap?.id || 'no id');
      if (cap?.id) await base44.asServiceRole.entities.CapabilityRecord.delete(cap.id);
    } catch (e) {
      test('CapabilityRecord: CRUD', false, e.message);
    }

    // === Test 4: KnowledgeNode entity ===
    try {
      const node = await base44.asServiceRole.entities.KnowledgeNode.create({
        concept: 'Eval Test Concept', domain: 'Test',
      });
      test('KnowledgeNode: create', !!node?.id, node?.id || 'no id');
      if (node?.id) await base44.asServiceRole.entities.KnowledgeNode.delete(node.id);
    } catch (e) {
      test('KnowledgeNode: CRUD', false, e.message);
    }

    // === Test 5: EvolutionProposal entity ===
    try {
      const proposal = await base44.asServiceRole.entities.EvolutionProposal.create({
        title: 'Eval Test Proposal', category: 'Performance',
      });
      test('EvolutionProposal: create', !!proposal?.id, proposal?.id || 'no id');
      if (proposal?.id) {
        const updated = await base44.asServiceRole.entities.EvolutionProposal.update(proposal.id, { status: 'Approved' });
        test('EvolutionProposal: update', updated?.status === 'Approved', 'updated');
        await base44.asServiceRole.entities.EvolutionProposal.delete(proposal.id);
      }
    } catch (e) {
      test('EvolutionProposal: CRUD', false, e.message);
    }

    // === Test 6: AgentRecord entity ===
    try {
      const agent = await base44.asServiceRole.entities.AgentRecord.create({
        name: 'Eval Test Agent', specialty: 'General',
      });
      test('AgentRecord: create', !!agent?.id, agent?.id || 'no id');
      if (agent?.id) await base44.asServiceRole.entities.AgentRecord.delete(agent.id);
    } catch (e) {
      test('AgentRecord: CRUD', false, e.message);
    }

    // === Test 7: LLM invocation ===
    try {
      const llmRes = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: 'Respond with exactly: ATLAS_COGNITIVE_ENGINE_OK',
      });
      test('LLM: InvokeLLM functional', !!llmRes, typeof llmRes === 'string' ? llmRes.substring(0, 50) : 'object response');
    } catch (e) {
      test('LLM: InvokeLLM', false, e.message);
    }

    results.success = results.failed === 0;
    results.summary = `${results.passed} passed, ${results.failed} failed out of ${results.tests.length} tests`;

    return Response.json(results);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
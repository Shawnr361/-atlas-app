import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { capability_gap, user_input, context } = body;

    if (!capability_gap) {
      return Response.json({ error: 'capability_gap is required' }, { status: 400 });
    }

    const srv = base44.asServiceRole;

    // Use LLM to design a new module/engine to fill the capability gap
    const llmRes = await srv.integrations.Core.InvokeLLM({
      prompt: `You are ATLAS, an autonomous AI system. You've identified a capability gap in your architecture. Design a new module or engine to fill this gap.

CAPABILITY GAP: ${capability_gap}
USER CONTEXT: ${user_input || 'N/A'}
ADDITIONAL CONTEXT: ${context || 'N/A'}

Design the module with:
1. A concise name (e.g., "Sentiment Analysis Engine", "Predictive Cache Module")
2. Type: Engine, Module, Specialist, or Integration
3. A clear description of what it does
4. The proposed implementation approach
5. Required resources (data, APIs, compute)

Return as JSON.`,
      response_json_schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          type: { type: 'string', enum: ['Engine', 'Module', 'Specialist', 'Integration'] },
          description: { type: 'string' },
          proposed_implementation: { type: 'string' },
          required_resources: { type: 'string' },
        },
        required: ['name', 'type', 'description', 'proposed_implementation'],
      },
    });

    if (!llmRes?.name) {
      return Response.json({ success: false, error: 'LLM did not return a valid module design' });
    }

    // Create the ModuleInstallation record
    const module = await srv.entities.ModuleInstallation.create({
      name: llmRes.name,
      type: llmRes.type || 'Module',
      description: llmRes.description,
      capability_gap: capability_gap,
      proposed_implementation: llmRes.proposed_implementation,
      required_resources: llmRes.required_resources || 'Standard compute and data access',
      auto_proposed: true,
      status: 'Proposed',
    });

    // Log to audit
    await srv.entities.AuditLog.create({
      action: `Proposed new ${llmRes.type || 'Module'}: ${llmRes.name}`,
      category: 'Evolution',
      description: `Auto-proposed to fill gap: ${capability_gap}`,
      brain: 'Core',
      approved: false,
      risk_level: 'Low',
    });

    return Response.json({
      success: true,
      module,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
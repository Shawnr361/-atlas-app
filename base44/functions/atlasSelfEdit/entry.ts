import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const limitation = body.limitation || '';
    const userInput = body.user_input || '';
    const failedResponse = body.failed_response || '';

    if (!limitation) {
      return Response.json({ error: 'Missing limitation context' }, { status: 400 });
    }

    // Step 1: Use LLM to diagnose the limitation and propose a concrete code fix
    const diagnosisPrompt = `You are ATLAS, a self-improving AI. You just hit a limitation in your own codebase and need to fix it.

WHAT HAPPENED:
- User asked: "${userInput.substring(0, 300)}"
- Your response (which was inadequate): "${failedResponse.substring(0, 300)}"
- Identified limitation: "${limitation.substring(0, 300)}"

Your job: propose a REAL, specific code change to your own codebase that would fix this limitation so you can handle this request properly next time.

Think about which file in your codebase governs this behavior. Common files:
- src/lib/taskExecutor.js — task classification and execution
- src/lib/localFallback.js — response generation fallbacks
- src/lib/vizDetector.js — visualization selection
- src/lib/nanotechEngine.js — 3D nanobot rendering
- src/lib/simEngine.js — simulation intent detection
- src/lib/biEngine.js — business intelligence queries
- src/lib/cameraIntent.js — camera intent detection
- src/lib/browserIntent.js — browser intent detection
- src/components/atlas/PersistentOrb.jsx — main conversation pipeline
- src/lib/orbShapeContext.js — orb mood/shape selection

Generate a focused, safe code change. Respond with JSON only:
{
  "title": "Short title (max 60 chars)",
  "category": "Code|Prompt|Performance|UI|Workflow|Memory",
  "description": "What the limitation is and how this fix resolves it (2-3 sentences)",
  "target_file": "src/lib/...",
  "existing_code": "The current code that causes the limitation (your best understanding)",
  "proposed_code": "The new code that fixes it",
  "expected_benefit": "What this enables ATLAS to do after the fix",
  "risk_assessment": "Low/Medium risk + brief explanation"
}`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: diagnosisPrompt,
      response_json_schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          category: { type: 'string' },
          description: { type: 'string' },
          target_file: { type: 'string' },
          existing_code: { type: 'string' },
          proposed_code: { type: 'string' },
          expected_benefit: { type: 'string' },
          risk_assessment: { type: 'string' },
        },
      },
    });

    const diffText = `FILE: ${result.target_file || 'unknown'}\n\n--- EXISTING\n+++ PROPOSED\n${(result.existing_code || '').split('\n').map(l => '-' + l).join('\n')}\n${(result.proposed_code || '').split('\n').map(l => '+' + l).join('\n')}`;

    // Step 2: Store as a proposal — status Proposed, pending user approval
    const proposal = await base44.entities.EvolutionProposal.create({
      title: result.title,
      description: result.description,
      category: result.category || 'Code',
      hypothesis: `Limitation: ${limitation}\n\nTarget: ${result.target_file}\n\n${result.description}`,
      existing_implementation: result.existing_code,
      proposed_implementation: result.proposed_code,
      diff: diffText,
      expected_benefit: result.expected_benefit,
      risk_assessment: result.risk_assessment,
      benchmark_before: result.target_file,
      status: 'Proposed',
      approval_required: true,
      version: '1.0.0',
      rollback_available: true,
    });

    return Response.json({
      success: true,
      proposal,
      limitation,
      target_file: result.target_file,
      description: result.description,
      existing_code: result.existing_code,
      proposed_code: result.proposed_code,
      expected_benefit: result.expected_benefit,
      risk_assessment: result.risk_assessment,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
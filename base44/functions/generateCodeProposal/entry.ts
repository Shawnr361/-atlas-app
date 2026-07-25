import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const context = body.context || 'General system improvement';
    const focusArea = body.focus_area || '';

    const prompt = `You are ATLAS, a self-improving AI system. Your job is to propose REAL, CONCRETE code changes to your own codebase.

Context: ${context}
${focusArea ? `Focus area: ${focusArea}` : ''}

Generate a single, specific code improvement. It must be a REAL change to an actual file in the ATLAS codebase. Include:

1. target_file: A real file path (e.g., "src/lib/localFallback.js", "src/components/atlas/PersistentOrb.jsx")
2. existing_code: The ACTUAL current code snippet that exists in that file (the section being changed)
3. proposed_code: The NEW improved code that should replace the existing code
4. diff: A unified diff showing the change

The change should be small, focused, and safe. Good candidates:
- Improve a prompt string for better responses
- Optimize a loop or condition
- Fix a minor inefficiency
- Simplify complex logic
- Improve error handling

Respond with JSON only:
{
  "title": "Short descriptive title (max 60 chars)",
  "category": "Code|Prompt|Performance|UI|Workflow|Memory",
  "description": "1-2 sentence explanation of what changes and why",
  "target_file": "src/lib/...",
  "existing_code": "the actual current code...",
  "proposed_code": "the actual new code...",
  "expected_benefit": "Quantifiable or specific benefit",
  "risk_assessment": "Low/Medium risk + brief explanation"
}`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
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

    // Generate a simple diff for display
    const diffText = `FILE: ${result.target_file || 'unknown'}\n\n--- EXISTING\n+++ PROPOSED\n${(result.existing_code || '').split('\n').map(l => '-' + l).join('\n')}\n${(result.proposed_code || '').split('\n').map(l => '+' + l).join('\n')}`;

    const proposal = await base44.entities.EvolutionProposal.create({
      title: result.title,
      description: result.description,
      category: result.category || 'Code',
      hypothesis: `Target: ${result.target_file}\n\n${result.description}`,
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

    return Response.json({ success: true, proposal });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
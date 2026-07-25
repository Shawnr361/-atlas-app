import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS Save Code Proposal — takes already-generated code and creates an
 * EvolutionProposal so it appears in the CodeApprovalBox with approve/decline.
 * Used by the 'code' task type (standalone code generation like "write a
 * function to..."). When approved, atlasApplyCodeEdit marks it as Applied.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { code, language, user_request, explanation } = body;

    if (!code) {
      return Response.json({ error: 'Missing code' }, { status: 400 });
    }

    const title = body.title || `Code: ${user_request.substring(0, 50)}`;
    const description = body.description || explanation || user_request;
    const targetFile = body.target_file || `Generated ${language || 'code'} snippet`;

    const diffText = `TARGET: ${targetFile}\n\n+++ PROPOSED CODE\n${code.split('\n').map(l => '+' + l).join('\n')}`;

    // MUST use user-scoped SDK so the proposal is owned by the user
    const proposal = await base44.entities.EvolutionProposal.create({
      title,
      description,
      category: 'Code',
      hypothesis: `User request: ${user_request}\n\nLanguage: ${language || 'text'}`,
      existing_implementation: '',
      proposed_implementation: code,
      diff: diffText,
      expected_benefit: body.expected_benefit || 'New code implementation ready for use.',
      risk_assessment: body.risk_assessment || 'Low risk — new standalone code snippet',
      benchmark_before: targetFile,
      status: 'Proposed',
      approval_required: true,
      version: '1.0.0',
      rollback_available: true,
    });

    await base44.asServiceRole.entities.AuditLog.create({
      action: 'code_snippet_proposed',
      category: 'Evolution',
      description: `Proposed code snippet: ${title}`,
      brain: 'ATLAS',
      details: JSON.stringify({
        target_file: targetFile,
        language: language || 'text',
        code_length: code.length,
        proposal_id: proposal.id,
      }),
      approved: false,
      risk_level: 'Low',
    }).catch(() => {});

    return Response.json({
      success: true,
      proposal,
      title,
      description,
      target_file: targetFile,
      existing_code: '',
      proposed_code: code,
      expected_benefit: body.expected_benefit || 'New code implementation ready for use.',
      risk_assessment: body.risk_assessment || 'Low risk — new standalone code snippet',
      source: 'code_snippet',
      real_source: false,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
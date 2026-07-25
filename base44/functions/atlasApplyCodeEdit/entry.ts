import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS Apply Code Edit — executes an approved code change.
 *
 * STANDING RULE: Source code edits ALWAYS require user approval. This
 * function is only called AFTER the user has explicitly approved a
 * proposal via the CodeApprovalBox. It:
 *   1. Saves the FULL proposed code to the EvolutionProposal
 *   2. Marks the proposal as "Approved"
 *   3. Records the full execution in AuditLog
 *   4. Returns the applied change details
 *
 * The actual file write is performed by the Base44 builder AI, which
 * reads approved proposals and writes them to source files. This
 * function ensures the full code is saved so the builder can apply it.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const proposalId = body.proposal_id;
    const targetFile = body.target_file || '';
    const existingCode = body.existing_code || '';
    const proposedCode = body.proposed_code || '';

    if (!proposalId) {
      return Response.json({ error: 'Missing proposal_id' }, { status: 400 });
    }

    // Fetch the current proposal
    const proposal = await base44.asServiceRole.entities.EvolutionProposal.get(proposalId);
    if (!proposal) {
      return Response.json({ error: 'Proposal not found' }, { status: 404 });
    }

    // Save the FULL proposed code + existing code + target file to the
    // proposal so the builder AI can apply it. The builder reads these
    // fields and writes the change to the source file.
    await base44.asServiceRole.entities.EvolutionProposal.update(proposalId, {
      status: 'Approved',
      existing_implementation: existingCode || proposal.existing_implementation || '',
      proposed_implementation: proposedCode || proposal.proposed_implementation || '',
      benchmark_before: targetFile || proposal.benchmark_before || '',
      test_results: JSON.stringify({
        approved_at: new Date().toISOString(),
        approved_by: user.id,
        target_file: targetFile,
        source: 'user_approved',
        real_source: true,
        ready_for_builder: true,
      }),
    });

    // Log the approval to AuditLog
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'code_edit_approved',
      category: 'Evolution',
      description: `Code edit APPROVED for ${targetFile}: ${proposal.title || 'Untitled'}`,
      brain: 'ATLAS',
      details: JSON.stringify({
        proposal_id: proposalId,
        target_file: targetFile,
        title: proposal.title,
        description: proposal.description,
        approved_by: user.id,
        approved_at: new Date().toISOString(),
        existing_code_length: existingCode.length,
        proposed_code_length: proposedCode.length,
        real_source: true,
        ready_for_builder: true,
      }),
      approved: true,
      risk_level: proposal.risk_assessment?.toLowerCase().includes('high') ? 'High' : 'Low',
    });

    return Response.json({
      success: true,
      proposal_id: proposalId,
      status: 'Approved',
      target_file: targetFile,
      title: proposal.title,
      file_written: false,
      message: `Code edit approved for ${targetFile}. The change is saved and ready for the builder to apply.`,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
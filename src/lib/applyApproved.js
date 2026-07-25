/**
 * Apply approved code proposals directly to the codebase.
 * Fetches all "Approved" (or optionally "Proposed") EvolutionProposals
 * and writes them via atlasApplyCodeEdit, marking them "Applied" on success.
 *
 * @param {boolean} autoApproveProposed — if true, also auto-approve & apply Proposed items
 * @returns {Promise<{ total: number, succeeded: number, titles: string[] }>}
 */
import { base44 } from '@/api/base44Client';

export async function applyApprovedChanges(autoApproveProposed = false) {
  let toApply = await base44.entities.EvolutionProposal.filter(
    { status: 'Approved' },
    '-created_date',
    50
  );

  if (toApply.length === 0 && autoApproveProposed) {
    const proposed = await base44.entities.EvolutionProposal.filter(
      { status: 'Proposed' },
      '-created_date',
      50
    );
    // Mark them Approved first
    for (const p of proposed) {
      await base44.entities.EvolutionProposal.update(p.id, { status: 'Approved' }).catch(() => {});
    }
    toApply = proposed;
  }

  if (toApply.length === 0) {
    return { total: 0, succeeded: 0, titles: [] };
  }

  const titles = [];
  let succeeded = 0;

  for (const p of toApply) {
    try {
      // Updated: Use consolidated /api/atlas endpoint with ?action=apply-code-edit
      const applyRes = await fetch('/api/atlas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply-code-edit',
          proposal_id: p.id,
          target_file: p.benchmark_before || p.title || 'unknown',
          existing_code: p.existing_implementation || '',
          proposed_code: p.proposed_implementation || '',
        }),
      });
      const data = await applyRes.json();
      if (data?.success) {
        await base44.entities.EvolutionProposal.update(p.id, { status: 'Applied' }).catch(() => {});
        succeeded++;
        titles.push(p.title);
      }
    } catch {
      // skip — individual failures don't stop the batch
    }
  }

  return { total: toApply.length, succeeded, titles };
}

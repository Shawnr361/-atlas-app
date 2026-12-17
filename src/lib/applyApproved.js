/**
 * Apply Approved Changes — Execute user-approved code and module proposals.
 *
 * This is the execution pipeline:
 *   1. User reviews a code proposal in CodeApprovalBox
 *   2. User clicks "Approve" or "Deny"
 *   3. If approved, this module calls the backend to apply the change
 *   4. The backend writes to GitHub and marks the proposal as applied
 *   5. Frontend receives confirmation and updates state
 */

import { base44 } from '@/api/base44Client';

export async function applyApprovedChanges(autoApproveProposed = false) {
  // Retrieve the currently queued proposal from sessionStorage
  const queuedProposal = JSON.parse(sessionStorage.getItem('pendingCodeProposal') || 'null');

  if (!queuedProposal) {
    console.warn('No pending proposal to apply.');
    return { success: false, message: 'No pending code proposal found to apply.' };
  }

  try {
    // Determine which endpoint to call based on proposal type
    const { type, target_file, proposed_code, id } = queuedProposal;

    let endpoint = '/api/atlas';
    let action = 'apply-code-edit';
    let payload = { target_file, proposed_code, proposal_id: id };

    if (type === 'module') {
      action = 'apply-module';
      payload = {
        id: queuedProposal.id,
        file_path: queuedProposal.file_path,
        source_code: queuedProposal.source_code,
        name: queuedProposal.name,
      };
    } else if (type === 'code') {
      action = 'apply-code-edit';
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        ...payload,
      }),
    });

    const result = await res.json();

    if (result?.success) {
      // Clear the pending proposal
      sessionStorage.removeItem('pendingCodeProposal');
      console.log(`[APPLY] Committed change to GitHub:`, result);
      const where = result.target_file || target_file;
      const ch = result.changed;
      const counts = ch && (ch.additions != null || ch.deletions != null)
        ? ` (+${ch.additions ?? 0} / −${ch.deletions ?? 0} lines)`
        : '';
      // genesis-write opens a PR; it goes live only after the build passes —
      // so don't claim it's already live.
      return {
        success: true,
        notification: `Committed the change to ${where}${counts}. It opens a pull request and goes live once the build passes.`,
        ...result,
      };
    } else if (result?.state === 'no_change') {
      // Proposed code matched what's already there — nothing was committed.
      console.warn('[APPLY] No change: proposed code identical to live file.');
      return { success: false, state: 'no_change', error: result?.error || `The code was identical to what's already in ${target_file}, so nothing changed — this isn't fixed.` };
    } else {
      console.error('[APPLY] Backend returned error:', result?.error);
      return { success: false, error: result?.error };
    }
  } catch (e) {
    console.error('[APPLY] Failed to apply changes:', e?.message || e);
    return { success: false, error: e?.message || String(e) };
  }
}

/**
 * Queue a proposal for approval.
 */
export function queueProposalForApproval(proposal) {
  try {
    sessionStorage.setItem('pendingCodeProposal', JSON.stringify(proposal));
    console.log('[APPLY] Proposal queued for approval:', proposal.id || proposal.name);
    return true;
  } catch (e) {
    console.error('[APPLY] Failed to queue proposal:', e?.message || e);
    return false;
  }
}

/**
 * Get the currently pending proposal (for approval UI).
 */
export function getPendingProposal() {
  try {
    return JSON.parse(sessionStorage.getItem('pendingCodeProposal') || 'null');
  } catch {
    return null;
  }
}

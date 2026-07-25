/**
 * Approval Commands — detects when the user wants ATLAS to pull up
 * a pending action/proposal for review. When the user says "pull up
 * the action", "show me what you want me to approve", etc., ATLAS
 * fetches the pending EvolutionProposals and displays the most recent
 * one in the CodeApprovalBox for full review.
 */
export function detectApprovalCommand(text) {
  if (!text) return null;
  const q = text.toLowerCase();

  // === GUARD: If the user is asking to scan/analyze/audit the codebase or
  // source code, do NOT pull up the panel — they want an actual scan. This
  // must be checked before the pull-up patterns, because "review" + "code"
  // could accidentally match both pull-up and target patterns.
  if (/\b(scan|check|analyz|inspect|audit|debug|examine|go through|look through)\b.*\b(code\s*base|codebase|source\s*code|your\s*code|my\s*code|app.?s?\s*code|code\s*files?)\b/.test(q)
    || /\b(code\s*base|codebase|source\s*code)\b.*\b(scan|check|analyz|inspect|audit|debug|examine|review)\b/.test(q)) {
    return null;
  }

  // "pull up", "show me", "open" + "action/proposal/approval/pending/code/review"
  const pullUpPatterns = [
    /\b(pull up|pull out|bring up|show|show me|open|open up|view|let me see|let me review|let me look at|display|bring out)\b/,
  ];
  const targetPatterns = [
    /\b(action|proposal|approval|pending|unapproved|code change|code|change|edit|fix|review|prepared|ready|accept|decline|approve|it|them)\b/,
    /\bwhat you (wrote|generated|put together|came up with|built|created|modified|changed|prepared|want me to (approve|do|review|see))\b/,
    /\bwhat.*approv\b/,
  ];

  const hasPullUp = pullUpPatterns.some((p) => p.test(q));
  const hasTarget = targetPatterns.some((p) => p.test(q));

  if (hasPullUp && hasTarget) {
    return { action: 'pull_up_pending' };
  }

  // Also detect "what actions need approval" / "any pending actions"
  if (/\b(any|what).*(pending|unapproved|need|awaiting).*(action|proposal|approval)/.test(q)) {
    return { action: 'pull_up_pending' };
  }
  if (/\b(pending|unapproved).*(action|proposal|approval)/.test(q)) {
    return { action: 'pull_up_pending' };
  }

  // === APPLY APPROVED — user already approved, just write to codebase.
  // "apply the changes", "add it to the codebase", "commit what i approved",
  // "go ahead and apply", "just apply them", "write the code"
  if (/\b(apply|commit|write|add|push|deploy|go ahead|just do it|put it|ship it)\b.*\b(codebase|code|changes?|approved|them|it|proposals?|fixes?|edits?)\b/.test(q)
      || /\b(codebase|code)\b.*\b(apply|commit|write|add|push|deploy|update)\b/.test(q)
      || /\bapply\b.*\b(approved|all|them|everything)\b/.test(q)) {
    // But NOT if they want to pull up/review first
    if (!hasPullUp) {
      return { action: 'apply_approved' };
    }
  }

  return null;
}
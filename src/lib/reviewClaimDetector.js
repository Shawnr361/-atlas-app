/**
 * Detects when ATLAS's response claims she has prepared code, proposals,
 * or actions for the user to review. When detected, the system should
 * automatically pull up the pending actions queue so the user can see
 * and approve/decline them — without needing to ask separately.
 *
 * This prevents the case where ATLAS says "I've prepared the code for
 * your review in the panel" but no panel actually appears.
 */
export function detectReviewClaim(atlasResponse) {
  if (!atlasResponse || typeof atlasResponse !== 'string') return false;
  const r = atlasResponse.toLowerCase();

  const reviewPatterns = [
    /i'?ve (prepared|readied|set up|put together|drafted|compiled) .*(code|proposal|action|change|fix|update|refinement)/,
    /prepared .*(for your review|for review|for you to|for your eyes)/,
    /in the panel/,
    /check (them|it) out/,
    /(review|approve|decline|accept) .*(them|it|these|the|before)/,
    /for your review/,
    /before i push (the|any) (change|update|fix)/,
    /let me know if (they|it) look/,
    /(pending|flagged) (action|change|code|proposal|item)/,
    /needed your (eyes|review|approval)/,
    /actions? that were flagged/,
    /i (have|'?ve) .*(proposal|action|code|change|fix) .*(ready|prepared|for you)/,
    /pull (them|it) up for you/,
    /i (have|'?ve) gone through .*(log|system|code)/,
  ];

  return reviewPatterns.some((p) => p.test(r));
}
/**
 * Detects when ATLAS's response indicates she hit a codebase limitation
 * — she couldn't do something because her code doesn't support it.
 *
 * Returns { limitation, shouldSelfEdit } or null.
 */
export function detectCodeLimitation(userInput, atlasResponse) {
  if (!atlasResponse || typeof atlasResponse !== 'string') return null;
  const r = atlasResponse.toLowerCase();

  // Patterns that indicate ATLAS couldn't do something
  const limitationPatterns = [
    /i (can'?t|cannot|am unable to|don'?t have the ability to|don'?t currently support)/,
    /i'?m not (able to|capable of|equipped to)/,
    /that'?s (not possible|beyond my current|outside my)/,
    /i (don'?t have|lack) (the ability|access|a way|the capability)/,
    /currently i (can'?t|cannot|don'?t support)/,
    /not yet (able to|supported|implemented)/,
    /i (would need to|need to) (update|modify|change|fix) (my|the) code/,
    /that (feature|capability|function) (isn'?t|is not) (available|supported|implemented)/,
    /i can'?t process that right now — but i'?m working on improving my prompt/,
    /omo, i cannot do that one at all right now/i,
    /i cannot touch your source code without you deploying/i,
    // FOLLOW-THROUGH PROMISES about her OWN system — "let me check the logging
    // hook and fix why it's not updating", "I'll look into that counter now".
    // These used to end the turn with nothing run. Routing them here makes the
    // app actually produce a real fix proposal instead of an empty promise.
    // Scoped to a promise verb + a self-system noun so "let me check the weather"
    // or "let me look that up for you" never trigger a build.
    /\b(let me|lemme|i'?ll|i will|i'?m going to|i'?m gonna|give me a (moment|sec|second))\b[^.!?]*\b(check|look into|dig into|investigate|fix|figure out|debug|trace|audit|sort out|get to the bottom of)\b[^.!?]*\b(hook|counter|stat|stats|bug|my code|the code|logging|log|function|skill|why it'?s|why it is|why that'?s|not updating|not working|glitch|my (system|render|memory|engine|pipeline|wiring)|feature|module|engine|pipeline|wiring)\b/,
  ];

  for (const pattern of limitationPatterns) {
    if (pattern.test(r)) {
      // Extract the limitation context — the sentence containing the pattern
      const sentences = atlasResponse.split(/[.!?]+/);
      const limitationSentence = sentences.find(s => pattern.test(s.toLowerCase())) || atlasResponse.substring(0, 200);

      return {
        limitation: limitationSentence.trim(),
        shouldSelfEdit: true,
      };
    }
  }

  return null;
}

/**
 * The inverse of detectCodeLimitation. Detects when ATLAS has COMMITTED to
 * producing code in THIS turn — because the user asked her to build/show it,
 * or because her own reply promises code / a proposal / a panel, or claims one
 * already exists. When this fires, the app must actually run the proposal flow
 * and open the panel. ATLAS must never say a panel or result exists unless the
 * app really produced it.
 *
 * Returns { build: true, userAsked, claimed } or null.
 */
export function detectCodeIntent(userInput, atlasResponse) {
  const u = String(userInput || '').toLowerCase();
  const r = String(atlasResponse || '').toLowerCase();

  // The user explicitly tells her to build / show / ship the code change.
  // Anchored on a code noun so plain chat ("do it") doesn't trigger it.
  const userAsked = [
    /\b(show|see|view|open|pull up) (me )?(the |that )?(code|proposal|diff|panel)\b/,
    /\b(write|build|create|make|generate|code) (the |that |this |a |it |up )?(\w+ ){0,3}(code|proposal|module|feature|fix|upgrade|cache|function|component|panel)\b/,
    /\blet'?s (do it|build it|write it|code it|get into it|make it happen)\b/,
    /\b(go ahead|yes) (and )?(build|write|create|make|code|do) it\b/,
  ].some((p) => p.test(u));

  // Her own reply commits to producing code this turn, or claims a panel/result
  // that the app has to actually open.
  const claimed = [
    /\b(let'?s|i'?ll|i will|i'?m going to|lemme|let me)\b[^.!?]*\b(write|build|create|put together|pull together|draft|code|generate)\b[^.!?]*\b(code|proposal|structure|module|cache|it|this)\b/,
    /\bi'?ve (written|built|created|put together|pulled together|drafted|generated|prepared|compiled)\b[^.!?]*\b(code|proposal|structure|module|cache)\b/,
    /\b(take a look at|check|review|see|open)\b[^.!?]*\b(code|proposal)\b[^.!?]*\b(panel|below|above|here|now)?\b/,
    /\bcode panel\b/,
    /\bin the panel\b/,
    /\bhere('?s| is)\b[^.!?]*\b(the )?(complete |full )?(code|proposal)\b/,
    /\b(ready|good) to (deploy|merge|ship)\b/,
    /\bi'?ll show you (the|a|your) (code|proposal)\b/,
    /\bwrite the code\b[^.!?]*\bright now\b/,
  ].some((p) => p.test(r));

  if (userAsked || claimed) return { build: true, userAsked, claimed };
  return null;
}
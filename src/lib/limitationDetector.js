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
    /i cannot touch your source code without you deploying/i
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
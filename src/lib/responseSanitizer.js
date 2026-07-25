/**
 * Response Sanitizer — detects and fixes garbled/accumulating text
 * from LLM output before it's displayed or spoken.
 *
 * Detects patterns like:
 *   "VIEWVIEWVIEW YOURVIEW YOURVIEW YOUR ENTIRE..."
 * where the first word appears many times in an accumulating loop.
 *
 * Returns the cleaned text, or null if the text is unrecoverably garbled.
 */
export function sanitizeResponse(text) {
  if (!text || typeof text !== 'string') return text;
  let cleaned = text.trim();

  // === Strip bracketed stage directions — the LLM sometimes inserts
  // visual narration like "[Displaying: ...]", "[Nanobots shift from...]",
  // "[A 3D model appears...]". These are not part of the spoken response
  // and should never appear in the text the user reads or hears.
  cleaned = cleaned.replace(/\s*\[(?:Displaying|Nanobots?|A 3D|The 3D|Visual|Scene|Animation)[^\]]*\]\s*/gi, ' ');

  // Also strip any remaining bracket-only lines that look like stage directions
  // (brackets containing 10+ chars, no code brackets like [object Object])
  cleaned = cleaned.replace(/\s*\[[^\]]{15,}\]\s*/g, (match) => {
    // Only remove if it looks like a stage direction, not code
    if (/display|nanobot|visual|scene|animat|render|3d|holograph|shift|form|appear|crystal|pulse/i.test(match)) {
      return ' ';
    }
    return match;
  });

  // Clean up double spaces and trim
  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();

  if (cleaned.length < 50) return cleaned;

  const lower = cleaned.toLowerCase();

  // Get the first word (at least 3 chars)
  const firstWordMatch = lower.match(/^([a-z]{3,})/);
  if (!firstWordMatch) return cleaned;
  const firstWord = firstWordMatch[1];

  // Find all positions where the first word appears (overlapping)
  const positions = [];
  let pos = 0;
  while ((pos = lower.indexOf(firstWord, pos)) !== -1) {
    positions.push(pos);
    pos += 1;
  }

  const count = positions.length;

  // Normal text: first word appears 1-3 times per ~500 chars
  // Garbled: first word appears many times in an accumulating loop
  const threshold = Math.max(6, Math.floor(cleaned.length / 150));
  if (count <= threshold) return cleaned;

  // === Garbled text detected — try to extract the clean suffix ===
  // The accumulating pattern ends with the complete phrase.
  // Scan from the last occurrence backwards to find a clean suffix
  // (one where the first word appears at most twice).
  for (let i = positions.length - 1; i >= 0; i--) {
    const start = positions[i];
    const suffix = cleaned.substring(start);
    const suffixLower = suffix.toLowerCase();

    // Count firstWord occurrences in the suffix
    let suffixCount = 0;
    let p = 0;
    while ((p = suffixLower.indexOf(firstWord, p)) !== -1) {
      suffixCount++;
      p += 1;
    }

    // A clean suffix has at most 2 occurrences and is reasonably long
    if (suffixCount <= 2 && suffix.length >= 20) {
      // Also check it has a reasonable unique word ratio
      const suffixWords = suffix.split(/\s+/);
      const uniqueWords = new Set(suffixWords.map(w => w.toLowerCase().replace(/[^a-z]/g, '')));
      if (suffixWords.length >= 3 && uniqueWords.size / suffixWords.length > 0.5) {
        return suffix;
      }
    }
  }

  // Can't extract a clean suffix — signal garbled
  return null;
}
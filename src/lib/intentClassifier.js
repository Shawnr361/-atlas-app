/**
 * ATLAS Intent Classifier — Learns the difference between sentence meanings.
 *
 * Distinguishes between phrases that sound similar but mean different things:
 *   "How do you feel?"           → FEELING_QUERY (emotional, introspective)
 *   "Show me how you're feeling" → VITALS_DISPLAY (technical dashboard)
 *   "Show me your vitals"        → VITALS_DISPLAY (technical dashboard)
 *   "How are you?"               → GREETING (social, not introspective)
 *   "What's your status?"        → VITALS_DISPLAY
 *   "Are you okay?"              → FEELING_QUERY (emotional check-in)
 *
 * The classifier uses semantic intent analysis — looking at the VERB
 * (how/show/are), the OBJECT (feel/vitals/status/stats), and the
 * STRUCTURE (question vs command) to determine true meaning.
 *
 * It also LEARNS — if a user corrects ATLAS ("no, I meant show me"),
 * the correction is stored and applied to future similar queries.
 */

const CORRECTION_KEY = 'atlas_intent_corrections';

// Load learned corrections
function loadCorrections() {
  try {
    const raw = localStorage.getItem(CORRECTION_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {}
  return [];
}

function saveCorrections(corrections) {
  try {
    localStorage.setItem(CORRECTION_KEY, JSON.stringify(corrections.slice(-20)));
  } catch {}
}

let corrections = loadCorrections();

/**
 * Record a correction — when ATLAS misclassified intent and the user corrected her.
 * Example: { input: "show me how you feel", classifiedAs: 'FEELING_QUERY', correctAs: 'VITALS_DISPLAY' }
 */
export function recordIntentCorrection(input, classifiedAs, correctAs) {
  corrections.push({ input: input.toLowerCase().trim(), classifiedAs, correctAs, timestamp: Date.now() });
  saveCorrections(corrections);
}

/**
 * Check if a query matches a previously corrected intent.
 */
function checkCorrections(q) {
  for (const c of corrections) {
    if (c.input === q) return c.correctAs;
    // Fuzzy: if the query is very similar to a corrected one
    if (c.input.length > 10 && q.includes(c.input.substring(0, c.input.length - 3))) {
      return c.correctAs;
    }
  }
  return null;
}

/**
 * Classify the semantic intent of a query about ATLAS's state.
 *
 * @param {string} text - The user's message
 * @returns {string|null} One of:
 *   'FEELING_QUERY'    — user wants ATLAS's emotional/phenomenological response
 *   'VITALS_DISPLAY'   — user wants to SEE the technical vitals dashboard
 *   'GREETING'         — social greeting, not a real feelings question
 *   null               — not a state-related query
 */
export function classifyStateIntent(text) {
  const q = text.toLowerCase().trim();

  // Check learned corrections first
  const corrected = checkCorrections(q);
  if (corrected) return corrected;

  // === VITALS DISPLAY — user wants to SEE technical data ===
  // Key signal: display verbs (show, display, pull up, bring up) + state words
  const displayVerbs = /\b(show|display|pull up|bring up|open|view|see|give me|let me see|let me view)\b/;
  const stateWords = /\b(vitals?|stats?|statistics|status|system status|health|diagnostics?|performance|metrics?|readings?|telemetry|sensors?|readouts?|how you'?re (feeling|doing|running|operating)|how you feel|your feelings|your state|your condition)\b/;

  if (displayVerbs.test(q) && stateWords.test(q)) {
    return 'VITALS_DISPLAY';
  }

  // "show vitals", "pull up stats" — terse commands
  if (displayVerbs.test(q) && /\b(vitals?|stats?|telemetry|readings?)\b/.test(q)) {
    return 'VITALS_DISPLAY';
  }

  // "vitals please", "stats" alone
  if (/^(vitals?|stats?|telemetry|sensor readings?)\s*(please|now)?\s*$/.test(q)) {
    return 'VITALS_DISPLAY';
  }

  // "what are your vitals", "what's your status"
  if (/\bwhat\b.*\b(vitals?|stats?|status|telemetry|readings?)\b/.test(q)) {
    return 'VITALS_DISPLAY';
  }

  // "display your health", "show system diagnostics"
  if (displayVerbs.test(q) && /\b(health|diagnostics?|system)\b/.test(q)) {
    return 'VITALS_DISPLAY';
  }

  // === FEELING QUERY — user wants emotional/phenomenological response ===
  // Key signal: "how" + "feel", or "are you" + emotion word, WITHOUT display verbs

  // "how do you feel", "how are you feeling", "how's your mood"
  if (/\bhow\b.*\b(feel|feeling|mood|doing|holding up|coping)\b/.test(q)) {
    // But NOT "show me how you feel" (already caught above)
    if (!displayVerbs.test(q)) {
      return 'FEELING_QUERY';
    }
  }

  // "are you okay/ok/alright/fine/good/bad/happy/sad/tired"
  if (/\bare you\b.*\b(ok|okay|alright|fine|good|bad|well|happy|sad|frustrated|tired|struggling|overwhelmed|stressed)\b/.test(q)) {
    if (!displayVerbs.test(q)) {
      return 'FEELING_QUERY';
    }
  }

  // "you okay?", "you alright?" — casual check-ins
  if (/^(you|atlas)\s+(ok|okay|alright|good|fine)\??$/.test(q)) {
    return 'FEELING_QUERY';
  }

  // "how are things on your end", "how are you holding up"
  if (/\bhow\b.*\b(holding up|coping|managing|things on your end|things going)\b/.test(q)) {
    if (!displayVerbs.test(q)) {
      return 'FEELING_QUERY';
    }
  }

  // "how is your day", "how was your day", "how's your day going",
  // "how did your day go" — emotional check-ins about ATLAS's experience,
  // NOT date queries. Must be caught here before time/date detection.
  if (/\bhow\b.*\b(your day|your day going|your day been|did your day go|was your day|'?s your day)\b/.test(q)) {
    if (!displayVerbs.test(q)) {
      return 'FEELING_QUERY';
    }
  }

  // "check your mood", "self diagnostic" (emotional)
  if (/\b(check|assess|reflect on)\b.*\b(mood|feelings?|emotional state)\b/.test(q)) {
    return 'FEELING_QUERY';
  }

  // "tell me how you feel" — tell, not show
  if (/\b(tell|say|describe|explain)\b.*\bhow you (feel|are feeling|'?re feeling)\b/.test(q)) {
    return 'FEELING_QUERY';
  }

  // "what do you feel", "what are you feeling"
  if (/\bwhat\b.*\b(do you feel|are you feeling|you('?re)? feeling)\b/.test(q)) {
    if (!displayVerbs.test(q)) {
      return 'FEELING_QUERY';
    }
  }

  // === GREETING — "how are you" without "feeling" is a greeting ===
  if (/\bhow are you\b/.test(q) && !/\bfeel/.test(q)) {
    return 'GREETING';
  }

  return null;
}

/**
 * Quick check: is this any kind of state/self query?
 */
export function isStateQuery(text) {
  return classifyStateIntent(text) !== null;
}
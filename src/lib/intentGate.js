/**
 * MODEL-BASED INTENT GATE
 *
 * The problem this solves: Atlas used to decide what to do by matching
 * trigger words. "How do you feel about your code?" contained "code", so it
 * fired a codebase scan. "Remove the pidgin" contained "pidgin", so it locked
 * the language. That is keyword routing, and it mistakes talking for a command.
 *
 * This gate reads the WHOLE message with the model BEFORE any tool runs and
 * decides one thing: is the person just talking to Atlas or asking a question
 * (TALK), or are they actually asking Atlas to DO something (ACTION)?
 *
 *   - TALK  -> skip every tool detector, just answer in conversation.
 *   - ACTION -> let the detectors route it to the right tool.
 *
 * It is deliberately conservative: tools are only skipped on a HIGH-confidence
 * TALK verdict. If the model is unsure, slow, or unreachable, the gate stays
 * out of the way and the existing detectors (with their own guards) run as
 * before. So a shaky verdict can never silence a real request — the worst case
 * is today's behaviour.
 */
import { base44 } from '@/api/base44Client';

const GATE_TIMEOUT_MS = 1800;

// The gate's only job is to VETO a false tool trigger. A tool can only fire if
// the message carries tool-ish vocabulary, so if none is present there is
// nothing to veto and the model gate is pointless. Skipping it there means
// plain conversation (the common case) pays NO extra model round-trip — which
// is what was making Atlas feel slow from thinking to responding. When in
// doubt this returns true (run the gate), so it never silences a real request.
const TOOLISH = /\b(scan|code|codebase|source|bug|bugs|error|errors|issue|issues|fix|fixes|debug|optimi[sz]e?|audit|inspect|analy[sz]e?|review|vulnerab\w*|recon|run|execute|exec|sandbox|compile|build|deploy|search|look\s*up|lookup|google|web|browse|fetch|open|close|camera|eyes|photo|picture|gallery|screenshot|show|display|vitals|change|set|setting|settings|turn\s*(on|off)|enable|disable|language|pidgin|english|yoruba|voice|speak|mode|remember|forget|memory|note|save|recall|connect|integration|add|create|make|remove|delete|edit|update|write|generate|draw|dns|port|ip|domain|host|url|website|web\s*site|hash|encode|decode|jwt|base64|task|calculate|compute|simulate|nanobot|improve|evolve|upgrade)\b/i;

export function mightNeedTool(text) {
  const t = String(text || '');
  if (!t.trim()) return false;
  return TOOLISH.test(t);
}

// Small talk and questions about Atlas herself should be answered directly —
// never routed through tool selection or web research. This is a deterministic,
// no-model-call check (so it costs nothing) that the input pipeline uses to skip
// the whole tool/task block for plain conversation. VITALS_DISPLAY is handled
// separately because it needs its own in-block handler, so it isn't listed here.
const SMALL_TALK = /^(hi|hii+|hey+|yo|sup|wsp|hello|heya|howdy|thanks|thank you|thx|ok|okay|k|cool|nice|great|lovely|lol|haha|hmm+|yeah|yep|nah|no|yes|sure|alright|good (morning|afternoon|evening|night)|gm|gn)\b/i;
const SELF_TALK = /\b(how (are|'?re|r|is|'?s) (you|u|ya|things)|how (do|'?d) you (feel|feeling)|how (you |u )?(dey|doing|going)|how far|what'?s up|whats up|what up|wassup|whatsup|sup\b|you (good|ok|okay|alright|there|up|dey)|are you (ok|okay|good|alright|there|awake|alive|working|up|real|conscious|sentient)|who are you|what are you|what can you do|tell me about yourself|your name|you still there|still with me)\b/i;

export function isSmallTalk(text) {
  const t = String(text || '').trim();
  if (!t) return false;
  // One or two short words that aren't a command read as chat, not a request.
  return SMALL_TALK.test(t) || SELF_TALK.test(t);
}

const GATE_PROMPT = `You are the intent gate for ATLAS, a voice assistant. Read the user's whole message and decide what they MEAN, not which words it contains.

Return one of two intents:

- "action": the user is asking ATLAS to DO or CHANGE or RUN something now. Examples: "scan your codebase", "fix the bugs you found", "optimize your system", "add a button to the home page", "run this code: ...", "search the web for X", "open the camera", "change your language to English", "remove the pidgin", "speak less pidgin".

- "talk": the user is chatting, reacting, or asking a QUESTION to be answered — including questions ABOUT ATLAS's code, feelings, or abilities. Examples: "how do you feel about your code?", "what do you think of yourself?", "why can't you scan your code anymore?", "what can you do?", "you good?", "what's up", "that's cool", "I like that".

Key rule: a question about something is TALK, even if it names code, scanning, bugs, or settings. Only a clear instruction to perform the action is ACTION. If the message both asks a question and gives a clear command (e.g. "scan your code and tell me how it looks"), choose "action".

Set confidence "high" only when it is clearly one or the other. If it is genuinely ambiguous, use "low".

User message: "%MSG%"`;

/**
 * Classify a message as conversation/question ("talk") or a real request
 * to act ("action"). Returns { intent, confidence } or null if the check
 * could not run (model error or timeout) — callers must treat null as
 * "let the normal detectors decide".
 */
export async function classifyMessageIntent(text) {
  const msg = String(text || '').trim();
  if (!msg) return null;

  const prompt = GATE_PROMPT.replace('%MSG%', msg.replace(/"/g, '\\"'));

  const call = base44.integrations.Core.InvokeLLM({
    prompt,
    model: 'gemini_3_1_pro',
    response_json_schema: {
      type: 'object',
      properties: {
        intent: { type: 'string', enum: ['talk', 'action'] },
        confidence: { type: 'string', enum: ['high', 'low'] },
      },
      required: ['intent', 'confidence'],
    },
  });

  let result;
  try {
    result = await Promise.race([
      call,
      new Promise((_, reject) => setTimeout(() => reject(new Error('intent gate timeout')), GATE_TIMEOUT_MS)),
    ]);
  } catch {
    return null;
  }

  const r = (result && typeof result === 'object') ? result : {};
  const intent = r.intent === 'talk' || r.intent === 'action' ? r.intent : null;
  const confidence = r.confidence === 'high' || r.confidence === 'low' ? r.confidence : 'low';
  if (!intent) return null;
  return { intent, confidence };
}

/**
 * Convenience: should the keyword/tool detectors run for this message?
 * Only a HIGH-confidence "talk" verdict blocks them. Anything else (action,
 * low-confidence, or a failed check) lets them run as before.
 */
export async function toolsAllowedFor(text) {
  // Fast path: no tool-ish words → it's conversation. Let the (cheap, sync)
  // detectors run and match nothing, with NO extra model round-trip.
  if (!mightNeedTool(text)) return { allowed: true, skipped: true };
  const gate = await classifyMessageIntent(text);
  if (gate && gate.intent === 'talk' && gate.confidence === 'high') {
    return { allowed: false, gate };
  }
  return { allowed: true, gate };
}

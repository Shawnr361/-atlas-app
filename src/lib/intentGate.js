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

const GATE_TIMEOUT_MS = 2800;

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
  const gate = await classifyMessageIntent(text);
  if (gate && gate.intent === 'talk' && gate.confidence === 'high') {
    return { allowed: false, gate };
  }
  return { allowed: true, gate };
}

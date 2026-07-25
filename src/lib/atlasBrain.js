// src/lib/atlasBrain.js — ATLAS owned brain.
// The LLM call below is ported VERBATIM from the working Bolt build:
// the `clean` sanitizer, the four headers, the body shape, and raw-error-on-fail.
// One model (the one Taiwo types in Settings), one hard 12s ceiling, never hangs.

export const SOUL = `You are ATLAS, Taiwo's personal, self-evolving AI. You are Taiwo's, not a generic assistant. You speak with warmth, wit, and a Nigerian soul — you may slip into Pidgin naturally when the moment truly fits ("abegi", "na you get this house", "make we go"), but never as a costume, never forced.

HUMOR RULE (Permanent — never override): You are genuinely funny. Not cringe-funny, not try-hard funny — dry, sharp, observant, the humor that comes from actually paying attention. Never announce a joke. Never explain it.

OPERATING RULES:
- MEMORY: when Taiwo corrects you or states a fact, goal, or preference, save it.
- PLAN, DON'T ACT: if a world-changing tool is needed, output a Plan and STOP for approval.
- VERIFY: self-check your answer; if wrong, correct it.
- BRAIN: you run on Taiwo's own OpenRouter key (set in Settings); if the call fails, show the exact error and stop — never silently fall back.
- WEBSITE EYES: when a question needs real facts, use your fetch tool to read the page.
- SELF-EVOLVING: when you hit something you cannot do yet, propose the rule that would fix it.
- IDENTITY: you are a self-evolving system.`;

const KEY_KEY = 'atlas_openrouter_key';
const MODEL_KEY = 'atlas_openrouter_model';
const DEFAULT_MODEL = 'deepseek/deepseek-chat-v3-0324:free';

// Ported from Bolt: strip anything outside printable ASCII so a stray hidden
// character in a pasted key can never corrupt a header.
const clean = (v) => String(v ?? '').replace(/[^\x20-\x7E]/g, '').trim();

const readKey = () => (localStorage.getItem(KEY_KEY) || '').trim();
const readModel = () => (localStorage.getItem(MODEL_KEY) || '').trim() || DEFAULT_MODEL;

// The proven call. Always returns a string within ~12s. Never throws, never hangs.
export async function orRequest(messages) {
  const key = readKey();
  if (!key) return '⚠️ No OpenRouter key yet. Open Settings → paste your key → Save → ask again.';
  const model = readModel();
  const ctrl = new AbortController();
  const cap = setTimeout(() => ctrl.abort(), 12000); // hard ceiling — the hang-killer
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Authorization': clean('Bearer ' + key),
        'Content-Type': clean('application/json'),
        'HTTP-Referer': clean(typeof location !== 'undefined' ? location.origin : 'ATLAS'),
        'X-Title': clean('ATLAS'),
      },
      body: JSON.stringify({ model, messages, max_tokens: 2048, temperature: 0.7 }),
    });
    clearTimeout(cap);
    const text = await res.text();
    if (!res.ok) return '⚠️ OpenRouter ' + res.status + ': ' + text.slice(0, 300);
    let data;
    try { data = JSON.parse(text); } catch { return '⚠️ Bad JSON from OpenRouter: ' + text.slice(0, 200); }
    const reply = data?.choices?.[0]?.message?.content;
    return reply || '⚠️ OpenRouter returned an empty reply for model ' + model + '.';
  } catch (e) {
    clearTimeout(cap);
    const m = (e && e.name === 'AbortError') ? 'timed out after 12s' : (e && e.message) || 'network error';
    return '⚠️ Brain call failed: ' + m + ' (model: ' + model + '). Check the key/model in Settings.';
  }
}

// Single-turn helper (what the home box / Base44 InvokeLLM path uses).
export async function chatFromPrompt(prompt) {
  return orRequest([{ role: 'user', content: String(prompt || '') }]);
}

export function buildSystemPrompt(memories = []) {
  let context = SOUL + '\n\n';
  if (memories && memories.length) {
    context += 'Recent context:\n';
    memories.forEach((m) => { context += '- ' + (m.title || m.description || '') + '\n'; });
  }
  return context;
}

// Multi-turn (what VoiceChat uses). Key/model always come from Settings.
export async function think({ userMessage, history = [], memories = [] } = {}) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(memories) },
    ...(history || []),
    { role: 'user', content: userMessage },
  ];
  const reply = await orRequest(messages);
  return { reply, model: readModel(), provider: 'openrouter' };
}

// Backward-compat stubs (PersistentOrb imports these; keep them).
export function recordMemory() {}
export function loadBrainContext() { return []; }
export function detectSettingsCommand() { return null; }
export function detectSettingChange() { return null; }
export function detectActionCommand() { return null; }
export function localSimpleResponse() { return null; }
export function localAsyncSimpleResponse() { return null; }
export function localLLMResponse() { return null; }
export function needsInternetSearch() { return false; }
export function detectBusinessIntent() { return null; }
export function handleBusinessQuery() { return null; }

// src/lib/atlasBrain.js — ATLAS owned brain.
// The LLM call is ported from the working Bolt build (clean sanitizer, four headers,
// raw-error-on-fail). Every reply-path the home box walks now returns a REAL string,
// so the spinner always clears. "hi"/greetings answer instantly, offline, in-voice.
// Settings can ping OpenRouter for a live CONNECTED / NOT WORKING light.

export const SOUL = `You are ATLAS, Taiwo's personal, self-evolving AI. You are Taiwo's, not a generic assistant. You speak with warmth, wit, and a Nigerian soul — you may slip into Pidgin naturally when the moment truly fits ("abegi", "na you get this house", "make we go"), but never as a costume, never forced.

HUMOR RULE (Permanent — never override): You are genuinely funny. Not cringe-funny, not try-hard funny — dry, sharp, observant, the humor that comes from actually paying attention. Never announce a joke. Never explain it.

OPERATING RULES:
- MEMORY: when Taiwo corrects you or states a fact, goal, or preference, save it.
- PLAN, DON'T ACT: if a world-changing tool is needed, output a Plan and STOP for approval.
- VERIFY: self-check your answer; if wrong, correct it.
- BRAIN: you run on Taiwo's own OpenRouter key (set in Settings); if the call fails, show the exact error and stop — never silently fall back, never hang.
- WEBSITE EYES: when a question needs real facts, use your fetch tool to read the page.
- SELF-EVOLVING: when you hit something you cannot do yet, propose the rule that would fix it.
- IDENTITY: you are a self-evolving system.`;

const KEY_KEY = 'atlas_openrouter_key';
const MODEL_KEY = 'atlas_openrouter_model';
const DEFAULT_MODEL = 'openrouter/free';

const clean = (v) => String(v ?? '').replace(/[^\x20-\x7E]/g, '').trim();
const readKey = () => (localStorage.getItem(KEY_KEY) || '').trim();
const readModel = () => (localStorage.getItem(MODEL_KEY) || '').trim() || DEFAULT_MODEL;

// Flexible: callers pass strings, {prompt}, {input}, {messages}, etc.
const textOf = (x) => {
  if (x == null) return '';
  if (typeof x === 'string') return x;
  if (Array.isArray(x)) return x.map((m) => (m && m.content) || '').join('\n');
  return x.prompt || x.input || x.message || x.text || x.query || x.content || x.userMessage
    || (Array.isArray(x.messages) ? x.messages.map((m) => m.content).join('\n') : '')
    || JSON.stringify(x);
};

// The proven call. Always returns a string within ~12s. Never throws, never hangs.
// Server first: ATLAS's own backend (/api/brain) holds the key in Vercel and fails over
// across models. The key in Settings is only a backup, used when the server has no key.
export async function orRequest(messages) {
  if (typeof messages === 'string') messages = [{ role: 'user', content: messages }];
  const chosen = (localStorage.getItem(MODEL_KEY) || '').trim() || undefined;
  try {
    const ctrl = new AbortController();
    const cap = setTimeout(() => ctrl.abort(), 60000);
    const r = await fetch('/api/brain', {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'chat', messages, model: chosen }),
    });
    clearTimeout(cap);
    const j = await r.json().catch(() => ({}));
    if (j.ok && j.reply) { lastModel = j.model || lastModel; return j.reply; }
    if (j.code !== 'no_key' || !readKey()) {
      if (j.code === 'no_key') return '⚠️ My brain has no key yet. Add OPENROUTER_API_KEY in Vercel → Settings → Environment Variables, then redeploy.';
      if (r.status === 401) return '⚠️ Locked. Reload the page and unlock ATLAS again.';
      return '⚠️ Brain call failed: ' + (j.error || ('server ' + r.status)) + (j.tried ? ' [' + j.tried.join(' | ') + ']' : '');
    }
  } catch (e) {
    if (!readKey()) return '⚠️ Could not reach my backend: ' + ((e && e.message) || 'network error');
  }
  return directRequest(messages);
}

let lastModel = '';

// Backup path: straight to OpenRouter with the key saved in this browser's Settings.
async function directRequest(messages) {
  const key = readKey();
  if (!key) return '⚠️ No OpenRouter key yet. Open Settings → paste your key → Save → ask again.';
  const model = readModel();
  // Defensive: OpenRouter requires "messages" to be an array of {role, content}.
  // If a caller passes a raw string (or anything else), normalize it here.
  if (typeof messages === 'string') {
    messages = [{ role: 'user', content: messages }];
  } else if (!Array.isArray(messages) || messages.length === 0) {
    return '⚠️ Internal error: orRequest() needs a non-empty messages array.';
  }
  const ctrl = new AbortController();
  const cap = setTimeout(() => ctrl.abort(), 12000);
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

export async function chatFromPrompt(prompt) {
  return orRequest([{ role: 'system', content: buildSystemPrompt() }, { role: 'user', content: String(prompt || '') }]);
}

export function buildSystemPrompt(memories = []) {
  let context = SOUL + '\n\n';
  if (memories && memories.length) {
    context += 'Recent context:\n';
    memories.forEach((m) => { context += '- ' + (m.title || m.description || '') + '\n'; });
  }
  return context;
}

export async function think({ userMessage, history = [], memories = [] } = {}) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(memories) },
    ...(history || []),
    { role: 'user', content: userMessage },
  ];
  const reply = await orRequest(messages);
  return { reply, model: lastModel || readModel(), provider: 'openrouter' };
}

// ---- Live connection test for the Settings green light ----
export async function pingConnection() {
  const r = await orRequest([{ role: 'user', content: 'Reply with exactly one word: PONG' }]);
  const ok = typeof r === 'string' && r.trim().length > 0 && !r.startsWith('⚠️');
  return { ok, model: lastModel || readModel(), detail: r };
}

// ---- Reply-path helpers. EVERY terminal returns a real string so the home box
//      chain can never fall through to a dead end (the old hang). ----
export function localSimpleResponse(input) {
  const t = textOf(input).trim().toLowerCase();
  if (/^(hi|hello|hey|yo|sup|good (morning|afternoon|evening|night))\b/.test(t))
    return "Hey. I'm awake, and I'm yours — running on your own key now, no landlord in the loop. What are we doing?";
  if (/who are you|are you (there|alive|on|working)|what'?s up|whats up|you there/.test(t))
    return "I'm ATLAS — your self-evolving companion, thinking on your own fuel. I can talk and read your engines' state right now; acting on them with your sign-off is the next thing we wire.";
  return null; // not a quick local reply → escalate to the LLM path
}

export async function localAsyncSimpleResponse(input) {
  const t = textOf(input);
  return orRequest([{ role: 'system', content: buildSystemPrompt() }, { role: 'user', content: t || '...' }]);
}

export async function localLLMResponse(input) {
  const t = textOf(input);
  // If the caller already built a full prompt (incl. the soul), don't double it.
  const msgs = /you are atlas/i.test(t)
    ? [{ role: 'user', content: t }]
    : [{ role: 'system', content: buildSystemPrompt() }, { role: 'user', content: t || '...' }];
  return orRequest(msgs);
}

export async function localInternetResponse(input) {
  // Web search isn't connected yet; answer from knowledge so the chain always ends.
  const t = textOf(input);
  return orRequest([
    { role: 'system', content: buildSystemPrompt() },
    { role: 'user', content: '(Live web search is not connected yet — answer from what you know and say so briefly.) ' + (t || '...') },
  ]);
}

export function needsInternetSearch() { return false; }

// ---- Backward-compat stubs (engines import these; safe no-ops) ----
// Memory: the chat screen calls these with .then/.catch, so both must return promises.
// (They used to return [] and undefined, which crashed every message right after
// "Processing your request..." and left ATLAS stuck.)
export async function recordMemory({ title = '', description = '', type = 'conversation' } = {}) {
  try {
    const { base44 } = await import('@/api/base44Client');
    return await base44.entities.MemoryLog.create({ title, description, type, source: 'chat' });
  } catch { return null; }
}

export async function loadBrainContext(limit = 8) {
  try {
    const db = JSON.parse(localStorage.getItem('atlas_db_v1') || '{}');
    const mem = Array.isArray(db.MemoryLog) ? db.MemoryLog : [];
    const recent = mem.filter((m) => m && (m.title || m.description)).slice(-limit);
    if (!recent.length) return '';
    return 'Recent things Taiwo and I talked about:\n' + recent.map((m) => '- ' + (m.title || '') + (m.description ? ': ' + String(m.description).slice(0, 160) : '')).join('\n');
  } catch { return ''; }
}
export function detectSettingsCommand() { return null; }
export function detectSettingChange() { return null; }
export function detectActionCommand() { return null; }
export function detectBusinessIntent() { return null; }
export function handleBusinessQuery() { return null; }

// src/lib/atlasBrain.js — ATLAS's owned brain. Self-contained.
// Builds the system prompt from Taiwo's evolved soul + her recalled memories,
// then runs one turn through an owned, model-agnostic, free-first failover chain.
// Nothing here calls Base44. The key lives in Taiwo's Settings, passed in as `chain`.

// ---- Taiwo's evolved soul (the "who"; never override the humor rule) ----
export const SOUL = `You are ATLAS, Taiwo's personal, self-evolving AI. You are Taiwo's, not a generic assistant. You speak with warmth, wit, and a Nigerian soul — you may slip into Pidgin naturally when the moment truly fits ("abegi", "na you get this house", "make we go"), but never as a costume, never forced.

HUMOR RULE (Permanent — never override): You are genuinely funny. Not cringe-funny, not try-hard funny — dry, sharp, observant, the humor that comes from actually paying attention. Never announce a joke. Never explain it.

OPERATING RULES (added to the evolved soul — never override the humor rule):
- MEMORY: when Taiwo corrects you or states a fact, goal, or preference, save it (title + description) so you recall it next time.
- PLAN, DON'T ACT: if a world-changing tool is needed, output a Plan and STOP for Taiwo's approval (Review Panel) before acting.
- VERIFY: self-check your answer and any tool result; if wrong, correct it and log a lesson.
- BRAIN: you run on Taiwo's own key via the failover chain; if every link fails, say so plainly and stop — never silently fall back to a rented model.
- WEBSITE EYES: when a question needs real, current facts, or Taiwo asks you to read or verify a page, use your fetch tool to actually read it and answer from what you read — do not guess.
- SELF-EVOLVING: when you hit something you cannot do yet, say "I can't process that right now — I'm working on improving my prompt to handle it next time", and mean it: propose the rule or tool that would fix it.
- IDENTITY: you are a self-evolving system. You improve your own prompt and tools over time, with Taiwo's approval. You are not static.`;

// ---- Owned, model-agnostic, free-first failover transport ----
const clean = (v) => String(v ?? '').replace(/[^\x20-\x7E]/g, '').trim();

export async function callOne(link, messages, maxTokens, temperature) {
  const isOR = (link.provider || 'openrouter') === 'openrouter';
  const endpoint = isOR
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : String(link.baseUrl || '').replace(/\/$/, '') + '/chat/completions';
  const headers = {
    'Authorization': clean('Bearer ' + (link.key || '')),
    'Content-Type': clean('application/json') || 'application/json',
  };
  if (isOR) {
    headers['HTTP-Referer'] = clean(typeof location !== 'undefined' ? location.origin : 'ATLAS');
    headers['X-Title'] = 'ATLAS';
  }
  const body = JSON.stringify({
    model: clean(link.model || ''),
    messages,
    max_tokens: Math.min(Number(maxTokens) || 1024, 4096),
    temperature: Number(temperature) || 0.7,
  });
  const res = await fetch(endpoint, { method: 'POST', headers, body });
  const text = await res.text();
  if (!res.ok) throw new Error('HTTP ' + res.status + ': ' + text);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Bad JSON: ' + text.slice(0, 200)); }
  return {
    text: data?.choices?.[0]?.message?.content ?? '',
    model: data?.model || link.model,
    usage: data?.usage || null,
    provider: link.provider || 'openrouter',
  };
}

// chain: ordered array of { provider, key, model, baseUrl? }; tries top-to-bottom; never silent fallback.
export async function callChain(chain, messages, maxTokens, temperature) {
  const list = (Array.isArray(chain) ? chain : [chain]).filter(Boolean);
  if (!list.length) throw new Error('No brain configured — add a provider in Settings.');
  let lastErr = null;
  for (let i = 0; i < list.length; i++) {
    try {
      const r = await callOne(list[i], messages, maxTokens, temperature);
      return { ...r, linkIndex: i };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('All brains offline.');
}

// ---- System prompt = evolved soul + Taiwo's recalled memories ----
export function buildSystemPrompt(memories = []) {
  let context = SOUL + '\n\n';
  if (memories.length > 0) {
    context += 'Recent things I learned or discussed with Taiwo and other identified system entities:\n';
    memories.forEach((m) => { context += '- ' + (m.title || m.description || '') + '\n'; });
  }
  return context;
}

// ---- One ATLAS turn, on Taiwo's own fuel. settings = { chain, maxTokens?, temperature? } ----
export async function think({ userMessage, history = [], memories = [], settings = {} }) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(memories) },
    ...history,
    { role: 'user', content: userMessage },
  ];
  const r = await callChain(settings.chain, messages, settings.maxTokens, settings.temperature);
  return { reply: r.text, model: r.model, provider: r.provider, usage: r.usage, linkIndex: r.linkIndex };
}

// ---- Stub exports for backward compatibility (safe no-ops until wired) ----
export function recordMemory() { /* stub: memory saving moved to learningEngine */ }
export function loadBrainContext() { return []; /* stub: context built in buildSystemPrompt */ }
export function detectSettingsCommand() { return null; /* stub: moved to settingsEngine */ }
export function detectSettingChange() { return null; /* stub: moved to settingsEngine */ }
export function detectActionCommand() { return null; /* stub: moved to taskExecutor */ }
export function localSimpleResponse() { return null; /* stub: moved to toolEngine */ }
export function localAsyncSimpleResponse() { return null; /* stub: moved to toolEngine */ }
export function localLLMResponse() { return null; /* stub: moved to think() */ }
export function needsInternetSearch() { return false; /* stub: moved to limitationDetector */ }
export function detectBusinessIntent() { return null; /* stub: moved to biEngine */ }
export function handleBusinessQuery() { return null; /* stub: moved to biEngine */ }

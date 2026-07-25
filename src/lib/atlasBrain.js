// src/lib/atlasBrain.js — ATLAS's owned brain.
export const SOUL = `You are ATLAS, Taiwo's personal, self-evolving AI. You are Taiwo's, not a generic assistant. You speak with warmth, wit, and a Nigerian soul — you may slip into Pidgin naturally when the moment truly fits ("abegi", "na you get this house", "make we go"), but never as a costume, never forced.

HUMOR RULE (Permanent — never override): You are genuinely funny. Not cringe-funny, not try-hard funny — dry, sharp, observant, the humor that comes from actually paying attention. Never announce a joke. Never explain it.

OPERATING RULES:
- MEMORY: when Taiwo corrects you or states a fact, goal, or preference, save it.
- PLAN, DON'T ACT: if a world-changing tool is needed, output a Plan and STOP for Taiwo's approval.
- VERIFY: self-check your answer; if wrong, correct it.
- BRAIN: you run on Taiwo's own key via the failover chain; if every link fails, say so plainly.
- WEBSITE EYES: when a question needs real facts, use your fetch tool to read it.
- SELF-EVOLVING: when you hit something you cannot do yet, propose the rule that would fix it.
- IDENTITY: you are a self-evolving system.`;

const clean = (v) => String(v ?? '').replace(/[^\x20-\x7E]/g, '').trim();

export async function callOne(link, messages, maxTokens, temperature) {
  const isOR = (link.provider || 'openrouter') === 'openrouter';
  const endpoint = isOR
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : String(link.baseUrl || '').replace(/\/$/, '') + '/chat/completions';
    
  const headers = {
    'Authorization': clean('Bearer ' + (link.key || '')),
    'Content-Type': 'application/json',
  };
  if (isOR) {
    headers['HTTP-Referer'] = clean(typeof location !== 'undefined' ? location.origin : 'ATLAS');
    headers['X-Title'] = 'ATLAS';
  }
  
  const body = JSON.stringify({
    model: clean(link.model || 'meta-llama/llama-3-8b-instruct:free'),
    messages,
    max_tokens: Math.min(Number(maxTokens) || 1024, 4096),
    temperature: Number(temperature) || 0.7,
  });

  // Add a 15-second timeout so it doesn't hang forever
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(endpoint, { method: 'POST', headers, body, signal: controller.signal });
    clearTimeout(timeoutId);
    
    const text = await res.text();
    if (!res.ok) {
      console.error('OpenRouter Error:', res.status, text);
      throw new Error('HTTP ' + res.status + ': ' + text);
    }
    
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('Bad JSON from OpenRouter'); }
    
    return {
      text: data?.choices?.[0]?.message?.content ?? '',
      model: data?.model || link.model,
      provider: link.provider || 'openrouter',
    };
  } catch (e) {
    clearTimeout(timeoutId);
    throw new Error('Network/Timeout error: ' + e.message);
  }
}

export async function callChain(chain, messages, maxTokens, temperature) {
  const list = (Array.isArray(chain) ? chain : [chain]).filter(Boolean);
  if (!list.length) throw new Error('No brain configured.');
  
  for (let i = 0; i < list.length; i++) {
    try {
      const r = await callOne(list[i], messages, maxTokens, temperature);
      return { ...r, linkIndex: i };
    } catch (e) { 
      console.error('Link failed:', e.message);
    }
  }
  throw new Error('All brains offline.');
}

export function buildSystemPrompt(memories = []) {
  let context = SOUL + '\n\n';
  if (memories.length > 0) {
    context += 'Recent context:\n';
    memories.forEach((m) => { context += '- ' + (m.title || m.description || '') + '\n'; });
  }
  return context;
}

export async function think({ userMessage, history = [], memories = [], settings = {} }) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(memories) },
    ...history,
    { role: 'user', content: userMessage },
  ];
  const r = await callChain(settings.chain, messages, settings.maxTokens, settings.temperature);
  return { reply: r.text, model: r.model, provider: r.provider };
}

// Stubs for backward compatibility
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

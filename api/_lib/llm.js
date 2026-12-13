// api/_lib/llm.js: ATLAS's brain, server side. The OpenRouter key lives only in Vercel
// (OPENROUTER_API_KEY) and never reaches the browser. Calls fail over down a chain of models,
// the same idea as atlas-self's callChain, so one retired or busy model doesn't silence ATLAS.

const DEFAULT_CHAIN = ['openrouter/free', 'deepseek/deepseek-chat-v3-0324:free', 'meta-llama/llama-3.3-70b-instruct:free'];

export const hasKey = () => !!process.env.OPENROUTER_API_KEY;

export function modelChain(preferred) {
  const fromEnv = (process.env.OPENROUTER_MODELS || process.env.OPENROUTER_MODEL || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const chain = [preferred, ...fromEnv, ...DEFAULT_CHAIN].filter(Boolean);
  return [...new Set(chain)].slice(0, 5);
}

async function callOne(model, messages, opts) {
  const ctrl = new AbortController();
  const cap = setTimeout(() => ctrl.abort(), opts.timeoutMs || 25000);
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.PUBLIC_URL || 'https://atlas.local',
        'X-Title': 'ATLAS',
      },
      body: JSON.stringify({ model, messages, max_tokens: opts.max_tokens || 2048, temperature: opts.temperature ?? 0.6 }),
    });
    const text = await res.text();
    if (!res.ok) return { ok: false, status: res.status, error: `${model}: ${res.status} ${text.slice(0, 200)}` };
    let data;
    try { data = JSON.parse(text); } catch { return { ok: false, error: `${model}: bad JSON` }; }
    const reply = data?.choices?.[0]?.message?.content;
    if (!reply) return { ok: false, error: `${model}: empty reply` };
    return { ok: true, reply, model: data.model || model };
  } catch (e) {
    return { ok: false, error: `${model}: ${e?.name === 'AbortError' ? 'timed out' : e?.message || 'network error'}` };
  } finally { clearTimeout(cap); }
}

// Tries each model in turn. Returns {ok, reply, model, tried} or {ok:false, error, tried}.
export async function think(messages, opts = {}) {
  if (!hasKey()) return { ok: false, code: 'no_key', error: 'OPENROUTER_API_KEY is not set in Vercel.' };
  if (typeof messages === 'string') messages = [{ role: 'user', content: messages }];
  const tried = [];
  const deadline = Date.now() + (opts.budgetMs || 50000);
  for (const model of modelChain(opts.model)) {
    const left = deadline - Date.now();
    if (left < 3000) { tried.push(`${model}: skipped, out of time`); break; }
    const r = await callOne(model, messages, { ...opts, timeoutMs: Math.min(opts.timeoutMs || 20000, left) });
    tried.push(r.ok ? model : r.error);
    if (r.ok) return { ...r, tried };
    if (r.status === 401 || r.status === 402) return { ok: false, code: 'key_problem', error: r.error, tried };
  }
  return { ok: false, code: 'all_failed', error: 'Every model in the chain failed.', tried };
}

// Old interface kept for api/atlas.js, api/tools.js and api/integrations.js.
export async function llm(messages, opts = {}) {
  const r = await think(messages, opts);
  if (!r.ok) throw new Error(r.error + (r.tried ? ` (${r.tried.join(' | ')})` : ''));
  return r.reply;
}

export async function llmJSON(messages, opts = {}) {
  const raw = await llm(messages, opts);
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(cleaned); } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) { try { return JSON.parse(match[0]); } catch {} }
    throw new Error(`Model did not return valid JSON: ${cleaned.slice(0, 200)}`);
  }
}

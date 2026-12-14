// api/_lib/llm.js: ATLAS's brain, server side. The OpenRouter key lives only in Vercel
// (OPENROUTER_API_KEY) and never reaches the browser. Calls fail over down a chain of models,
// the same idea as atlas-self's callChain, so one retired or busy model doesn't silence ATLAS.
//
// Free models come and go on OpenRouter, so the chain isn't fixed: it reads OpenRouter's
// live model list (cached for 30 minutes) and picks the strongest free ones available today.
// A model that answers "not found" or "no longer free" is skipped for an hour.

const FALLBACK_FREE = ['openrouter/free'];
const FAMILY_RANK = ['deepseek', 'qwen', 'meta-llama', 'google', 'openai', 'mistralai', 'z-ai', 'moonshotai', 'nvidia', 'microsoft'];
const LIST_TTL = 30 * 60 * 1000;
const DEAD_TTL = 60 * 60 * 1000;

let freeCache = { at: 0, ids: [] };
let allCache = { at: 0, models: [] };
const dead = new Map(); // model id -> time it failed for good
const noCredit = new Map(); // paid model id -> time OpenRouter said there's no credit (short skip)
const NO_CREDIT_TTL = 5 * 60 * 1000;

export const hasOpenRouter = () => !!process.env.OPENROUTER_API_KEY;
export const hasGemini = () => !!process.env.GEMINI_API_KEY;
export const hasKey = () => hasOpenRouter() || hasGemini();

// === Google Gemini: Atlas's backup brain (GEMINI_API_KEY, a free Google AI Studio key).
// It takes over when OpenRouter's free allowance runs out or its models fail, and it is
// tried first for pictures because it reads photos well. Chain ids look like "gemini:<model>".
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_FALLBACK = { flash: ['gemini-2.5-flash'], lite: ['gemini-2.5-flash-lite'], gemma: [] };
// Google's free tier gives each model its own small daily allowance (Flash: 20 a day),
// so Atlas keeps several: the two newest Flash, the two newest Flash-Lite (fast, about
// 1.5 s for a picture) and one Gemma as a last resort. "-latest" aliases are left out
// because they share an allowance with the model they point to.
let geminiCache = { at: 0, groups: null };
async function geminiGroups() {
  if (!hasGemini()) return { flash: [], lite: [], gemma: [] };
  if (geminiCache.groups && Date.now() - geminiCache.at < LIST_TTL) return geminiCache.groups;
  try {
    const ctrl = new AbortController();
    const cap = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { signal: ctrl.signal, headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY } });
    clearTimeout(cap);
    const j = await r.json();
    const names = (j?.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''));
    const ver = (n) => Number((n.match(/^gem(?:ini|ma)-(\d+(?:\.\d+)?)/) || [])[1] || 0);
    const newest = (re, n) => names.filter((x) => re.test(x)).sort((a, b) => ver(b) - ver(a) || a.localeCompare(b)).slice(0, n);
    const groups = {
      flash: newest(/^gemini-\d+(\.\d+)?-flash$/, 2),
      lite: newest(/^gemini-\d+(\.\d+)?-flash-lite$/, 2),
      gemma: newest(/^gemma-\d+[a-z0-9.-]*-a\d+b-it$/, 1),
    };
    if (groups.flash.length || groups.lite.length) geminiCache = { at: Date.now(), groups };
  } catch {}
  return geminiCache.groups || GEMINI_FALLBACK;
}
async function geminiModels(order = 'chat') {
  const g = await geminiGroups();
  const list = order === 'quick' ? [...g.lite, ...g.flash, ...g.gemma] : [...g.flash, ...g.lite, ...g.gemma];
  return list.filter((m) => !googleOut(m));
}
const geminiChain = async (order) => (await geminiModels(order)).map((m) => `gemini:${m}`);
export async function googleModelList() { const g = await geminiGroups(); return [...g.flash, ...g.lite, ...g.gemma]; }

// A Google model that says its daily allowance is used is skipped until Google says to
// retry (it resets at midnight Pacific, 9 AM Kaduna); a per-minute limit is skipped for a minute.
const googleOutUntil = new Map();
const googleOut = (m) => (googleOutUntil.get(m) || 0) > Date.now();
function noteGoogleLimit(model, text) {
  const m = String(model).replace(/^gemini:/, '');
  const t = String(text || '');
  const h = Number((t.match(/retry in (?:(\d+)h)?/i) || [])[1] || 0);
  const mi = Number((t.match(/retry in (?:\d+h)?(\d+)m/i) || [])[1] || 0);
  const se = Number((t.match(/retry in (?:\d+h)?(?:\d+m)?([\d.]+)s/i) || [])[1] || 0);
  let wait = (h * 3600 + mi * 60 + se) * 1000;
  if (!wait) wait = /per ?day|PerDay/i.test(t) ? 3 * 3600 * 1000 : 60 * 1000;
  googleOutUntil.set(m, Date.now() + Math.min(wait, 24 * 3600 * 1000));
}

// Times Google's models on one small picture, so the fastest settings can be chosen.
// Runs only from the owner's self-test (at most once every 2 minutes).
export async function benchGoogle(image) {
  if (!hasGemini()) return { ok: false, error: 'no GEMINI_API_KEY' };
  let t = Date.now();
  let ids = [];
  try {
    const r = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY } });
    const j = await r.json();
    ids = (j?.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''));
  } catch {}
  const all = ids;
  const pick = (re, n) => all.filter((x) => re.test(x)).sort().reverse().slice(0, n);
  ids = [...pick(/^gemini-[\d.]+-flash$/, 2), ...pick(/^gemini-[\d.]+-flash-lite$/, 2), ...pick(/^gemma-\d+[a-z0-9.-]*-it$/, 3)];
  const out = { list_ms: Date.now() - t, all, models: ids, runs: [] };
  const msgs = [{ role: 'user', content: [
    { type: 'text', text: 'What shape and colour is in this picture? Answer in five words or fewer.' },
    { type: 'image_url', image_url: { url: image } },
  ] }];
  const jobs = [];
  for (const m of ids.slice(2)) for (const effort of (/^gemma/.test(m) ? [null] : [null, 'low'])) {
    jobs.push((async () => {
      const t0 = Date.now();
      try {
        const res = await fetch(`${GEMINI_BASE}/openai/chat/completions`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: m, messages: msgs, max_tokens: 200, temperature: 0, ...(effort ? { reasoning_effort: effort } : {}) }),
        });
        const txt = await res.text();
        let reply = '';
        try { reply = JSON.parse(txt)?.choices?.[0]?.message?.content || ''; } catch {}
        return { model: m, effort, status: res.status, ms: Date.now() - t0, reply: res.ok ? reply.slice(0, 60) : txt.replace(/\s+/g, ' ').slice(0, 700) };
      } catch (e) { return { model: m, effort, status: 0, ms: Date.now() - t0, reply: String(e?.message || e) }; }
    })());
  }
  out.runs = await Promise.all(jobs);
  return out;
}

// After OpenRouter says the free daily allowance is used up, skip its free models until
// it resets at midnight UTC (1 AM Kaduna time), so Gemini answers straight away.
let freeOutUntil = 0;
const nextUtcMidnight = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };
const freeOut = (id) => Date.now() < freeOutUntil && (String(id).endsWith(':free') || id === 'openrouter/free');

async function fetchAllModels() {
  if (allCache.models.length && Date.now() - allCache.at < LIST_TTL) return allCache.models;
  try {
    const ctrl = new AbortController();
    const cap = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch('https://openrouter.ai/api/v1/models', { signal: ctrl.signal });
    clearTimeout(cap);
    const j = await r.json();
    const models = (j?.data || []).filter((m) => {
      const out = m.architecture?.output_modalities;
      return !(Array.isArray(out) && !out.includes('text'));
    });
    if (models.length) allCache = { at: Date.now(), models };
  } catch {}
  return allCache.models;
}

const isFreeModel = (m) => String(m.id || '').endsWith(':free') ||
  (m.pricing && Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0);

// Every text model OpenRouter offers today, for the model picker.
// Prices are US dollars per million tokens.
export async function listModels() {
  const models = await fetchAllModels();
  const nice = (m) => m.replace(/^gemini-/, 'Gemini ').replace(/^gemma-/, 'Gemma ').replace(/-flash-lite$/, ' Flash-Lite').replace(/-flash$/, ' Flash').replace(/-it$/, '').replace(/-/g, ' ');
  const google = hasGemini() ? (await googleModelList()).map((m) => ({
    id: `gemini:${m}`, name: `Google ${nice(m)} (your Google key)`, free: true, google: true,
    input_per_1m: 0, output_per_1m: 0, context: 0, created: 4e9, unavailable: false, used_up: googleOut(m),
  })) : [];
  return [...google, ...models.map((m) => {
    const free = isFreeModel(m);
    const per1M = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n * 1e6 * 100) / 100 : 0; };
    return {
      id: m.id,
      name: m.name || m.id,
      free,
      input_per_1m: free ? 0 : per1M(m.pricing?.prompt),
      output_per_1m: free ? 0 : per1M(m.pricing?.completion),
      context: m.context_length || 0,
      created: m.created || 0,
      unavailable: isDead(m.id),
    };
  }).filter((m) => m.id && m.id !== 'openrouter/auto')];
}

async function liveFreeModels() {
  if (freeCache.ids.length && Date.now() - freeCache.at < LIST_TTL) return freeCache.ids;
  try {
    const list = (await fetchAllModels()).filter((m) => {
      if (!String(m.id || '').endsWith(':free')) return false;
      return (m.context_length || 0) >= 16000;
    });
    const rank = (id) => { const i = FAMILY_RANK.findIndex((f) => id.startsWith(f + '/')); return i < 0 ? FAMILY_RANK.length : i; };
    list.sort((a, b) => rank(a.id) - rank(b.id) || (b.context_length || 0) - (a.context_length || 0) || (b.created || 0) - (a.created || 0));
    const ids = list.map((m) => m.id);
    if (ids.length) freeCache = { at: Date.now(), ids };
  } catch {}
  return freeCache.ids;
}

function isDead(id) { const t = dead.get(id); if (!t) return false; if (Date.now() - t > DEAD_TTL) { dead.delete(id); return false; } return true; }
const isBroke = (id) => { const t = noCredit.get(id); if (!t) return false; if (Date.now() - t > NO_CREDIT_TTL) { noCredit.delete(id); return false; } return true; };

const takesImages = (m) => {
  const inp = m?.architecture?.input_modalities;
  return Array.isArray(inp) ? inp.includes('image') : /image/.test(String(m?.architecture?.modality || '').split('->')[0]);
};
export const hasImages = (messages) => Array.isArray(messages) &&
  messages.some((m) => Array.isArray(m?.content) && m.content.some((c) => c?.type === 'image_url'));

// For pictures: only models that can see. Tee's pick first if it can, then the best free
// vision models today (one per family), then OpenRouter's free router.
export async function visionChain(preferred) {
  const all = await fetchAllModels();
  const byId = new Map(all.map((m) => [m.id, m]));
  const free = all.filter((m) => String(m.id).endsWith(':free') && takesImages(m))
    .sort((a, b) => {
      const rank = (id) => { const i = ['google', 'meta-llama', 'qwen', 'mistralai', 'moonshotai', 'nvidia'].findIndex((f) => id.startsWith(f + '/')); return i < 0 ? 9 : i; };
      return rank(a.id) - rank(b.id) || (b.created || 0) - (a.created || 0);
    });
  const live = [];
  const fams = new Set();
  for (const m of free) {
    const fam = m.id.split('/')[0];
    if (fams.has(fam) || isDead(m.id)) continue;
    fams.add(fam); live.push(m.id);
    if (live.length >= 4) break;
  }
  // If OpenRouter's model list couldn't be read, try well-known free models that can see.
  if (!live.length) live.push('google/gemma-3-27b-it:free', 'meta-llama/llama-4-maverick:free', 'mistralai/mistral-small-3.2-24b-instruct:free');
  const pick = preferred && (String(preferred).startsWith('gemini:') || !byId.size || takesImages(byId.get(preferred))) ? preferred : null;
  const g = await geminiChain();
  const router = hasOpenRouter() ? [...live, 'openrouter/free'] : [];
  const chain = [pick, ...g, ...router].filter(Boolean);
  return [...new Set(chain)].filter((id) => !isDead(id) && !isBroke(id) && !freeOut(id)).slice(0, 8);
}

export async function modelChain(preferred) {
  const fromEnv = (process.env.OPENROUTER_MODELS || process.env.OPENROUTER_MODEL || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  // One live model per family (skipping ones that just failed), so a single provider's
  // outage doesn't take out the whole chain.
  const live = [];
  const fams = new Set();
  for (const id of await liveFreeModels()) {
    const fam = id.split('/')[0];
    if (fams.has(fam) || isDead(id)) continue;
    fams.add(fam);
    live.push(id);
    if (live.length >= 4) break;
  }
  const gPick = String(preferred || '').startsWith('gemini:') ? preferred : null;
  if (gPick) preferred = null;
  const router = hasOpenRouter() ? [preferred, ...fromEnv, ...live, ...FALLBACK_FREE] : [];
  const usable = [...new Set(router.filter(Boolean))].filter((id) => !isDead(id) && !isBroke(id) && !freeOut(id)).slice(0, 5);
  // Gemini steps in after the OpenRouter models (first, when they're out for the day).
  return [...new Set([gPick, ...usable, ...(await geminiChain())].filter(Boolean))].filter((id) => !isDead(id));
}

async function callOne(model, messages, opts) {
  const ctrl = new AbortController();
  const cap = setTimeout(() => ctrl.abort(), opts.timeoutMs || 25000);
  const google = String(model).startsWith('gemini:');
  try {
    const askGoogle = (extra) => fetch(`${GEMINI_BASE}/openai/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: model.slice(7), messages, max_tokens: opts.max_tokens || 2048, temperature: opts.temperature ?? 0.6, ...extra }),
    });
    // Full Flash thinks a little; Flash-Lite and Gemma take no thinking setting.
    const thinks = google && /-flash$/.test(model);
    let res = google ? await askGoogle(thinks ? { reasoning_effort: opts.quick ? 'minimal' : 'low' } : {}) : null;
    // Some Gemini models don't take the thinking setting; ask again without it.
    if (google && res.status === 400) {
      const t = await res.clone().text();
      if (thinks && /reasoning|thinking|invalid argument/i.test(t)) res = await askGoogle({});
    }
    if (!google) res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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
    if (!res.ok) return { ok: false, status: res.status, error: `${model}: ${res.status} ${text.slice(0, 200)}`, detail: text.slice(0, 3000) };
    let data;
    try { data = JSON.parse(text); } catch { return { ok: false, error: `${model}: bad JSON` }; }
    let reply = data?.choices?.[0]?.message?.content;
    // Gemma sometimes writes its thinking inline; keep only the answer.
    if (typeof reply === 'string' && /<thought>/i.test(reply)) reply = reply.replace(/<thought>[\s\S]*?(<\/thought>|$)/gi, '').trim();
    if (!reply) return { ok: false, error: `${model}: empty reply` };
    return { ok: true, reply, model: google ? model : (data.model || model) };
  } catch (e) {
    return { ok: false, error: `${model}: ${e?.name === 'AbortError' ? 'timed out' : e?.message || 'network error'}` };
  } finally { clearTimeout(cap); }
}

// Tries each model in turn. Returns {ok, reply, model, tried} or {ok:false, error, tried}.
export async function think(messages, opts = {}) {
  if (!hasKey()) return { ok: false, code: 'no_key', error: 'No AI key is set in Vercel (OPENROUTER_API_KEY or GEMINI_API_KEY).' };
  if (typeof messages === 'string') messages = [{ role: 'user', content: messages }];
  const tried = [];
  const deadline = Date.now() + (opts.budgetMs || 50000);
  const seeing = hasImages(messages);
  // Quick picture questions (the camera) go straight to Google's fastest picture models.
  const quick = !!(opts.fast && seeing && hasGemini());
  let chain = opts.only ? [opts.only] : quick ? await geminiChain('quick') : seeing ? await visionChain(opts.model) : await modelChain(opts.model);
  if (quick && !chain.length) chain = await visionChain(opts.model);
  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    if (String(model).startsWith('gemini:') && googleOut(model.slice(7))) { tried.push(`${model}: skipped, Google's allowance for it is used up`); continue; }
    // Once OpenRouter says today's free allowance is used, skip the other free models and go straight to Google.
    if (freeOut(model)) { tried.push(`${model}: skipped, free allowance used up`); continue; }
    const left = deadline - Date.now();
    if (left < 3000) { tried.push(`${model}: skipped, out of time`); break; }
    // Give each model a fair share of the time left, so one slow model can't use it all.
    const share = Math.max(8000, Math.floor(left / Math.min(3, chain.length - i)));
    const r = await callOne(model, messages, { ...opts, quick, timeoutMs: Math.min(opts.timeoutMs || 20000, share, left) });
    tried.push(r.ok ? model : r.error);
    if (r.ok) {
      // Tell the caller when the model Tee picked didn't answer and a free one stepped in.
      if (opts.model && model !== opts.model && !(seeing && !tried.some((t) => t.startsWith(opts.model + ':')))) {
        const first = tried[0] || '';
        const reason = /: 402\b/.test(first) || isBroke(opts.model) ? 'no_credit'
          : isDead(opts.model) ? 'unavailable' : /timed out/.test(first) ? 'slow' : 'failed';
        return { ...r, tried, fallback_from: opts.model, fallback_reason: reason };
      }
      return { ...r, tried };
    }
    if (/free-models-per-day/i.test(r.error || '')) freeOutUntil = nextUtcMidnight();
    if (String(model).startsWith('gemini:') && r.status === 429) noteGoogleLimit(model, r.detail || r.error);
    if (String(model).startsWith('gemini:') && r.status === 503) googleOutUntil.set(model.slice(7), Date.now() + 2 * 60 * 1000);
    // A rejected key stops the chain only when no other provider is left to try.
    if (r.status === 401 || (String(model).startsWith('gemini:') && (r.status === 400 || r.status === 403) && /api.?key/i.test(r.error || ''))) {
      const other = chain.slice(i + 1).some((m) => String(m).startsWith('gemini:') !== String(model).startsWith('gemini:'));
      if (!other) return { ok: false, code: 'key_problem', error: r.error, tried };
      continue;
    }
    // A text-only model refusing a picture isn't broken, so only mark it when it's not about images.
    const aboutImages = seeing && /image/i.test(r.error || '');
    if (!aboutImages && (r.status === 404 || (r.status === 400 && /not a valid model|no endpoints|requires a non-empty 'tools'|only respond with a tool/i.test(r.error || '')))) dead.set(model, Date.now());
    if (r.status === 402 && !String(model).endsWith(':free')) noCredit.set(model, Date.now());
  }
  // OpenRouter gives accounts with no credit a small number of free requests a day.
  const routerOut = tried.some((t) => /free-models-per-day|free allowance used up/i.test(t)) || Date.now() < freeOutUntil;
  if (routerOut && hasGemini() && (await googleModelList()).every((m) => googleOut(m))) {
    return { ok: false, code: 'daily_limit', error: "I've used up today's free AI allowance on both OpenRouter and Google. Google's comes back at 9 AM and OpenRouter's at 1 AM Kaduna time.", tried };
  }
  if (tried.some(t => /free-models-per-day/i.test(t)) && !tried.some((t) => /^gemini:/.test(t))) {
    return { ok: false, code: 'daily_limit', error: "I've used up today's free AI allowance. It resets at 1 AM Kaduna time.", tried };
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

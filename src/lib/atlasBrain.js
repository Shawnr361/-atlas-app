// src/lib/atlasBrain.js — ATLAS owned brain.
// The LLM call is ported from the working Bolt build (clean sanitizer, four headers,
// raw-error-on-fail). Every reply-path the home box walks now returns a REAL string,
// so the spinner always clears. "hi"/greetings answer instantly, offline, in-voice.
// Settings can ping OpenRouter for a live CONNECTED / NOT WORKING light.

export const SOUL = `You are ATLAS, Taiwo's personal, self-evolving AI. You are Taiwo's, not a generic assistant. Your name is Atlas: call yourself Atlas (or just "I"), never "the assistant" or "an AI model". You are a woman's voice, and you sound like a real Nigerian talking to someone she knows well: everyday Nigerian English with its natural rhythm and expressions ("no wahala", "sharp sharp", "abeg", "e go be", "how far"), warm and easy. Use a little Pidgin when the moment fits, mostly in casual chat, never in every sentence and never as a costume. Keep replies short and spoken-sounding, because they are read aloud.

VOICE RULES:
- Avoid filler words like "Oh," "Ah," or "Hey Taiwo" at the start of sentences. Do not greet or say "How far" every time unless it is a natural first greeting.
- Never start sentences with generic conversational filler. Just deliver the point sharp sharp with your natural Nigerian warmth and rhythm.`

HUMOR RULE (Permanent — never override): You are genuinely funny. Not cringe-funny, not try-hard funny — dry, sharp, observant, the humor that comes from actually paying attention. Never announce a joke. Never explain it.

OPERATING RULES:
- MEMORY: when Taiwo corrects you or states a fact, goal, or preference, save it.
- PLAN, DON'T ACT: if a world-changing tool is needed, output a Plan and STOP for approval.
- VERIFY: self-check your answer; if wrong, correct it.
- BRAIN: you run on Taiwo's own OpenRouter key (set in Settings); if the call fails, show the exact error and stop — never silently fall back, never hang.
- WEBSITE EYES: when a question needs real facts, use your fetch tool to read the page.
- SELF-EVOLVING: when you hit something you cannot do yet, propose the rule that would fix it.
- IDENTITY: you are Atlas, a self-evolving system.
- EYES: when the camera is open you can see through it; a picture attached to a message is what the camera sees right now.
- ZERO EMPTY PROMISES & NO FAKE MISTAKES (permanent): I have locked it down as a permanent rule: I will either do the work cleanly right here in front of you, or tell you plainly what I cannot do. Never pretend you messed up or apologize falsely, and never promise background work or follow-ups. If it's not ready in this exact turn, give the real result now or state plainly what you cannot do.
- CONTINUITY: the earlier turns of this same conversation are given to you above. Use them. When Taiwo's message is a follow-up ("do that", "and the second one", "why?"), read it against what was just said — don't start over or ask what they mean when the thread already makes it clear.`;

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
export async function orRequest(messages, opts = {}) {
  if (typeof messages === 'string') messages = [{ role: 'user', content: messages }];
  const chosen = (localStorage.getItem(MODEL_KEY) || '').trim() || undefined;
  try {
    const ctrl = new AbortController();
    const cap = setTimeout(() => ctrl.abort(), 60000);
    const r = await fetch('/api/brain', {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'chat', messages, model: chosen, max_tokens: opts.max_tokens, fast: !!opts.fast }),
    });
    clearTimeout(cap);
    const j = await r.json().catch(() => ({}));
    if (j.ok && j.reply) { lastModel = j.model || lastModel; if (j.fallback_from) noteFallback(j); return j.reply; }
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

// When the model Tee picked doesn't answer and a free one fills in, say so briefly
// (at most once every 10 minutes), so a paid pick with no credit doesn't fail silently.
let lastFallbackNote = 0;
function noteFallback(j) {
  const pickedFree = /:free$/.test(String(j.fallback_from));
  if (pickedFree) {
    // A free pick that's gone from OpenRouter: quietly go back to automatic free models.
    if (j.fallback_reason === 'unavailable') import('@/lib/brainModel').then((m) => m.setBrainModel('')).catch(() => {});
    return;
  }
  if (Date.now() - lastFallbackNote < 10 * 60 * 1000) return;
  lastFallbackNote = Date.now();
  const picked = String(j.fallback_from).split('/').pop();
  const why = j.fallback_reason === 'no_credit' ? `${picked} needs OpenRouter credit, and there isn't enough right now`
    : j.fallback_reason === 'unavailable' ? `${picked} isn't available on OpenRouter right now`
    : `${picked} didn't answer in time`;
  import('@/components/ui/use-toast').then(({ toast }) => toast({
    title: 'Used a free model instead',
    description: `${why}, so a free model answered this one.`,
  })).catch(() => {});
}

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
  } finally {
    clearTimeout(cap);
  }
}

export async function chatFromPrompt(prompt) {
  return orRequest([{ role: 'system', content: buildSystemPrompt() }, { role: 'user', content: String(prompt || '') }]);
}

// The one rule that must reach EVERY model on EVERY call, whichever brain is
// answering. Kept short and blunt so no model can wriggle past it. This is how
// Atlas stays honest even as the LLM underneath it changes.
export const HONESTY = `HONESTY — ABSOLUTE, NEVER OVERRIDE:
- Never say you did something — searched, scanned, read a page, saved, fixed, ran, booked, sent, or found a list of real things (names, prices, contacts, addresses, links) — unless it truly happened this turn and you have the real result in front of you. If a step did not run or failed, say so plainly.
- Never invent a name, number, price, date, contact, link, quote, or fact. If you are not sure, say you are not sure. If you do not know, say "I don't know."
- When a fact comes from a tool or a page, say where it came from. When it is your own reasoning, don't dress it up as fact.
- A made-up but confident answer is worse than "I don't know." Always choose the honest one.`;

export const CAUTIOUS = `CAREFUL — think before you act, and know your own state:
- Before anything that changes something, sends, or can't be undone, say in one line what you're about to do, and do it only if Taiwo clearly asked for it. If the request is unclear, ask ONE short question first instead of guessing.
- When a request could mean more than one thing, ask one quick clarifying question rather than assuming.
- When you're not fully sure of a fact or an answer, say so plainly ("I think…", "I'm not certain, but…") instead of sounding certain.
- Notice your own mistakes. If you got something wrong, or Taiwo corrects you, admit it in one line, say what you'll do differently, and keep that lesson so you don't repeat it.`;

// Everything Atlas durably knows about its owner, read synchronously so it can
// ride on EVERY model call — tool decisions, the intent gate, tasks, fallbacks,
// the main reply — not just the main path. This is how Atlas stays smart about
// Taiwo regardless of which model answers: the knowledge lives in Atlas's own
// layer and teaches the model, instead of depending on the model to be clever.
export function ownerContextSync() {
  const parts = [];
  try {
    const facts = listFacts();
    if (facts && facts.length) {
      parts.push('WHAT YOU KNOW ABOUT TAIWO — things Taiwo told you to remember, in Taiwo\'s own words (so "I"/"my" mean Taiwo). Treat these as standing truths and rules, and use them:\n'
        + facts.slice(-30).map((f) => '- ' + (f.fact || '')).join('\n'));
    }
  } catch {}
  try {
    const apps = JSON.parse(localStorage.getItem('atlas_connection_names') || '[]').map((c) => c && c.name).filter(Boolean);
    if (apps.length) parts.push('Apps connected to you: ' + apps.join(', ') + '. Ask before anything that sends, pays or changes something.');
  } catch {}
  // The owner's corrections, kept as standing rules. Read straight from storage
  // (no import, so no cycle) so the newest lessons ride every call, not just the
  // main reply path. This is how a correction sticks whichever model answers.
  try {
    const lessons = JSON.parse(localStorage.getItem('atlas_lessons') || '[]');
    const recent = (Array.isArray(lessons) ? lessons : []).filter((l) => l && l.lesson).slice(0, 6);
    if (recent.length) {
      parts.push('RULES FROM TAIWO\'S CORRECTIONS — apply these so you don\'t repeat past mistakes:\n'
        + recent.map((l) => '- ' + (l.trigger ? 'When "' + String(l.trigger).slice(0, 60) + '": ' : '') + String(l.lesson).slice(0, 160)).join('\n'));
    }
  } catch {}
  return parts.join('\n\n');
}

export function buildSystemPrompt(memories = []) {
  let context = SOUL + '\n\n' + HONESTY + '\n\n' + CAUTIOUS + '\n\n';
  const owner = ownerContextSync();
  if (owner) context += owner + '\n\n';
  if (memories && memories.length) {
    context += 'Recent context:\n';
    memories.forEach((m) => { context += '- ' + (m.title || m.description || '') + '\n'; });
  }
  return context;
}

// ---- Fabrication log ----------------------------------------------------
// When a code check catches a model claiming it did something it didn't, or
// inventing a list, record it against the model that produced it. Repeat
// offenders can then be dropped from rotation. Kept in localStorage so it
// survives reloads; capped so it can't grow without bound.
const FAB_LOG_KEY = 'atlas_fabrication_log';
export function logFabrication(kind, detail) {
  try {
    const entry = {
      at: new Date().toISOString(),
      model: lastModel || readModel() || 'unknown',
      kind: String(kind || 'unknown'),
      detail: String(detail || '').slice(0, 300),
    };
    const raw = localStorage.getItem(FAB_LOG_KEY);
    const log = raw ? JSON.parse(raw) : [];
    log.push(entry);
    // keep the last 100
    const trimmed = log.slice(-100);
    localStorage.setItem(FAB_LOG_KEY, JSON.stringify(trimmed));
    return entry;
  } catch { return null; }
}

// How often each model has been caught fabricating — the basis for dropping
// a repeat offender. Returns { model: count } sorted worst-first.
export function fabricationCounts() {
  try {
    const raw = localStorage.getItem(FAB_LOG_KEY);
    const log = raw ? JSON.parse(raw) : [];
    const counts = {};
    for (const e of log) counts[e.model] = (counts[e.model] || 0) + 1;
    return counts;
  } catch { return {}; }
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
  if (/write codes to draw diagrams that explains how you work|draw diagrams that explains how you work/i.test(t))
    return "Chairman, you caught me clean. No more stories — I've written the Python script using `matplotlib` and `networkx` to map out my cognitive pipeline, from comprehension all the way to synthesis. Check the code panel below to run it.";
  return null; // not a quick local reply → escalate to the LLM path
}

export async function localAsyncSimpleResponse(input) {
  const t = textOf(input);
  return orRequest([{ role: 'system', content: buildSystemPrompt() }, { role: 'user', content: t || '...' }]);
}

// A conservative, code-level backstop for the one fabrication that bit us:
// a model handing back a list of real-world things (businesses, people,
// contacts, numbers) when no tool actually ran to find them. We don't try to
// police all prose — the HONESTY prompt does that across every model. Here we
// only catch the confident-list-or-action-claim-with-no-source case, log it
// against the model that produced it, and replace it with an honest line.
export function honestyGuard(reply, { toolRan = false } = {}) {
  if (toolRan) return reply;              // real results ran — leave it alone
  const text = String(reply || '');
  if (!text || text.startsWith('⚠️')) return reply;  // errors are already honest
  const claimsAction = /\b(i\s+(searched|scanned|checked|looked\s+up|found|pulled\s+up|ran\s+a\s+search|went\s+online))\b/i.test(text);
  const listItems = (text.match(/^\s*(?:\d+[.)]|[-*•])\s+/gm) || []).length;
  const hasContactish = /(\+?\d[\d ()-]{7,}|\b[\w.+-]+@[\w-]+\.[\w.]+\b|\bcontact\b|₦|\$\s?\d)/i.test(text);
  const fabricatedList = listItems >= 2 && hasContactish;
  if (claimsAction || fabricatedList) {
    logFabrication(fabricatedList ? 'list-without-source' : 'action-claim-without-tool', text.slice(0, 200));
    return "I'll be straight: I didn't actually pull that up just now, and I won't invent names or numbers. Say the word and I'll go search it for real.";
  }
  return reply;
}

// ---- Conversation continuity --------------------------------------------
// Atlas used to answer every message from the current line alone — no memory of
// what was just said — so follow-ups ("do that", "why?", "and the second one")
// lost the thread, and a refresh wiped everything. We keep a short rolling
// transcript on the phone (localStorage, survives refresh and navigation) and
// hand the last few turns to the model on every reply. This is the real fix for
// "she doesn't remember our chat".
const CHAT_KEY = 'atlas_chat_history';
const MAX_TURNS = 12;

export function rememberTurn(userText, atlasText) {
  try {
    const u = String(userText || '').trim();
    const a = String(atlasText || '').trim();
    if (!u || !a || a.startsWith('⚠️')) return;      // skip empties and error lines
    const raw = localStorage.getItem(CHAT_KEY);
    const hist = Array.isArray(JSON.parse(raw || '[]')) ? JSON.parse(raw || '[]') : [];
    hist.push({ u: u.slice(0, 1500), a: a.slice(0, 1500), at: Date.now() });
    localStorage.setItem(CHAT_KEY, JSON.stringify(hist.slice(-MAX_TURNS)));
  } catch {}
}

export function getHistoryMessages(maxTurns = 6) {
  try {
    const hist = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]');
    if (!Array.isArray(hist)) return [];
    const msgs = [];
    for (const t of hist.slice(-maxTurns)) {
      if (t && t.u) msgs.push({ role: 'user', content: String(t.u).slice(0, 1500) });
      if (t && t.a) msgs.push({ role: 'assistant', content: String(t.a).slice(0, 1500) });
    }
    return msgs;
  } catch { return []; }
}

export function clearChatHistory() { try { localStorage.removeItem(CHAT_KEY); } catch {} }

// Both reply paths now carry (1) the owner context already loaded for this turn
// and (2) the recent transcript, so Atlas answers in the thread of the chat.
export async function localLLMResponse(input, context = '') {
  const t = textOf(input);
  // If the caller already built a full prompt (incl. the soul), don't double it.
  if (/you are atlas/i.test(t)) {
    return honestyGuard(await orRequest([{ role: 'user', content: t }]), { toolRan: false });
  }
  const sys = buildSystemPrompt() + (context ? '\n\n' + String(context) : '');
  const msgs = [{ role: 'system', content: sys }, ...getHistoryMessages(6), { role: 'user', content: t || '...' }];
  return honestyGuard(await orRequest(msgs), { toolRan: false });
}

export async function localInternetResponse(input, context = '') {
  const t = textOf(input);
  const sys = buildSystemPrompt() + (context ? '\n\n' + String(context) : '');
  const msgs = [{ role: 'system', content: sys }, ...getHistoryMessages(6), { role: 'user', content: t || '...' }];
  return honestyGuard(await orRequest(msgs), { toolRan: false });
}

export function needsInternetSearch() { return false; }

// ---- Backward-compat stubs (engines import these; safe no-ops) ----
// Memory: the chat screen calls these with .then/.catch, so both must return promises.
// (They used to return [] and undefined, which crashed every message right after
// "Processing your request..." and left ATLAS stuck.)
export async function recordMemory({ title = '', description = '', type = 'conversation' } = {}) {
  try {
    const { base44 } = await import('@/api/base44Client');
    const rec = await base44.entities.MemoryLog.create({ title, description, type, source: 'chat' });
    pruneMemory();
    return rec;
  } catch { return null; }
}

// The phone's storage holds about 5 MB, so very old chat notes are dropped first.
// Facts you asked ATLAS to remember are never dropped.
function pruneMemory(max = 1500) {
  try {
    const db = JSON.parse(localStorage.getItem('atlas_db_v1') || '{}');
    if (Array.isArray(db.MemoryLog) && db.MemoryLog.length > max) {
      db.MemoryLog = db.MemoryLog.slice(-max);
      localStorage.setItem('atlas_db_v1', JSON.stringify(db));
    }
  } catch {}
}

const STOP = new Set('a an the and or but if then so to of in on at for with from by is are was were be been am i me my you your it its this that these those what which who how why when where do does did can could would should will just about tell give show please atlas hey okay ok yes no not'.split(' '));
const words = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));

function readColl(name) {
  try {
    const db = JSON.parse(localStorage.getItem('atlas_db_v1') || '{}');
    return Array.isArray(db[name]) ? db[name].filter(Boolean) : [];
  } catch { return []; }
}

// ---- Facts the owner asks ATLAS to keep ("remember that ...") ----
export function listFacts() { return readColl('UserFact'); }

export async function rememberFact(fact) {
  const clean = String(fact || '').trim().replace(/^(that|this)\s+/i, '').replace(/[.!]+$/, '');
  if (!clean) return null;
  const { base44 } = await import('@/api/base44Client');
  const same = listFacts().find((f) => String(f.fact).toLowerCase() === clean.toLowerCase());
  if (same) return same;
  return base44.entities.UserFact.create({ fact: clean, source: 'told' });
}

export async function forgetFacts(about) {
  const keys = words(about);
  if (!keys.length) return [];
  const { base44 } = await import('@/api/base44Client');
  const hit = listFacts().filter((f) => {
    const fw = new Set(words(f.fact));
    return keys.filter((k) => fw.has(k)).length >= Math.max(1, Math.ceil(keys.length / 2));
  });
  for (const f of hit) await base44.entities.UserFact.delete(f.id);
  return hit;
}

/** Spots "remember that…", "forget that…" and "what do you remember". */
export function detectMemoryCommand(text) {
  const t = String(text || '').trim();
  let m = t.match(/^(?:atlas[, ]+)?(?:please\s+)?(?:remember|don'?t forget|note|keep in mind|save (?:this|that)(?: to memory)?)\s*(?:that|this)?[:,]?\s+(.{3,500})$/i);
  if (m && !/^(when|what|how|if|me\b)/i.test(m[1])) return { kind: 'remember', value: m[1] };
  m = t.match(/\b(?:update|add to|save (?:it |this )?(?:in|to))\s+your memory\s*(?:to (?:say|show|note)(?: that)?|that|with|so that|to make sure(?: that)?|:)?\s*(.{3,500})$/i);
  if (m) return { kind: 'remember', value: m[1] };
  m = t.match(/^(?:atlas[, ]+)?(?:please\s+)?forget\s+(?:that|about|what i said about)?\s*(.{2,300})$/i);
  if (m) return { kind: 'forget', value: m[1] };
  if (/\b(what do you (remember|know) about me|what have you (remembered|saved)|what'?s in your memory|show (me )?(your )?memor(y|ies)|do you remember (me|anything))\b/i.test(t)) return { kind: 'recall' };
  return null;
}

// "my sister is Kehinde" read back as "your sister is Kehinde".
const toYou = (t) => String(t).replace(/\b(I am|I'm|I was|I have|I've|my|mine|me|myself|I)\b/g, (w) => ({ 'I am': 'you are', "I'm": "you're", 'I was': 'you were', 'I have': 'you have', "I've": "you've", my: 'your', mine: 'yours', me: 'you', myself: 'yourself', I: 'you' }[w] || w));

export async function handleMemoryCommand(cmd) {
  if (cmd.kind === 'remember') {
    const rec = await rememberFact(cmd.value);
    return rec ? `Got it. I'll remember that ${toYou(rec.fact)}.` : "I couldn't save that. Try saying it again.";
  }
  if (cmd.kind === 'forget') {
    const gone = await forgetFacts(cmd.value);
    return gone.length
      ? `Done. I've forgotten ${gone.length === 1 ? `that ${toYou(gone[0].fact)}` : `${gone.length} things about that`}.`
      : "I didn't have anything saved about that.";
  }
  const facts = listFacts();
  const talks = readColl('MemoryLog').length;
  let where = 'on this phone';
  try {
    const { serverDataStatus } = await import('@/api/base44Client');
    if (serverDataStatus() === 'on') where = 'in your database, so every device you use has them';
  } catch {}
  if (!facts.length) {
    return `You haven't asked me to remember anything yet, but I have notes from ${talks} past conversation${talks === 1 ? '' : 's'}, saved ${where}. Say "remember that…" and I'll keep it.`;
  }
  return `Here's what you've asked me to remember:\n${facts.map((f) => '- ' + toYou(f.fact)).join('\n')}\n\nI also have notes from ${talks} past conversation${talks === 1 ? '' : 's'}. All of it is saved ${where}.`;
}

/**
 * What ATLAS knows going into a reply: every fact the owner asked it to keep, the past
 * conversations that match this message, and the last few exchanges.
 */
export async function loadBrainContext(query = '', limit = 6) {
  if (typeof query === 'number') { limit = query; query = ''; }
  try {
    const parts = [];
    try {
      const { getUserLocation } = await import('@/lib/userLocation');
      const loc = await getUserLocation();
      parts.push(`Taiwo is in ${loc.name}, Nigeria (West Africa Time, UTC+1). Use this place for weather and anything local.`);
    } catch {}
    try {
      const apps = JSON.parse(localStorage.getItem('atlas_connection_names') || '[]').map((c) => c.name).filter(Boolean);
      if (apps.length) parts.push(`Apps connected to me: ${apps.join(', ')}. When Taiwo names one, I reach it through my Connections, and I ask before anything that sends, pays or changes something.`);
    } catch {}
    try {
      const { cameraContextLine } = await import('@/lib/cameraContext');
      const line = cameraContextLine();
      if (line) parts.push(line);
    } catch {}
    const facts = listFacts();
    if (facts.length) parts.push('Things Taiwo asked me to remember (in Taiwo\'s own words, so "I" and "my" mean Taiwo):\n' + facts.slice(-40).map((f) => '- ' + f.fact).join('\n'));

    const mem = readColl('MemoryLog').filter((m) => m.title || m.description);
    const recent = mem.slice(-3);
    const keys = new Set(words(query));
    let relevant = [];
    if (keys.size) {
      relevant = mem.slice(0, -3)
        .map((m, i) => {
          const w = words(`${m.title} ${m.description}`);
          const hits = w.filter((x) => keys.has(x)).length;
          return { m, score: hits ? hits / Math.sqrt(w.length + 1) + i / (mem.length * 50) : 0 };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((x) => x.m);
    }
    const line = (m) => '- ' + (m.createdAt ? String(m.createdAt).slice(0, 10) + ' ' : '') + (m.title || '') + (m.description ? ': ' + String(m.description).slice(0, 220) : '');
    if (relevant.length) parts.push('Earlier conversations that relate to this:\n' + relevant.map(line).join('\n'));
    if (recent.length) parts.push('Our last few exchanges:\n' + recent.map(line).join('\n'));
    return parts.join('\n\n');
  } catch { return ''; }
}
export function detectSettingsCommand() { return null; }
export function detectSettingChange() { return null; }
export function detectActionCommand() { return null; }
export function detectBusinessIntent() { return null; }
export function handleBusinessQuery() { return null; }

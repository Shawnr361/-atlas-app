// src/api/base44Client.js
// ATLAS owned backend connection. Replaces the dead Base44 cloud with a real,
// private, persistent store in Taiwo's browser + owned-fuel LLM that NEVER hangs.
// Every engine/page imports { base44 } from here, so this one file rewires all.

const DB_KEY = 'atlas_db_v1';
const KEY_KEY = 'atlas_openrouter_key';

const uid = () =>
  (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
const nowIso = () => new Date().toISOString();

function loadDB() { try { return JSON.parse(localStorage.getItem(DB_KEY) || '{}'); } catch { return {}; } }
function saveDB(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {} }
function getColl(name) { const db = loadDB(); if (!Array.isArray(db[name])) { db[name] = []; saveDB(db); } return db[name]; }

const OPTION_KEYS = new Set(['orderBy', 'order', 'limit', 'offset', 'select', 'fields', 'sort']);

function matchOp(val, op) {
  if (op && typeof op === 'object') {
    for (const k in op) {
      const v = op[k];
      switch (k) {
        case '$eq': if (!(val === v)) return false; break;
        case '$ne': if (!(val !== v)) return false; break;
        case '$in': if (!Array.isArray(v) || !v.includes(val)) return false; break;
        case '$nin': if (Array.isArray(v) && v.includes(val)) return false; break;
        case '$gt': if (!(val > v)) return false; break;
        case '$gte': if (!(val >= v)) return false; break;
        case '$lt': if (!(val < v)) return false; break;
        case '$lte': if (!(val <= v)) return false; break;
        case '$like': case '$contains':
          if (String(val ?? '').toLowerCase().indexOf(String(v).toLowerCase()) < 0) return false; break;
        case '$exists': if ((val !== undefined && val !== null) !== !!v) return false; break;
        default: if (!(val === v)) return false;
      }
    }
    return true;
  }
  return val === op;
}
function matches(record, filter) {
  if (!filter || typeof filter !== 'object') return true;
  for (const key in filter) { if (OPTION_KEYS.has(key)) continue; if (!matchOp(record[key], filter[key])) return false; }
  return true;
}
function applyOptions(arr, filter) {
  let out = arr;
  if (filter && typeof filter === 'object') {
    const ob = filter.orderBy || filter.order || filter.sort;
    if (ob) {
      const parts = Array.isArray(ob) ? ob : String(ob).split(' ');
      const field = parts[0]; const dir = parts[1];
      out = out.slice().sort((a, b) => { const cmp = a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0; return (dir && String(dir).toLowerCase().startsWith('desc')) ? -cmp : cmp; });
    }
    if (Number.isFinite(filter.offset)) out = out.slice(filter.offset);
    if (Number.isFinite(filter.limit)) out = out.slice(0, filter.limit);
  }
  return out;
}

const entityApi = (name) => ({
  list: async (f) => applyOptions(getColl(name).filter((r) => matches(r, f)), f),
  filter: async (f) => applyOptions(getColl(name).filter((r) => matches(r, f)), f),
  find: async (f) => getColl(name).find((r) => matches(r, f)) || null,
  get: async (id) => getColl(name).find((r) => r && r.id === id) || null,
  count: async (f) => getColl(name).filter((r) => matches(r, f)).length,
  create: async (obj = {}) => { const rec = { ...obj, id: obj.id || uid(), createdAt: obj.createdAt || nowIso(), updatedAt: nowIso() }; const db = loadDB(); if (!Array.isArray(db[name])) db[name] = []; db[name].push(rec); saveDB(db); return rec; },
  update: async (idOrObj, fields) => { const db = loadDB(); if (!Array.isArray(db[name])) db[name] = []; const id = typeof idOrObj === 'string' ? idOrObj : (idOrObj && idOrObj.id); const patch = typeof idOrObj === 'string' ? (fields || {}) : (idOrObj || {}); const i = db[name].findIndex((r) => r && r.id === id); if (i < 0) return null; db[name][i] = { ...db[name][i], ...patch, id, updatedAt: nowIso() }; saveDB(db); return db[name][i]; },
  delete: async (id) => { const db = loadDB(); if (!Array.isArray(db[name])) return true; db[name] = db[name].filter((r) => r && r.id !== id); saveDB(db); return true; },
  query: () => entityApi(name),
});
const entities = new Proxy({}, { get: (_t, prop) => entityApi(String(prop)) });

// ---- Owned-fuel LLM: HARD 12s ceiling, fast per-model timeout, always returns a string ----
const FREE_MODELS = [
  'deepseek/deepseek-chat-v3-0324:free',
  'google/gemini-2.0-flash-exp:free',
  'meta-llama/llama-4-maverick:free',
];
const NO_KEY_MSG = 'ATLAS has no key yet. Open Settings, paste your OpenRouter key, tap Save, then ask again.';
const OFFLINE_MSG = 'ATLAS brain is offline right now (the free models didn\'t answer in time). Check your OpenRouter key in Settings and your connection, then retry — I won\'t keep you spinning.';

async function tryModels(prompt) {
  const key = (localStorage.getItem(KEY_KEY) || '').trim();
  if (!key) return NO_KEY_MSG;
  const messages = [{ role: 'user', content: String(prompt || '') }];
  for (const model of FREE_MODELS) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000); // 6s per model, no lingering
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'HTTP-Referer': (typeof location !== 'undefined' ? location.origin : 'ATLAS'), 'X-Title': 'ATLAS' },
        body: JSON.stringify({ model, messages, max_tokens: 1024, temperature: 0.7 }),
      });
      clearTimeout(t);
      if (!res.ok) continue;
      const data = await res.json();
      const txt = data?.choices?.[0]?.message?.content;
      if (txt) return txt;
    } catch { /* try next */ }
  }
  return OFFLINE_MSG;
}
// Global hard cap: no matter what, the brain returns within 12s. This is the hang-killer.
async function ownedLLM(prompt) {
  return Promise.race([
    tryModels(prompt),
    new Promise((resolve) => setTimeout(() => resolve(OFFLINE_MSG), 12000)),
  ]);
}

const isLLMName = (n) => /llm|chat|invoke|reason|complete|generat|respond|answer/i.test(String(n));
const extractPrompt = (a0) => {
  if (a0 == null) return '';
  if (typeof a0 === 'string') return a0;
  return a0.prompt || a0.input || a0.message || a0.text || a0.query || a0.content || JSON.stringify(a0);
};

// Any integrations.<group>.<fn> that looks like "talk to the brain" routes to ownedLLM.
const integrations = new Proxy({}, {
  get: (_t, group) => new Proxy({}, {
    get: (_t2, fn) => async (...args) => {
      if (isLLMName(fn) || (String(group) === 'Core' && String(fn) === 'InvokeLLM')) {
        return ownedLLM(extractPrompt(args[0]));
      }
      return null;
    },
  }),
});

const owner = () => ({ id: 'local-owner', email: (localStorage.getItem('atlas_owner_email') || 'taiwo@atlas.local'), name: 'Taiwo', role: 'owner' });
const auth = { me: async () => owner(), currentUser: owner(), user: owner(), login: async () => owner(), logout: async () => true, signUp: async () => owner(), onAuthChange: (cb) => { try { cb && cb(owner()); } catch {} return () => {}; } };

function toDataUrl(file) { return new Promise((resolve) => { if (!file || typeof FileReader === 'undefined') return resolve(''); const fr = new FileReader(); fr.onload = () => resolve(fr.result || ''); fr.onerror = () => resolve(''); try { fr.readAsDataURL(file); } catch { resolve(''); } }); }
const files = { upload: async (file) => ({ url: await toDataUrl(file), name: (file && file.name) || 'file', size: (file && file.size) || 0 }), resolveUrl: async (u) => u, delete: async () => true };

const noopProxy = new Proxy(function () {}, { get: (_t, prop) => { if (prop === 'then' || prop === 'catch') return undefined; return noopProxy; }, apply: () => Promise.resolve(null) });

export const base44 = new Proxy({ entities, integrations, auth, files }, { get: (target, prop) => (prop in target ? target[prop] : noopProxy) });
// Safety: if any file imports createClient from the old SDK path, it gets our owned object.
export const createClient = () => base44;
export default base44;

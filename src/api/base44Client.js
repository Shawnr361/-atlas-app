// src/api/base44Client.js — owned backend connection.
// Data layer (entities) = private persistent store in the browser (this fixed Vitals).
// LLM layer = the proven Bolt call, imported from atlasBrain, so the home box and
// the voice box use the exact same working transport. No engine file is touched.
import { chatFromPrompt } from '@/lib/atlasBrain';

const DB_KEY = 'atlas_db_v1';
const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
const nowIso = () => new Date().toISOString();
function loadDB() { try { return JSON.parse(localStorage.getItem(DB_KEY) || '{}'); } catch { return {}; } }
function saveDB(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {} }
function getColl(n) { const db = loadDB(); if (!Array.isArray(db[n])) { db[n] = []; saveDB(db); } return db[n]; }
const OPTION_KEYS = new Set(['orderBy', 'order', 'limit', 'offset', 'select', 'fields', 'sort']);
function matchOp(val, op) {
  if (op && typeof op === 'object') {
    for (const k in op) { const v = op[k];
      switch (k) {
        case '$eq': if (!(val === v)) return false; break;
        case '$ne': if (!(val !== v)) return false; break;
        case '$in': if (!Array.isArray(v) || !v.includes(val)) return false; break;
        case '$nin': if (Array.isArray(v) && v.includes(val)) return false; break;
        case '$gt': if (!(val > v)) return false; break;
        case '$gte': if (!(val >= v)) return false; break;
        case '$lt': if (!(val < v)) return false; break;
        case '$lte': if (!(val <= v)) return false; break;
        case '$like': case '$contains': if (String(val ?? '').toLowerCase().indexOf(String(v).toLowerCase()) < 0) return false; break;
        case '$exists': if ((val !== undefined && val !== null) !== !!v) return false; break;
        default: if (!(val === v)) return false;
      }
    } return true;
  } return val === op;
}
function matches(r, f) { if (!f || typeof f !== 'object') return true; for (const k in f) { if (OPTION_KEYS.has(k)) continue; if (!matchOp(r[k], f[k])) return false; } return true; }
function applyOptions(arr, f) {
  let out = arr;
  if (f && typeof f === 'object') {
    const ob = f.orderBy || f.order || f.sort;
    if (ob) { const p = Array.isArray(ob) ? ob : String(ob).split(' '); const field = p[0]; const dir = p[1];
      out = out.slice().sort((a, b) => { const c = a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0; return (dir && String(dir).toLowerCase().startsWith('desc')) ? -c : c; }); }
    if (Number.isFinite(f.offset)) out = out.slice(f.offset);
    if (Number.isFinite(f.limit)) out = out.slice(0, f.limit);
  } return out;
}
const entityApi = (n) => ({
  list: async (f) => applyOptions(getColl(n).filter((r) => matches(r, f)), f),
  filter: async (f) => applyOptions(getColl(n).filter((r) => matches(r, f)), f),
  find: async (f) => getColl(n).find((r) => matches(r, f)) || null,
  get: async (id) => getColl(n).find((r) => r && r.id === id) || null,
  count: async (f) => getColl(n).filter((r) => matches(r, f)).length,
  create: async (o = {}) => { const rec = { ...o, id: o.id || uid(), createdAt: o.createdAt || nowIso(), updatedAt: nowIso() }; const db = loadDB(); if (!Array.isArray(db[n])) db[n] = []; db[n].push(rec); saveDB(db); return rec; },
  update: async (idOrObj, fields) => { const db = loadDB(); if (!Array.isArray(db[n])) db[n] = []; const id = typeof idOrObj === 'string' ? idOrObj : (idOrObj && idOrObj.id); const patch = typeof idOrObj === 'string' ? (fields || {}) : (idOrObj || {}); const i = db[n].findIndex((r) => r && r.id === id); if (i < 0) return null; db[n][i] = { ...db[n][i], ...patch, id, updatedAt: nowIso() }; saveDB(db); return db[n][i]; },
  delete: async (id) => { const db = loadDB(); if (!Array.isArray(db[n])) return true; db[n] = db[n].filter((r) => r && r.id !== id); saveDB(db); return true; },
  query: () => entityApi(n),
});
const entities = new Proxy({}, { get: (_t, p) => entityApi(String(p)) });

const extractPrompt = (a0) => { if (a0 == null) return ''; if (typeof a0 === 'string') return a0; return a0.prompt || a0.input || a0.message || a0.text || a0.query || a0.content || JSON.stringify(a0); };
// Any integrations.<group>.<fn> that is the LLM call (the Base44 name is Core.InvokeLLM)
// routes to the proven Bolt call. This is what the home "Ask ATLAS" box hits.
const integrations = new Proxy({}, {
  get: (_t, group) => new Proxy({}, {
    get: (_t2, fn) => async (...args) => {
      const name = String(fn);
      if (name === 'InvokeLLM' || /llm|chat|invoke|reason|complete|generat|respond|answer/i.test(name)) {
        return chatFromPrompt(extractPrompt(args[0]));
      }
      return null;
    },
  }),
});

const owner = () => ({ id: 'local-owner', email: (localStorage.getItem('atlas_owner_email') || 'taiwo@atlas.local'), name: 'Taiwo', role: 'owner' });
const auth = { me: async () => owner(), currentUser: owner(), user: owner(), login: async () => owner(), logout: async () => true, signUp: async () => owner(), onAuthChange: (cb) => { try { cb && cb(owner()); } catch {} return () => {}; } };
function toDataUrl(file) { return new Promise((res) => { if (!file || typeof FileReader === 'undefined') return res(''); const fr = new FileReader(); fr.onload = () => res(fr.result || ''); fr.onerror = () => res(''); try { fr.readAsDataURL(file); } catch { res(''); } }); }
const files = { upload: async (f) => ({ url: await toDataUrl(f), name: (f && f.name) || 'file', size: (f && f.size) || 0 }), resolveUrl: async (u) => u, delete: async () => true };
const noopProxy = new Proxy(function () {}, { get: (_t, p) => { if (p === 'then' || p === 'catch') return undefined; return noopProxy; }, apply: () => Promise.resolve(null) });

export const base44 = new Proxy({ entities, integrations, auth, files }, { get: (t, p) => (p in t ? t[p] : noopProxy) });
export const createClient = () => base44;
export default base44;

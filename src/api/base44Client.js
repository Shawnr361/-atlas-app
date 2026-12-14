// src/api/base44Client.js — owned backend connection.
// Data layer (entities) = private persistent store in the browser (this fixed Vitals).
// LLM layer = the proven Bolt call, imported from atlasBrain, so the home box and
// the voice box use the exact same working transport. No engine file is touched.
import { orRequest, buildSystemPrompt } from '@/lib/atlasBrain';

const DB_KEY = 'atlas_db_v1';
const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
const nowIso = () => new Date().toISOString();
function loadDB() { try { return JSON.parse(localStorage.getItem(DB_KEY) || '{}'); } catch (err) { console.warn('Failed to load DB from localStorage:', err); return {}; } }
function saveDB(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (err) { console.warn('Failed to save DB to localStorage:', err); } }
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
// ── Server mirror: every change is also saved to ATLAS's own database (/api/data)
// when one is connected, so data survives a cleared browser and follows you to other devices.
let serverDb = 'unknown'; // unknown | on | off
function mirror(body) {
  if (serverDb === 'off') return;
  fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => r.json()).then((j) => { if (j && j.code === 'no_db') serverDb = 'off'; else if (j && j.ok) serverDb = 'on'; })
    .catch((err) => { console.warn('Server mirror failed:', err); });
}

// Pull everything from the server copy and merge it with this browser's copy.
// Records only this browser has are pushed up once. Returns 'on', 'off' or 'error'.
export async function syncFromServer(timeoutMs = 5000) {
  try {
    const ctrl = new AbortController();
    const cap = setTimeout(() => ctrl.abort(), timeoutMs);
    const r = await fetch('/api/data', { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'dump' }) });
    clearTimeout(cap);
    const j = await r.json();
    if (!j.ok) { serverDb = j.code === 'no_db' ? 'off' : serverDb; return j.code === 'no_db' ? 'off' : 'error'; }
    serverDb = 'on';
    const local = loadDB();
    const remote = j.db || {};
    const merged = {};
    const localOnly = {};
    for (const name of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const rem = Array.isArray(remote[name]) ? remote[name] : [];
      const loc = Array.isArray(local[name]) ? local[name] : [];
      const ids = new Set(rem.map((x) => x && x.id));
      const extra = loc.filter((x) => x && x.id && !ids.has(x.id));
      merged[name] = [...rem, ...extra];
      if (extra.length) localOnly[name] = extra;
    }
    saveDB(merged);
    if (Object.keys(localOnly).length) mirror({ action: 'import', db: localOnly });
    return 'on';
  } catch (err) { console.warn('syncFromServer failed:', err); return 'error'; }
}
export const serverDataStatus = () => serverDb;

const entityApi = (n) => ({
  list: async (f) => applyOptions(getColl(n).filter((r) => matches(r, f)), f),
  filter: async (f) => applyOptions(getColl(n).filter((r) => matches(r, f)), f),
  find: async (f) => getColl(n).find((r) => matches(r, f)) || null,
  get: async (id) => getColl(n).find((r) => r && r.id === id) || null,
  count: async (f) => getColl(n).filter((r) => matches(r, f)).length,
  create: async (o = {}) => { const rec = { ...o, id: o.id || uid(), createdAt: o.createdAt || nowIso(), updatedAt: nowIso() }; const db = loadDB(); if (!Array.isArray(db[n])) db[n] = []; db[n].push(rec); saveDB(db); mirror({ action: 'put', entity: n, record: rec }); notify(n); return rec; },
  update: async (idOrObj, fields) => { const db = loadDB(); if (!Array.isArray(db[n])) db[n] = []; const id = typeof idOrObj === 'string' ? idOrObj : (idOrObj && idOrObj.id); const patch = typeof idOrObj === 'string' ? (fields || {}) : (idOrObj || {}); const i = db[n].findIndex((r) => r && r.id === id); if (i < 0) return null; db[n][i] = { ...db[n][i], ...patch, id, updatedAt: nowIso() }; saveDB(db); mirror({ action: 'put', entity: n, record: db[n][i] }); notify(n); return db[n][i]; },
  delete: async (id) => { const db = loadDB(); if (!Array.isArray(db[n])) return true; db[n] = db[n].filter((r) => r && r.id !== id); saveDB(db); mirror({ action: 'delete', entity: n, id }); notify(n); return true; },
  query: () => entityApi(n),
  // Pages can listen for changes to this kind of record. Returns a function that stops listening.
  subscribe: (cb) => {
    if (typeof window === 'undefined' || typeof cb !== 'function') return () => {};
    const h = (e) => { if (!e.detail || e.detail === n || e.detail === '*') { try { cb(); } catch (err) { console.warn('Subscription callback error:', err); } } };
    window.addEventListener('atlas:data', h);
    return () => window.removeEventListener('atlas:data', h);
  },
});
const notify = (n) => { try { window.dispatchEvent(new CustomEvent('atlas:data', { detail: n })); } catch (err) { console.warn('Failed to notify data listeners:', err); } };
const entities = new Proxy({}, { get: (_t, p) => entityApi(String(p)) });

const extractPrompt = (a0) => { if (a0 == null) return ''; if (typeof a0 === 'string') return a0; return a0.prompt || a0.input || a0.message || a0.text || a0.query || a0.content || JSON.stringify(a0); };
// Any integrations.<group>.<fn> that is the LLM call (the Base44 name is Core.InvokeLLM)
// routes to the proven Bolt call. This is what the home "Ask ATLAS" box hits.
// --- Images: a free text-to-image service, called straight from the phone (no key needed).
// It allows about one image every 45 seconds per connection, so we wait for the picture
// to load and report plainly when it doesn't come back.
const IMAGE_BASE = 'https://image.pollinations.ai/prompt/';
function generateImage({ prompt = '', width = 768, height = 768 } = {}) {
  const clean = String(prompt).replace(/\s+/g, ' ').trim().slice(0, 450) || 'abstract art';
  const seed = Math.floor(Math.random() * 1e9);
  const url = `${IMAGE_BASE}${encodeURIComponent(clean)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') return resolve({ url });
    const img = new Image();
    const timer = setTimeout(() => { img.src = ''; resolve({ url: null, error: 'The image took too long to come back.' }); }, 90000);
    img.onload = () => { clearTimeout(timer); resolve({ url }); };
    img.onerror = () => { clearTimeout(timer); resolve({ url: null, error: 'The free image service turned the request down. It allows about one image every 45 seconds, so try again in a minute.' }); };
    img.src = url;
  });
}

// --- The language-model call (Base44's Core.InvokeLLM), now on ATLAS's own backend ---
// It honours the options the old platform had: add_context_from_internet fetches live
// web and news results first, file_urls sends pictures to a model that can see, and
// response_json_schema asks for JSON and hands back an object.
function questionFromPrompt(prompt) {
  const quoted = prompt.match(/(?:Message|Question|Query|Topic|User(?: said)?)\s*:\s*"([^"]{2,400})"/i);
  if (quoted) return quoted[1];
  const lines = prompt.split('\n').map((l) => l.trim()).filter(Boolean);
  return (lines.length > 3 ? lines[lines.length - 1] : prompt).slice(0, 300);
}

async function webContext(question) {
  try {
    const r = await fetch('/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'web-context', query: question }),
    });
    const d = await r.json();
    if (d?.success && d.context) return `LIVE WEB RESULTS (fetched just now, ${d.now} Nigeria time, WAT). Use these for anything current and cite them like [1]:\n${d.context}`;
  } catch {}
  return '';
}

function parseJsonReply(reply, schema) {
  const text = String(reply || '');
  if (!text.startsWith('⚠️')) {
    const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    for (const candidate of [cleaned, (cleaned.match(/\{[\s\S]*\}/) || [])[0], (cleaned.match(/\[[\s\S]*\]/) || [])[0]]) {
      if (!candidate) continue;
      try { return JSON.parse(candidate); } catch {}
    }
  }
  // The model answered in plain words: still hand callers the shape they read from.
  const props = Object.keys(schema?.properties || {});
  const key = ['response', 'answer', 'text', 'summary', 'description', 'content', 'result'].find((k) => props.includes(k)) || props.find((k) => schema.properties[k]?.type === 'string');
  return key ? { [key]: text } : text;
}

async function invokeLLM(a0) {
  const opts = a0 && typeof a0 === 'object' ? a0 : {};
  let prompt = extractPrompt(a0);
  const images = (Array.isArray(opts.file_urls) ? opts.file_urls : [opts.file_urls]).filter((u) => typeof u === 'string' && u);
  if (opts.add_context_from_internet && !images.length) {
    const ctx = await webContext(questionFromPrompt(prompt));
    if (ctx) prompt = ctx + '\n\n' + prompt;
  }
  const schema = opts.response_json_schema;
  if (schema) {
    prompt += '\n\nReply with ONLY one JSON object, with no code fences and no other text, that matches this JSON schema:\n' + JSON.stringify(schema).slice(0, 3000);
  }
  const user = images.length
    ? [{ type: 'text', text: prompt }, ...images.slice(0, 4).map((url) => ({ type: 'image_url', image_url: { url } }))]
    : prompt;
  const reply = await orRequest([{ role: 'system', content: buildSystemPrompt() }, { role: 'user', content: user }]);
  return schema ? parseJsonReply(reply, schema) : reply;
}

// Files stay on the phone: they become data: addresses. Big photos are shrunk first so
// they fit in one request to the brain.
async function shrinkImage(file, max = 1280) {
  if (!file?.type?.startsWith('image/') || typeof createImageBitmap === 'undefined') return null;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1_500_000) return null;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } catch { return null; }
}

async function uploadFile(a0) {
  const file = a0?.file || a0;
  const url = (await shrinkImage(file)) || (await toDataUrl(file));
  if (!url) throw new Error('Could not read the file.');
  return { file_url: url, url, name: file?.name || 'file', size: file?.size || 0 };
}

function dataUrlText(url) {
  const m = String(url || '').match(/^data:([^;,]*)(;base64)?,(.*)$/s);
  if (!m) return null;
  try {
    if (!m[2]) return { type: m[1], text: decodeURIComponent(m[3]) };
    const bin = atob(m[3]);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return { type: m[1], text: new TextDecoder().decode(bytes) };
  } catch { return null; }
}

async function extractData(a0 = {}) {
  const url = a0.file_url;
  const schema = a0.json_schema || { type: 'object', properties: { summary: { type: 'string' } } };
  if (/^data:image\//.test(url || '')) {
    const output = await invokeLLM({ prompt: 'Extract the data in this image.', file_urls: [url], response_json_schema: schema });
    return { status: 'success', output };
  }
  const file = dataUrlText(url);
  const readable = file && /^(text\/|application\/(json|xml|csv|javascript)|$)/.test(file.type) && !/\u0000/.test(file.text.slice(0, 2000));
  if (!readable) {
    return { status: 'error', details: "I can read text, CSV, JSON and pictures on the phone, but not this file type (like PDF or Excel) yet. Save it as CSV or text and send it again." };
  }
  const output = await invokeLLM({
    prompt: `Here is the file's content (first 12,000 characters):\n\n${file.text.slice(0, 12000)}\n\nExtract the data from it.`,
    response_json_schema: schema,
  });
  return { status: 'success', output };
}

// Spoken replies use the phone's own voice, so there is no audio file to make.
const NOT_SET_UP = {
  SendEmail: "Sending email isn't connected on ATLAS's own backend yet.",
  TranscribeAudio: "Turning audio files into text isn't connected yet. Live voice in the chat still works.",
  GenerateSpeech: "ATLAS speaks with the phone's own voice, so there is no audio file to make.",
};

const integrations = new Proxy({}, {
  get: (_t, group) => new Proxy({}, {
    get: (_t2, fn) => async (...args) => {
      const name = String(fn);
      if (NOT_SET_UP[name]) return { status: 'error', error: NOT_SET_UP[name], details: NOT_SET_UP[name], text: '' };
      if (name === 'UploadFile' || name === 'UploadPrivateFile') return uploadFile(args[0]);
      if (name === 'ExtractDataFromUploadedFile') return extractData(args[0]);
      if (/image/i.test(name) && /generat|create|make/i.test(name)) {
        return generateImage(args[0] || {});
      }
      if (name === 'InvokeLLM' || /llm|chat|invoke|reason|complete|generat|respond|answer/i.test(name)) {
        return invokeLLM(args[0]);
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

// --- Backend functions: the old Base44 function names, now served by ATLAS's own /api/atlas ---
const FN_ACTIONS = {
  atlasCodeEdit: 'code-edit',
  atlasSelfEdit: 'self-edit',
  atlasApplyCodeEdit: 'apply-code-edit',
  atlasGenesisWrite: 'genesis-write',
  atlasSaveCodeProposal: 'save-code-proposal',
  atlasCodebaseFix: 'codebase-fix',
};

async function callAtlas(action, payload) {
  try {
    const r = await fetch('/api/atlas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...(payload || {}) }),
    });
    const data = await r.json().catch(() => ({ success: false, error: `Server answered ${r.status}` }));
    if (r.status === 401) return { success: false, error: 'ATLAS is locked. Unlock it and try again.' };
    return data;
  } catch (e) {
    return { success: false, error: e?.message || 'Could not reach the ATLAS server.' };
  }
}

// Reads ATLAS's own source (bundled at build time) and flags simple problems.
async function scanOwnCode() {
  const { getSourceFilePaths, getSourceFile } = await import('@/lib/sourceReader');
  const paths = getSourceFilePaths().filter((p) => !p.startsWith('src/components/ui/'));
  const issues = [];
  let lines = 0;
  for (const path of paths) {
    const code = await getSourceFile(path);
    if (!code) continue;
    const n = code.split('\n').length;
    lines += n;
    const add = (severity, category, description, fix) => issues.push({ file: path, severity, category, description, fix });
    if (/catch\s*\(?[^)]*\)?\s*\{\s*\}/.test(code)) add('Medium', 'Error handling', 'Has an empty catch block, so errors are hidden.', 'Log or handle the error instead of ignoring it.');
    if (/YOUR_[A-Z_]*KEY|sk-or-v1-|sk-[A-Za-z0-9]{20,}/.test(code)) {
      // Exclude base44Client.js itself from flagging key mentions since the key is now server-side
      if (path !== 'src/api/base44Client.js') {
        add('High', 'Security', 'Looks like it holds an API key or a key placeholder in the browser code.', 'Move the key to a Vercel environment variable and call it from the server.');
      }
    }
    if (/TODO|FIXME/.test(code)) add('Low', 'Unfinished', 'Has TODO or FIXME notes.', 'Finish or remove the noted work.');
    if (n > 1500) add('Medium', 'Size', `Is ${n} lines long, which makes safe self-edits hard.`, 'Split it into smaller files.');
  }
  const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  issues.sort((a, b) => order[a.severity] - order[b.severity]);

  // Group by category so the count is honest: most of the total is usually
  // ONE repeated pattern across many files (e.g. empty catch blocks). Telling
  // the user this is why approving a single fix barely moves the number — the
  // same category still has dozens of other files. This replaces the old
  // behaviour that silently reported ~20 and left the user confused about why
  // repeated approvals changed nothing.
  const byCategory = {};
  for (const it of issues) byCategory[it.category] = (byCategory[it.category] || 0) + 1;
  const categoryBreakdown = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));
  const biggest = categoryBreakdown[0];

  const top = issues.slice(0, 40);
  let summary = `I read ${paths.length} of my own source files (${lines.toLocaleString()} lines) and found ${issues.length} thing${issues.length === 1 ? '' : 's'} worth a look.`;
  if (biggest && biggest.count > 3) {
    summary += ` Most of them (${biggest.count}) are the same kind of thing — ${biggest.category.toLowerCase()} — spread across different files, so fixing one file only drops the count by one. To really move the number I'd need to fix that whole category in one pass.`;
  }

  return {
    success: true,
    scan_result: {
      issues: top,
      total_issues: issues.length,
      category_breakdown: categoryBreakdown,
      summary,
      healthy_areas: [],
      recommendations: top.slice(0, 3).map((i) => `${i.file}: ${i.fix}`),
    },
    metadata: { scan_date: new Date().toISOString(), files_analyzed: paths.length, entities_scanned: 0, functions_scanned: Object.keys(FN_ACTIONS).length },
  };
}

const functions = {
  async invoke(name, payload = {}) {
    if (name === 'scanCodebase') return { data: await scanOwnCode() };
    if (name === 'generateCodeProposal') {
      const data = await callAtlas('self-edit', {
        limitation: [payload.context, payload.focus_area].filter(Boolean).join(' — focus: '),
        user_input: 'Evolution Center: generate an improvement proposal',
      });
      if (data?.success && data.proposal) {
        const pr = data.proposal;
        await entities.EvolutionProposal.create({
          title: pr.title || 'Improvement proposal',
          description: pr.description || '',
          category: pr.category || 'Performance',
          hypothesis: pr.description || '',
          proposed_implementation: pr.proposed_code || pr.description || '',
          expected_benefit: pr.expected_benefit || '',
          risk_assessment: pr.risk_assessment || '',
          benchmark_before: pr.target_file || '',
          status: 'Proposed',
          approval_required: true,
          version: '1.0.0',
          rollback_available: true,
        });
      }
      return { data };
    }
    const action = FN_ACTIONS[name];
    if (!action) return { data: { success: false, error: `${name} isn't set up on ATLAS's own backend yet.` } };
    const body = { ...payload };
    if (action === 'code-edit' && body.mode === 'select') {
      try {
        const { getSourceFilePaths } = await import('@/lib/sourceReader');
        body.file_paths = getSourceFilePaths().filter((p) => !p.startsWith('src/components/ui/'));
      } catch {}
    }
    const data = await callAtlas(action, body);
    // An approved change that reached GitHub gets tested and put live automatically.
    if (action === 'genesis-write' && data?.success && data.pr_number) {
      import('@/lib/shipChange').then(({ shipChange }) => shipChange(data.pr_number, body.target_file)).catch(() => {});
    }
    return { data };
  },
};

export const base44 = new Proxy({ entities, integrations, auth, files, functions }, { get: (t, p) => (p in t ? t[p] : noopProxy) });
export const createClient = () => base44;
export default base44;

// api/connections.js: apps connected to ATLAS.
// Owner only (airlock token):
//   {action:'list'} | {action:'add', name, base_url, auth_type, auth_name, key, notes}
//   {action:'remove', id} | {action:'hook-url', id} | {action:'new-hook', id}
//   {action:'events', id?, limit?} | {action:'seen', id?}
//   {action:'plan', id, request} -> a proposed request, nothing sent
//   {action:'call', id, method, path, query, body, confirmed} -> sends the request
// Anyone with the secret link (for the app itself):
//   POST /api/connections?hook=<id>&s=<secret>  (or header x-atlas-secret) -> saves an event
//
// Keys and webhook secrets are stored encrypted in their own table and are never sent back
// to the browser. Anything that isn't a read (POST, PUT, PATCH, DELETE) needs confirmed:true,
// which ATLAS only sends after you tap Allow.
import { requireOwner, readBody, safeEq } from './_lib/gate.js';
import { db } from './_lib/db.js';
import { seal, open, newSecret, hint } from './_lib/vault.js';
import { assertPublicUrl } from './_lib/web.js';
import { llmJSON } from './_lib/llm.js';

let tablesReady = null;
async function store() {
  const sql = await db();
  if (!sql) return null;
  if (!tablesReady) {
    tablesReady = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS atlas_connections (
        id text PRIMARY KEY, name text NOT NULL, base_url text NOT NULL,
        auth_type text NOT NULL DEFAULT 'bearer', auth_name text, notes text,
        key_sealed text, key_hint text, hook_sealed text,
        created_at timestamptz NOT NULL DEFAULT now())`;
      await sql`CREATE TABLE IF NOT EXISTS atlas_events (
        id bigserial PRIMARY KEY, connection_id text NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
        body jsonb, seen boolean NOT NULL DEFAULT false)`;
    })().catch((e) => { tablesReady = null; throw e; });
  }
  await tablesReady;
  return sql;
}

const WRITE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'app';
const origin = (req) => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
const hookUrl = (req, id, secret) => `${origin(req)}/api/connections?hook=${encodeURIComponent(id)}&s=${encodeURIComponent(secret)}`;
const pub = (r, unseen = 0) => ({ id: r.id, name: r.name, base_url: r.base_url, auth_type: r.auth_type, auth_name: r.auth_name || '', notes: r.notes || '', key_hint: r.key_hint || '', created_at: r.created_at, unseen });

export default async function handler(req, res) {
  // ---- Incoming events from a connected app (no airlock; the secret link is the check) ----
  const hookId = req.query?.hook;
  if (hookId) {
    if (req.method !== 'POST' && req.method !== 'PUT') return res.status(405).json({ ok: false });
    const sql = await store().catch(() => null);
    if (!sql) return res.status(503).json({ ok: false });
    const rows = await sql`SELECT hook_sealed FROM atlas_connections WHERE id = ${String(hookId)}`;
    const want = rows[0] && open(rows[0].hook_sealed);
    const got = req.headers['x-atlas-secret'] || req.query?.s || '';
    if (!want || !got || !safeEq(got, want)) return res.status(403).json({ ok: false });
    let body = req.body;
    if (body === undefined || body === null) body = await readBody(req);
    let text = typeof body === 'string' ? body : JSON.stringify(body ?? {});
    const stored = text.length > 32000 ? { truncated: true, text: text.slice(0, 32000) } : (typeof body === 'object' ? body : { text });
    await sql`INSERT INTO atlas_events (connection_id, body) VALUES (${String(hookId)}, ${JSON.stringify(stored)}::jsonb)`;
    await sql`DELETE FROM atlas_events WHERE connection_id = ${String(hookId)} AND id NOT IN (
      SELECT id FROM atlas_events WHERE connection_id = ${String(hookId)} ORDER BY id DESC LIMIT 200)`;
    return res.status(200).json({ ok: true });
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  req.body = await readBody(req);
  if (!requireOwner(req, res)) return;
  const sql = await store().catch(() => null);
  if (!sql) return res.status(200).json({ ok: false, code: 'no_db', error: 'Connections need the database. It is not connected right now.' });
  const p = req.body || {};

  try {
    switch (p.action) {
      case 'list': {
        const rows = await sql`SELECT c.*, (SELECT count(*)::int FROM atlas_events e WHERE e.connection_id = c.id AND NOT e.seen) AS unseen
          FROM atlas_connections c ORDER BY c.created_at`;
        return res.json({ ok: true, connections: rows.map((r) => pub(r, r.unseen)) });
      }
      case 'add': {
        const name = String(p.name || '').trim().slice(0, 60);
        if (!name) return res.json({ ok: false, error: 'Give the app a name.' });
        let base;
        try { base = new URL(String(p.base_url || '').trim()); } catch { return res.json({ ok: false, error: 'That address doesn\'t look right. It should start with https://' }); }
        if (base.protocol !== 'https:') return res.json({ ok: false, error: 'The address must start with https://' });
        try { await assertPublicUrl(base.href); } catch (e) { return res.json({ ok: false, error: e.message }); }
        const authType = ['bearer', 'header', 'query', 'none'].includes(p.auth_type) ? p.auth_type : 'bearer';
        const key = String(p.key || '').trim();
        if (authType !== 'none' && !key) return res.json({ ok: false, error: 'Paste the app\'s API key, or choose "No key".' });
        const id = `${slug(name)}-${newSecret(4).toLowerCase()}`;
        const hook = newSecret();
        await sql`INSERT INTO atlas_connections (id, name, base_url, auth_type, auth_name, notes, key_sealed, key_hint, hook_sealed)
          VALUES (${id}, ${name}, ${base.origin + base.pathname.replace(/\/$/, '')}, ${authType}, ${String(p.auth_name || '').slice(0, 60)},
          ${String(p.notes || '').slice(0, 2000)}, ${key ? seal(key) : null}, ${key ? hint(key) : null}, ${seal(hook)})`;
        const rows = await sql`SELECT * FROM atlas_connections WHERE id = ${id}`;
        return res.json({ ok: true, connection: pub(rows[0]), hook_url: hookUrl(req, id, hook) });
      }
      case 'remove': {
        await sql`DELETE FROM atlas_events WHERE connection_id = ${String(p.id)}`;
        await sql`DELETE FROM atlas_connections WHERE id = ${String(p.id)}`;
        return res.json({ ok: true });
      }
      case 'hook-url':
      case 'new-hook': {
        const rows = await sql`SELECT hook_sealed FROM atlas_connections WHERE id = ${String(p.id)}`;
        if (!rows[0]) return res.json({ ok: false, error: 'No such connection.' });
        let hook = open(rows[0].hook_sealed);
        if (p.action === 'new-hook' || !hook) {
          hook = newSecret();
          await sql`UPDATE atlas_connections SET hook_sealed = ${seal(hook)} WHERE id = ${String(p.id)}`;
        }
        return res.json({ ok: true, hook_url: hookUrl(req, String(p.id), hook) });
      }
      case 'events': {
        const limit = Math.min(Math.max(parseInt(p.limit, 10) || 20, 1), 100);
        const rows = p.id
          ? await sql`SELECT e.id, e.connection_id, c.name, e.received_at, e.body, e.seen FROM atlas_events e JOIN atlas_connections c ON c.id = e.connection_id WHERE e.connection_id = ${String(p.id)} ORDER BY e.id DESC LIMIT ${limit}`
          : await sql`SELECT e.id, e.connection_id, c.name, e.received_at, e.body, e.seen FROM atlas_events e JOIN atlas_connections c ON c.id = e.connection_id ORDER BY e.id DESC LIMIT ${limit}`;
        return res.json({ ok: true, events: rows });
      }
      case 'seen': {
        if (p.id) await sql`UPDATE atlas_events SET seen = true WHERE connection_id = ${String(p.id)}`;
        else await sql`UPDATE atlas_events SET seen = true`;
        return res.json({ ok: true });
      }
      case 'plan': {
        const c = await findConnection(sql, p.id);
        if (!c) return res.json({ ok: false, error: 'No such connection.' });
        const plan = await llmJSON([
          { role: 'system', content: 'You turn a request into one HTTP call to an app\'s API. Reply with JSON only: {"method":"GET|POST|PUT|PATCH|DELETE","path":"/path relative to the base address","query":{},"body":null,"summary":"one plain sentence saying what this call does"}. Never include keys or passwords; ATLAS adds authentication itself. If you can\'t tell how to do it, reply {"error":"what is unclear"}.' },
          { role: 'user', content: `App: ${c.name}\nBase address: ${c.base_url}\nNotes about this app's API: ${c.notes || '(none)'}\nRequest: ${String(p.request || '').slice(0, 1000)}` },
        ], { max_tokens: 600, temperature: 0.2 });
        if (plan.error) return res.json({ ok: false, error: plan.error });
        const method = String(plan.method || 'GET').toUpperCase();
        return res.json({ ok: true, plan: { id: c.id, name: c.name, method, path: String(plan.path || '/'), query: plan.query || {}, body: plan.body ?? null, summary: String(plan.summary || '') }, needs_confirm: WRITE.has(method) });
      }
      case 'call': {
        const c = await findConnection(sql, p.id);
        if (!c) return res.json({ ok: false, error: 'No such connection.' });
        const method = String(p.method || 'GET').toUpperCase();
        if (!['GET', 'HEAD', ...WRITE].includes(method)) return res.json({ ok: false, error: 'Unsupported method.' });
        if (WRITE.has(method) && p.confirmed !== true) return res.json({ ok: false, needs_confirm: true, error: 'This changes something, so it needs your OK first.' });
        const base = new URL(c.base_url);
        const target = new URL(base.href.replace(/\/$/, '') + '/' + String(p.path || '').replace(/^\/+/, ''));
        if (target.origin !== base.origin) return res.json({ ok: false, error: 'That address is outside this app.' });
        for (const [k, v] of Object.entries(p.query || {})) target.searchParams.set(k, String(v));
        const key = c.key_sealed ? open(c.key_sealed) : '';
        const headers = { Accept: 'application/json, text/plain;q=0.9, */*;q=0.5', 'User-Agent': 'ATLAS' };
        if (key && c.auth_type === 'bearer') headers.Authorization = `Bearer ${key}`;
        if (key && c.auth_type === 'header') headers[c.auth_name || 'X-API-Key'] = key;
        if (key && c.auth_type === 'query') target.searchParams.set(c.auth_name || 'api_key', key);
        try { await assertPublicUrl(target.href); } catch (e) { return res.json({ ok: false, error: e.message }); }
        let payload;
        if (p.body != null && method !== 'GET' && method !== 'HEAD') {
          headers['Content-Type'] = 'application/json';
          payload = typeof p.body === 'string' ? p.body : JSON.stringify(p.body);
        }
        const ctrl = new AbortController();
        const cap = setTimeout(() => ctrl.abort(), 20000);
        let r;
        try { r = await fetch(target.href, { method, headers, body: payload, signal: ctrl.signal, redirect: 'manual' }); }
        catch (e) { return res.json({ ok: false, error: e?.name === 'AbortError' ? 'The app took too long to answer.' : 'Could not reach the app.' }); }
        finally { clearTimeout(cap); }
        let text = (await r.text()).slice(0, 200000);
        if (key) text = text.split(key).join('••••');
        let data = null;
        try { data = JSON.parse(text); } catch {}
        const shownPath = target.pathname + (c.auth_type === 'query' ? '' : target.search);
        return res.json({ ok: r.ok, status: r.status, path: shownPath, data, text: data ? undefined : text.slice(0, 20000) });
      }
      default:
        return res.status(400).json({ ok: false, error: `Unknown action: ${p.action}` });
    }
  } catch (e) {
    console.error('[connections]', p.action, e?.message || e);
    return res.status(200).json({ ok: false, error: 'Something went wrong with that connection.' });
  }
}

async function findConnection(sql, idOrName) {
  const v = String(idOrName || '');
  const rows = await sql`SELECT * FROM atlas_connections WHERE id = ${v} OR lower(name) = lower(${v}) LIMIT 1`;
  return rows[0] || null;
}

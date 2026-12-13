// api/data.js: ATLAS's saved data on the server (owner only).
// The app keeps a fast local copy in the browser and mirrors every change here,
// so memories, goals, skills and installed modules survive across devices and browsers.
// POST {action:'dump'} -> {ok, db:{Entity:[records]}}
// POST {action:'put', entity, record} | {action:'delete', entity, id} | {action:'import', db}
import { db } from './_lib/db.js';
import { requireOwner, readBody } from './_lib/gate.js';

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  req.body = await readBody(req);
  if (!requireOwner(req, res)) return;
  const sql = await db().catch((e) => ({ error: e.message }));
  if (!sql) return res.json({ ok: false, code: 'no_db', error: 'No database connected yet (DATABASE_URL is not set).' });
  if (sql.error) return res.json({ ok: false, code: 'db_error', error: sql.error });

  const { action, entity, record, id } = req.body;
  try {
    if (action === 'dump') {
      const rows = await sql`SELECT entity, data FROM atlas_records ORDER BY updated_at`;
      const out = {};
      for (const r of rows) (out[r.entity] ||= []).push(r.data);
      return res.json({ ok: true, db: out });
    }
    if (action === 'put') {
      if (!NAME.test(entity || '') || !record || !record.id) return res.status(400).json({ ok: false, error: 'entity and record.id required' });
      await sql`INSERT INTO atlas_records (entity, id, data, updated_at) VALUES (${entity}, ${String(record.id)}, ${JSON.stringify(record)}::jsonb, now())
        ON CONFLICT (entity, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
      return res.json({ ok: true });
    }
    if (action === 'delete') {
      if (!NAME.test(entity || '') || !id) return res.status(400).json({ ok: false, error: 'entity and id required' });
      await sql`DELETE FROM atlas_records WHERE entity = ${entity} AND id = ${String(id)}`;
      return res.json({ ok: true });
    }
    if (action === 'import') {
      const incoming = req.body.db && typeof req.body.db === 'object' ? req.body.db : {};
      let n = 0;
      for (const [ent, list] of Object.entries(incoming)) {
        if (!NAME.test(ent) || !Array.isArray(list)) continue;
        for (const rec of list.slice(0, 5000)) {
          if (!rec || !rec.id) continue;
          await sql`INSERT INTO atlas_records (entity, id, data) VALUES (${ent}, ${String(rec.id)}, ${JSON.stringify(rec)}::jsonb)
            ON CONFLICT (entity, id) DO NOTHING`;
          n++;
        }
      }
      return res.json({ ok: true, imported: n });
    }
    return res.status(400).json({ ok: false, error: `Unknown action: ${action}` });
  } catch (e) {
    return res.json({ ok: false, code: 'db_error', error: e.message || String(e) });
  }
}

// api/brain.js: ATLAS's own brain endpoint (owner only).
// POST {action:'chat', messages, model?} -> {ok, reply, model}
// POST {action:'models'} -> every OpenRouter text model with free/paid and price per 1M tokens
// POST {action:'status'} -> what is set up on the server (never the values themselves).
import { think, hasKey, modelChain, listModels } from './_lib/llm.js';
import { requireOwner, readBody } from './_lib/gate.js';
import { dbUrl } from './_lib/db.js';
import { isConfigured as githubReady } from './_lib/github.js';
import { searchProvider } from './_lib/web.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  req.body = await readBody(req);
  if (!requireOwner(req, res)) return;
  const { action = 'chat', messages, model, max_tokens } = req.body;

  if (action === 'status') {
    return res.json({
      ok: true,
      brain: hasKey(),
      models: await modelChain(model),
      database: !!dbUrl(),
      github: githubReady(),
      passcode: !!process.env.ATLAS_PASSCODE,
      search: searchProvider() || 'free',
    });
  }
  if (action === 'models') {
    const models = await listModels();
    if (!models.length) return res.json({ ok: false, error: 'Could not load the model list from OpenRouter just now.' });
    return res.json({ ok: true, models, fallback: await modelChain() });
  }
  if (action === 'chat') {
    if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ ok: false, error: 'messages required' });
    const cap = Math.max(200, Math.min(2048, Number(max_tokens) || 2048));
    const r = await think(messages, { model, max_tokens: cap, temperature: 0.7 });
    return res.json(r);
  }
  return res.status(400).json({ ok: false, error: `Unknown action: ${action}` });
}

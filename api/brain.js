// api/brain.js: ATLAS's own brain endpoint (owner only).
// POST {action:'chat', messages, model?} -> {ok, reply, model}
// POST {action:'models'} -> every OpenRouter text model with free/paid and price per 1M tokens
// POST {action:'status'} -> what is set up on the server (never the values themselves).
import { think, hasKey, hasOpenRouter, hasGemini, modelChain, listModels, benchGoogle } from './_lib/llm.js';
import { requireOwner, readBody } from './_lib/gate.js';
import { dbUrl } from './_lib/db.js';
import { isConfigured as githubReady } from './_lib/github.js';
import { searchProvider } from './_lib/web.js';

const lastSelftest = {};
const TEST_IMAGE = 'data:image/jpeg;base64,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';

export default async function handler(req, res) {
  // GET /api/brain?selftest=vision: sends a tiny built-in picture (a red circle) to the
  // picture-capable model chain and reports which model answered. It sends nothing of
  // Tee's, answers in a few words, and runs at most once every 2 minutes.
  // GET /api/brain?selftest=text does the same with a one-line question and no picture.
  if (req.method === 'GET' && (req.query?.selftest === 'vision' || req.query?.selftest === 'text')) {
    const kind = req.query.selftest;
    if (Date.now() - (lastSelftest[kind] || 0) < 120000) return res.status(429).json({ ok: false, error: 'Self-test ran less than 2 minutes ago.' });
    lastSelftest[kind] = Date.now();
    const content = kind === 'vision' ? [
      { type: 'text', text: 'What shape and colour is in this picture? Answer in five words or fewer.' },
      { type: 'image_url', image_url: { url: TEST_IMAGE } },
    ] : 'What is the capital of Nigeria? Answer in one word.';
    const t0 = Date.now();
    const r = await think([{ role: 'user', content }], { max_tokens: 60, temperature: 0, budgetMs: 45000 });
    return res.json({ ms: Date.now() - t0, ok: !!r.ok, model: r.model || null, reply: r.reply || null, error: r.ok ? undefined : r.error, tried: r.tried || [],
      keys: { openrouter: hasOpenRouter(), google: hasGemini() } });
  }
  // GET /api/brain?selftest=speed: times Google's picture models (built-in red circle only).
  if (req.method === 'GET' && req.query?.selftest === 'speed') {
    if (Date.now() - (lastSelftest.speed || 0) < 120000) return res.status(429).json({ ok: false, error: 'Self-test ran less than 2 minutes ago.' });
    lastSelftest.speed = Date.now();
    return res.json(await benchGoogle(TEST_IMAGE));
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  req.body = await readBody(req);
  if (!requireOwner(req, res)) return;
  const { action = 'chat', messages, model, max_tokens } = req.body;

  if (action === 'status') {
    return res.json({
      ok: true,
      brain: hasKey(),
      google: hasGemini(),
      models: await modelChain(model),
      database: !!dbUrl(),
      github: githubReady(),
      passcode: !!process.env.ATLAS_PASSCODE,
      search: searchProvider() || 'free',
    });
  }
  if (action === 'test') {
    // Tries one model only (no backups), so Tee can see whether that model works before using it.
    const t0 = Date.now();
    const r = await think([{ role: 'user', content: 'Say hello to Tee in five words or fewer.' }], { only: model || undefined, model, max_tokens: 60, temperature: 0.5, budgetMs: 30000 });
    return res.json({ ok: !!r.ok, model: r.model || model || null, reply: r.reply || null, ms: Date.now() - t0,
      error: r.ok ? undefined : (r.code === 'daily_limit' ? r.error : String((r.tried || [])[0] || r.error || '').slice(0, 300)) });
  }
  if (action === 'models') {
    const models = await listModels();
    if (!models.length) return res.json({ ok: false, error: 'Could not load the model list just now.' });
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

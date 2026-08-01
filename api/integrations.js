import { llm } from './_lib/llm.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });

  const body = req.body || {};
  const queryAction = typeof req.query?.action === 'string' ? req.query.action : null;
  const action = queryAction || body.action;
  const { action: _ignoredAction, ...payload } = body;

  try {
    switch (action) {
      case 'gmail':
        return await handleGmail(payload, res);
      case 'proxy':
        return await handleProxy(payload, res);
      case 'bridge':
        return await handleBridge(payload, res);
      default:
        return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

async function handleGmail(payload, res) {
  return res.status(200).json({
    success: false,
    error: 'Gmail sending is not wired up yet — it needs its own Google OAuth flow. Ask me to build that next if you want it.',
  });
}

async function handleProxy(payload, res) {
  const { url } = payload;
  if (!url) return res.status(200).json({ success: false, error: 'url is required.' });
  const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ATLAS-Browser/1.0)' } });
  if (!r.ok) return res.status(200).json({ success: false, error: `Upstream returned ${r.status}` });
  const html = await r.text();
  return res.status(200).json({ success: true, html: html.slice(0, 500000) });
}

async function handleBridge(payload, res) {
  const { message } = payload;
  const response = await llm([{ role: 'user', content: message || '' }]);
  return res.status(200).json({ success: true, response });
}

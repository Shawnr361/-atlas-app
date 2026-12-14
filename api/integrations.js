import { requireOwner } from './_lib/gate.js';
import { llm } from './_lib/llm.js';
import { safeFetch, looksLikeSignIn } from './_lib/web.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  if (!requireOwner(req, res)) return;
  
  const { action, ...payload } = req.body || {};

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
  // Public sites only, with a time and size limit (never private addresses)
  const r = await safeFetch(url, { timeoutMs: 12000, maxBytes: 500000 });
  const signIn = looksLikeSignIn(r.body, r.status);
  if (!r.ok) return res.status(200).json({ success: false, sign_in: signIn, url: r.url, error: `Upstream returned ${r.status}` });
  return res.status(200).json({ success: true, html: r.body, url: r.url, sign_in: signIn });
}

async function handleBridge(payload, res) {
  const { message } = payload;
  const response = await llm([{ role: 'user', content: message || '' }]);
  return res.status(200).json({ success: true, response });
}

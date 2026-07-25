// api/atlas-bridge.js — replaces the old Base44 "atlasBridge" function.
import { llm } from './_lib/llm.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { message } = req.body || {};
    const response = await llm([{ role: 'user', content: message || '' }]);
    return res.status(200).json({ success: true, response });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

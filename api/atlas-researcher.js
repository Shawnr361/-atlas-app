// api/atlas-researcher.js — replaces the old Base44 "atlasResearcher" function.
import { llm } from './_lib/llm.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { query } = req.body || {};
    const response = await llm([
      { role: 'system', content: "You are ATLAS's research assistant. Answer only with what you actually know; say clearly when you're not certain rather than guessing." },
      { role: 'user', content: query || '' },
    ]);
    return res.status(200).json({ success: true, response });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

// api/atlas-self-edit.js — replaces the old Base44 "atlasSelfEdit" function.
import { llmJSON } from './_lib/llm.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { limitation, user_input, failed_response } = req.body || {};
    const proposal = await llmJSON([
      {
        role: 'system',
        content: `You are ATLAS reflecting on a limitation you just hit. Propose ONE concrete self-edit to fix it. Respond ONLY as JSON: {"target_file":"src/...","title":"...","description":"...","expected_benefit":"...","risk_assessment":"...","category":"..."}`,
      },
      { role: 'user', content: `Limitation: ${limitation}\nUser said: ${user_input}\nWhat I said back (that fell short): ${failed_response || ''}` },
    ]);
    return res.status(200).json({ success: true, proposal: { id: `prop_${Date.now()}`, ...proposal } });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

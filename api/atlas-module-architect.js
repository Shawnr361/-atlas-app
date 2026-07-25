// api/atlas-module-architect.js — replaces the old Base44 "atlasModuleArchitect" function.
import { llmJSON } from './_lib/llm.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { capability_gap, user_request } = req.body || {};
    const design = await llmJSON(
      [
        {
          role: 'system',
          content: `You are ATLAS's module architect. Design ONE new self-contained JS module under src/lib/ to fill a capability gap in a Vite + React app. Respond ONLY as JSON: {"name":"...","type":"engine|tool|integration","file_path":"src/lib/....js","source_code":"<full file contents>","description":"...","expected_benefit":"..."}`,
        },
        { role: 'user', content: `Capability gap: ${capability_gap}\nContext: ${user_request || ''}` },
      ],
      { max_tokens: 4096 }
    );
    return res.status(200).json({
      success: true,
      module: { id: `mod_${Date.now()}`, ...design },
      research: [],
    });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

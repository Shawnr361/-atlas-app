// api/atlas-code-edit.js — replaces the old Base44 "atlasCodeEdit" function.
// mode: 'select' picks a target file for a change request.
// mode: 'diff' generates the full new file contents given the real current source.
import { llmJSON } from './_lib/llm.js';

const REPO_HINTS = `This is a Vite + React app. Common relevant files:
src/lib/atlasBrain.js (LLM call + system prompt), src/lib/toolEngine.js (tool routing),
src/lib/hackingTools.js (recon tools), src/lib/conscienceEngine.js (approval rules),
src/lib/applyApproved.js (apply pipeline), src/components/atlas/PersistentOrb.jsx (main chat UI),
src/components/atlas/SettingsPanel.jsx (settings UI).`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { mode, user_request, target_file, file_contents } = req.body || {};

    if (mode === 'select') {
      const picked = await llmJSON([
        {
          role: 'system',
          content: `You are ATLAS's self-editing planner. Given a change request, pick ONE most likely source file path to edit. ${REPO_HINTS}\nRespond ONLY as JSON: {"target_file":"src/...","title":"...","description":"...","expected_benefit":"...","risk_assessment":"...","category":"..."}`,
        },
        { role: 'user', content: user_request || '' },
      ]);
      return res.status(200).json({ success: true, ...picked });
    }

    if (mode === 'diff') {
      if (!file_contents) {
        return res.status(200).json({ success: false, error: 'file_contents is required for diff mode.' });
      }
      const result = await llmJSON(
        [
          {
            role: 'system',
            content: `You are ATLAS's self-editing engine. You get the FULL current contents of ${target_file} and a change request. Return the COMPLETE new file contents with the change applied — the whole file, not a snippet or diff notation. Respond ONLY as JSON: {"proposed_code":"<full new file contents>","summary":"<1-2 sentence summary>"}`,
          },
          {
            role: 'user',
            content: `Change request: ${user_request}\n\nCurrent contents of ${target_file}:\n\`\`\`\n${file_contents}\n\`\`\``,
          },
        ],
        { max_tokens: 4096 }
      );
      return res.status(200).json({
        success: true,
        target_file,
        proposed_code: result.proposed_code,
        summary: result.summary,
      });
    }

    return res.status(200).json({ success: false, error: `Unknown mode: ${mode}` });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

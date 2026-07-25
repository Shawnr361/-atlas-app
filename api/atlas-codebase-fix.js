// api/atlas-codebase-fix.js — replaces the old Base44 "atlasCodebaseFix" function.
import { llmJSON } from './_lib/llm.js';
import { getFileContent, isConfigured } from './_lib/github.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { issue } = req.body || {};
    if (!issue) return res.status(200).json({ success: false, error: 'issue is required.' });

    let fileContents = '';
    if (issue.file && isConfigured()) {
      try { fileContents = (await getFileContent(issue.file)).content; } catch {}
    }

    const fix = await llmJSON(
      [
        {
          role: 'system',
          content: `You are ATLAS fixing a flagged codebase issue. Return the COMPLETE fixed file contents (or a minimal safe fix if the source wasn't available). Respond ONLY as JSON: {"proposed_code":"<full file>","title":"...","description":"...","expected_benefit":"...","risk_assessment":"..."}`,
        },
        {
          role: 'user',
          content: `Issue: ${JSON.stringify(issue)}\n\nCurrent file (if available):\n${fileContents || '(not available — infer a minimal safe fix from the issue description alone)'}`,
        },
      ],
      { max_tokens: 4096 }
    );

    return res.status(200).json({ success: true, target_file: issue.file, existing_implementation: fileContents, ...fix });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

// api/scan-codebase.js — replaces the old Base44 "scanCodebase" function.
// Heuristic scan (TODO/FIXME markers, stray console.log) over a sample of source
// files via the GitHub Trees API. Kept fast and cheap on purpose — no LLM call.
import { ghFetch, isConfigured } from './_lib/github.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  if (!isConfigured()) {
    return res.status(200).json({ success: false, error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server.' });
  }
  try {
    const branch = process.env.GITHUB_BRANCH || 'main';
    const branchRef = await ghFetch(`/git/ref/heads/${branch}`);
    const tree = await ghFetch(`/git/trees/${branchRef.object.sha}?recursive=1`);
    const files = (tree.tree || []).filter((f) => f.type === 'blob' && /\.(js|jsx|ts|tsx)$/.test(f.path));
    const sample = files.slice(0, 25);

    const issues = [];
    for (const f of sample) {
      try {
        const blob = await ghFetch(`/git/blobs/${f.sha}`);
        const content = Buffer.from(blob.content, 'base64').toString('utf-8');
        if (/TODO|FIXME/.test(content)) {
          issues.push({ file: f.path, severity: 'low', description: 'Contains TODO/FIXME markers.' });
        }
        if (/console\.log\(/.test(content)) {
          issues.push({ file: f.path, severity: 'low', description: 'Contains console.log statements left in the code.' });
        }
      } catch {
        // unreadable blob — skip it, don't fail the whole scan
      }
    }

    return res.status(200).json({
      success: true,
      scan_result: { issues, files_scanned: sample.length, total_files: files.length },
      metadata: { total_files: files.length },
    });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

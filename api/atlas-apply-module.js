// api/atlas-apply-module.js — replaces the old Base44 "atlasApplyModule" function.
// Called with the FULL module object (id, name, file_path, source_code) — there's
// no server-side database here to look a module up by id alone.
import { createBranch, putFile, openPR, isConfigured } from './_lib/github.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  if (!isConfigured()) {
    return res.status(200).json({ success: false, error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server.' });
  }
  try {
    const { id, file_path, source_code, name } = req.body || {};
    if (!file_path || !source_code) {
      return res.status(200).json({ success: false, error: 'file_path and source_code are required.' });
    }
    const branch = `atlas/module-${id || Date.now()}`;
    await createBranch(branch);
    await putFile(file_path, source_code, `ATLAS: add module ${name || file_path}`, branch);
    const pr = await openPR(branch, undefined, `ATLAS: new module ${name || file_path}`, 'New module proposed and approved by ATLAS in-app.');
    return res.status(200).json({ success: true, commit_url: pr.html_url, branch });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

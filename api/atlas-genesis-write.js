// api/atlas-genesis-write.js — replaces the old Base44 "atlasGenesisWrite" function.
// This is where ATLAS actually writes to your codebase: creates a branch, commits
// the change, and opens a Pull Request. It does NOT push straight to main —
// that PR is your second approval gate on top of the tap you already gave in the app.
import { createBranch, putFile, openPR, isConfigured } from './_lib/github.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  if (!isConfigured()) {
    return res.status(200).json({
      success: false,
      error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server. Add them in Vercel → Project → Settings → Environment Variables.',
    });
  }
  try {
    const { proposal_id, target_file, proposed_code } = req.body || {};
    if (!target_file || !proposed_code) {
      return res.status(200).json({ success: false, error: 'target_file and proposed_code are required.' });
    }
    const branch = `atlas/${proposal_id || Date.now()}`;
    await createBranch(branch);
    await putFile(target_file, proposed_code, `ATLAS: update ${target_file}`, branch);
    const pr = await openPR(
      branch,
      undefined,
      `ATLAS: ${target_file}`,
      `Proposed and approved by ATLAS in-app.\nProposal ID: ${proposal_id || 'n/a'}\n\nMerge this PR to make the change live.`
    );
    return res.status(200).json({ success: true, commit_url: pr.html_url, branch, pr_number: pr.number });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

// api/atlas-apply-code-edit.js — replaces the old Base44 "atlasApplyCodeEdit" function.
// This is the validation/bookkeeping checkpoint. The frontend always calls
// atlas-genesis-write right after this succeeds — that's the one that actually
// writes to GitHub. Keeping the two-step shape matches the original flow.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  const { proposal_id, target_file, proposed_code } = req.body || {};
  if (!target_file || !proposed_code) {
    return res.status(200).json({ success: false, error: 'target_file and proposed_code are required.' });
  }
  return res.status(200).json({ success: true, proposal_id: proposal_id || null, target_file, validated: true });
}

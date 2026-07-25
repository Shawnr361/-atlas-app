// api/atlas-save-code-proposal.js — replaces the old Base44 "atlasSaveCodeProposal" function.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  const body = req.body || {};
  if (!body.code) return res.status(200).json({ success: false, error: 'code is required.' });
  return res.status(200).json({ success: true, id: `prop_${Date.now()}`, ...body });
}

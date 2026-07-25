// api/atlas-gmail.js — replaces the old Base44 "atlasGmail" function.
// NOT implemented in this pass: sending real Gmail needs its own Google OAuth flow
// (client ID/secret, consent screen, refresh-token storage) — the same kind of setup
// ARIA already has for Gmail. Wire ATLAS to that when you're ready; for now this
// returns a clear, honest error instead of silently no-op'ing.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  return res.status(200).json({
    success: false,
    error: 'Gmail sending is not wired up yet — it needs its own Google OAuth flow. Ask me to build that next if you want it.',
  });
}

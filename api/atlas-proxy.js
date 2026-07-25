// api/atlas-proxy.js — replaces the old Base44 "atlasProxy" function.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { url } = req.body || {};
    if (!url) return res.status(200).json({ success: false, error: 'url is required.' });
    const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ATLAS-Browser/1.0)' } });
    if (!r.ok) return res.status(200).json({ success: false, error: `Upstream returned ${r.status}` });
    const html = await r.text();
    return res.status(200).json({ success: true, html: html.slice(0, 500000) });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

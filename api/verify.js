// api/verify.js: the airlock. POST {code} -> {ok, token}; POST {token} -> {ok}.
import { signToken, verifyToken, safeEq, readBody, TTL_MS } from './_lib/gate.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  const body = await readBody(req);
  if (body.token) return res.json({ ok: !!verifyToken(body.token) });
  const PASSCODE = process.env.ATLAS_PASSCODE || '';
  if (!PASSCODE) return res.status(500).json({ ok: false, error: 'ATLAS_PASSCODE not set on Vercel' });
  if (!safeEq(body.code || '', PASSCODE)) return res.status(401).json({ ok: false, error: 'wrong key' });
  return res.json({ ok: true, token: signToken({ iat: Date.now(), exp: Date.now() + TTL_MS }) });
}

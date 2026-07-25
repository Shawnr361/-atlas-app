import { createHmac, timingSafeEqual } from 'crypto';

const SECRET = process.env.ATLAS_GATE_SECRET || 'dev-secret-change-me';
const PASSCODE = process.env.ATLAS_PASSCODE || '';
const TTL_MS = 1000 * 60 * 60 * 24 * 30;

const b64 = (b) => b.toString('base64url');
const sign = (payload) => {
  const body = b64(Buffer.from(JSON.stringify(payload), 'utf8'));
  const sig = b64(createHmac('sha256', SECRET).update(body).digest());
  return body + '.' + sig;
};
const verify = (token) => {
  try {
    const [body, sig] = String(token || '').split('.');
    if (!body || !sig) return null;
    const expect = createHmac('sha256', SECRET).update(body).digest();
    const a = Buffer.from(sig, 'base64url'), e = Buffer.from(b64(expect));
    if (a.length !== e.length || !timingSafeEqual(a, e)) return null;
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return p && p.exp && Date.now() <= p.exp ? p : null;
  } catch { return null; }
};
const safeEq = (x, y) => {
  const a = Buffer.from(String(x)), b = Buffer.from(String(y));
  return a.length === b.length && timingSafeEqual(a, b);
};
const readBody = (req) => new Promise((res) => {
  if (req.body && typeof req.body === 'object') return res(req.body);
  let d = ''; req.on('data', (c) => (d += c));
  req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch { res({}); } });
  req.on('error', () => res({}));
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  const body = await readBody(req);

  if (body.token) return res.json({ ok: !!verify(body.token) });

  if (!PASSCODE) return res.status(500).json({ ok: false, error: 'ATLAS_PASSCODE not set on Vercel' });
  if (!safeEq(body.code || '', PASSCODE)) return res.status(401).json({ ok: false, error: 'wrong key' });
  return res.json({ ok: true, token: sign({ iat: Date.now(), exp: Date.now() + TTL_MS }) });
}

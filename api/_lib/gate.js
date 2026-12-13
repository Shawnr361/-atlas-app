// api/_lib/gate.js: the single-owner airlock, shared by every endpoint.
// The passcode lives only in Vercel (ATLAS_PASSCODE). A correct passcode gets a signed
// 30-day token; every other /api call must carry it in the x-atlas-token header.
import { createHmac, timingSafeEqual } from 'crypto';

const SECRET = () => process.env.ATLAS_GATE_SECRET || 'dev-secret-change-me';
export const TTL_MS = 1000 * 60 * 60 * 24 * 30;
const b64 = (b) => b.toString('base64url');

export function signToken(payload) {
  const body = b64(Buffer.from(JSON.stringify(payload), 'utf8'));
  const sig = b64(createHmac('sha256', SECRET()).update(body).digest());
  return body + '.' + sig;
}

export function verifyToken(token) {
  try {
    const [body, sig] = String(token || '').split('.');
    if (!body || !sig) return null;
    const expect = b64(createHmac('sha256', SECRET()).update(body).digest());
    const a = Buffer.from(sig), e = Buffer.from(expect);
    if (a.length !== e.length || !timingSafeEqual(a, e)) return null;
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return p && p.exp && Date.now() <= p.exp ? p : null;
  } catch { return null; }
}

export function safeEq(x, y) {
  const a = Buffer.from(String(x)), b = Buffer.from(String(y));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function readBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    if (typeof req.body === 'string') { try { return resolve(JSON.parse(req.body)); } catch { return resolve({}); } }
    let d = '';
    req.on('data', (c) => (d += c));
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

// Returns true when the request carries a valid owner token; otherwise answers 401 and returns false.
export function requireOwner(req, res) {
  const token = req.headers['x-atlas-token'] || (req.body && req.body.token);
  if (verifyToken(token)) return true;
  res.status(401).json({ ok: false, success: false, error: 'locked: unlock ATLAS first' });
  return false;
}

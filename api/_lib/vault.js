// api/_lib/vault.js: keeps app keys encrypted at rest (AES-256-GCM).
// The encryption key never leaves the server: it comes from ATLAS_VAULT_KEY if set,
// otherwise it is derived from ATLAS_GATE_SECRET.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

const vaultKey = () => createHash('sha256')
  .update('atlas-vault:' + (process.env.ATLAS_VAULT_KEY || process.env.ATLAS_GATE_SECRET || 'dev-secret-change-me'))
  .digest();

export function seal(plain) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', vaultKey(), iv);
  const enc = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}

export function open(sealed) {
  try {
    const [iv, tag, enc] = String(sealed || '').split('.').map((s) => Buffer.from(s, 'base64url'));
    const d = createDecipheriv('aes-256-gcm', vaultKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
  } catch { return null; }
}

export const newSecret = (n = 24) => randomBytes(n).toString('base64url');
export const hint = (k) => { const s = String(k || ''); return s.length > 4 ? '••••' + s.slice(-4) : '••••'; };

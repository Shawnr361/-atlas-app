// api/atlas-net-recon.js — replaces the old Base44 "atlasNetRecon" function.
// Client-side crypto/encoding tools (hash, base64, jwt-decode) already run entirely
// in the browser in src/lib/hackingTools.js and don't need this endpoint. This one
// covers the tools that need a real server: DNS, port reachability, HTTP headers.
import dns from 'node:dns/promises';
import net from 'node:net';

const COMMON_PORTS = [21, 22, 23, 25, 53, 80, 110, 143, 443, 3306, 5432, 6379, 8080, 8443];

function scanPort(host, port, timeout = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    socket.setTimeout(timeout);
    socket.on('connect', () => { settled = true; socket.destroy(); resolve(true); });
    socket.on('timeout', () => { if (!settled) { settled = true; socket.destroy(); resolve(false); } });
    socket.on('error', () => { if (!settled) { settled = true; resolve(false); } });
    socket.connect(port, host);
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  try {
    const { action, target } = req.body || {};
    if (!target) return res.status(200).json({ success: false, error: 'target is required.' });
    const host = target.replace(/^https?:\/\//, '').split('/')[0];

    if (action === 'dns_lookup' || action === 'recon' || action === 'whois') {
      const a = await dns.resolve4(host).catch(() => []);
      const aaaa = await dns.resolve6(host).catch(() => []);
      let mx = [];
      try { mx = await dns.resolveMx(host); } catch {}
      return res.status(200).json({
        success: true,
        action,
        result: { a, aaaa, mx },
        report: `A: ${a.join(', ') || 'none'}\nAAAA: ${aaaa.join(', ') || 'none'}\nMX: ${mx.map((m) => m.exchange).join(', ') || 'none'}`,
      });
    }

    if (action === 'port_scan') {
      const results = {};
      await Promise.all(COMMON_PORTS.map(async (p) => { results[p] = await scanPort(host, p); }));
      const open = Object.entries(results).filter(([, v]) => v).map(([p]) => p);
      return res.status(200).json({
        success: true,
        action,
        result: results,
        report: `Open ports on ${host} (checked: ${COMMON_PORTS.join(', ')}): ${open.join(', ') || 'none found'}`,
        summary: `Found ${open.length} open port(s) on ${host}.`,
      });
    }

    if (action === 'security_headers') {
      const url = target.startsWith('http') ? target : `https://${host}`;
      const r = await fetch(url, { redirect: 'follow' });
      const wanted = ['strict-transport-security', 'content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy'];
      const present = {};
      wanted.forEach((h) => { present[h] = r.headers.get(h) || null; });
      const missing = wanted.filter((h) => !present[h]);
      return res.status(200).json({
        success: true,
        action,
        result: present,
        report: JSON.stringify(present, null, 2),
        summary: missing.length ? `Missing ${missing.length} recommended header(s): ${missing.join(', ')}.` : 'All key security headers present.',
      });
    }

    if (action === 'vulnerability_scan') {
      const url = target.startsWith('http') ? target : `https://${host}`;
      const r = await fetch(url, { redirect: 'follow' });
      const server = r.headers.get('server');
      const poweredBy = r.headers.get('x-powered-by');
      return res.status(200).json({
        success: true,
        action,
        result: { server, poweredBy, status: r.status },
        report: `Server: ${server || 'hidden'}\nX-Powered-By: ${poweredBy || 'hidden'}\nStatus: ${r.status}`,
        summary: 'Header-level exposure check complete — this is not a full vulnerability scanner.',
      });
    }

    return res.status(200).json({ success: false, error: `Unknown action: ${action}` });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

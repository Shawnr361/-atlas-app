import { llm } from './_lib/llm.js';
import { ghFetch, isConfigured, getFileContent, getReadme } from './_lib/github.js';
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

  const body = req.body || {};
  const queryAction = typeof req.query?.action === 'string' ? req.query.action : null;
  const action = queryAction || body.action;
  const { action: _ignoredAction, ...payload } = body;

  try {
    switch (action) {
      case 'research':
        return await handleResearch(payload, res);
      case 'net-recon':
        return await handleNetRecon(payload, res);
      case 'scan-codebase':
        return await handleScanCodebase(payload, res);
      case 'github-fetch':
        return await handleGitHubFetch(payload, res);
      default:
        return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

async function handleResearch(payload, res) {
  const { query } = payload;
  const response = await llm([
    { role: 'system', content: "You are ATLAS's research assistant. Answer only with what you actually know; say clearly when you're not certain rather than guessing." },
    { role: 'user', content: query || '' },
  ]);
  return res.status(200).json({ success: true, response });
}

async function handleNetRecon(payload, res) {
  const netAction = payload.action || payload.net_action || payload.netAction;
  const { target } = payload;
  if (!target) return res.status(200).json({ success: false, error: 'target is required.' });
  
  const host = target.replace(/^https?:\/\//, '').split('/')[0];

  if (netAction === 'dns_lookup' || netAction === 'recon' || netAction === 'whois') {
    const a = await dns.resolve4(host).catch(() => []);
    const aaaa = await dns.resolve6(host).catch(() => []);
    let mx = [];
    try { mx = await dns.resolveMx(host); } catch {}
    return res.status(200).json({
      success: true,
      action: netAction,
      result: { a, aaaa, mx },
      report: `A: ${a.join(', ') || 'none'}\nAAAA: ${aaaa.join(', ') || 'none'}\nMX: ${mx.map((m) => m.exchange).join(', ') || 'none'}`,
    });
  }

  if (netAction === 'port_scan') {
    const results = {};
    await Promise.all(COMMON_PORTS.map(async (p) => { results[p] = await scanPort(host, p); }));
    const open = Object.entries(results).filter(([, v]) => v).map(([p]) => p);
    return res.status(200).json({
      success: true,
      action: netAction,
      result: results,
      report: `Open ports on ${host} (checked: ${COMMON_PORTS.join(', ')}): ${open.join(', ') || 'none found'}`,
      summary: `Found ${open.length} open port(s) on ${host}.`,
    });
  }

  if (netAction === 'security_headers') {
    const url = target.startsWith('http') ? target : `https://${host}`;
    const r = await fetch(url, { redirect: 'follow' });
    const wanted = ['strict-transport-security', 'content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy'];
    const present = {};
    wanted.forEach((h) => { present[h] = r.headers.get(h) || null; });
    const missing = wanted.filter((h) => !present[h]);
    return res.status(200).json({
      success: true,
      action: netAction,
      result: present,
      report: JSON.stringify(present, null, 2),
      summary: missing.length ? `Missing ${missing.length} recommended header(s): ${missing.join(', ')}.` : 'All key security headers present.',
    });
  }

  if (netAction === 'vulnerability_scan') {
    const url = target.startsWith('http') ? target : `https://${host}`;
    const r = await fetch(url, { redirect: 'follow' });
    const server = r.headers.get('server');
    const poweredBy = r.headers.get('x-powered-by');
    return res.status(200).json({
      success: true,
      action: netAction,
      result: { server, poweredBy, status: r.status },
      report: `Server: ${server || 'hidden'}\nX-Powered-By: ${poweredBy || 'hidden'}\nStatus: ${r.status}`,
      summary: 'Header-level exposure check complete — this is not a full vulnerability scanner.',
    });
  }

  return res.status(200).json({ success: false, error: `Unknown action: ${netAction}` });
}

async function handleScanCodebase(payload, res) {
  if (!isConfigured()) {
    return res.status(200).json({ success: false, error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server.' });
  }
  const branch = process.env.GITHUB_BRANCH || 'main';
  const branchRef = await ghFetch(`/git/ref/heads/${branch}`);
  const tree = await ghFetch(`/git/trees/${branchRef.object.sha}?recursive=1`);
  const files = (tree.tree || []).filter((f) => f.type === 'blob' && /\.(js|jsx|ts|tsx)$/.test(f.path));
  const sample = files.slice(0, 25);

  const issues = [];
  for (const f of sample) {
    try {
      const blob = await ghFetch(`/git/blobs/${f.sha}`);
      const content = Buffer.from(blob.content, 'base64').toString('utf-8');
      if (/TODO|FIXME/.test(content)) {
        issues.push({ file: f.path, severity: 'low', description: 'Contains TODO/FIXME markers.' });
      }
      if (/console\.log\(/.test(content)) {
        issues.push({ file: f.path, severity: 'low', description: 'Contains console.log statements left in the code.' });
      }
    } catch {
      // unreadable blob — skip it, don't fail the whole scan
    }
  }

  return res.status(200).json({
    success: true,
    scan_result: { issues, files_scanned: sample.length, total_files: files.length },
    metadata: { total_files: files.length },
  });
}

async function handleGitHubFetch(payload, res) {
  if (!isConfigured()) {
    return res.status(200).json({ success: false, error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server.' });
  }
  const { message = '', mode = 'auto' } = payload;

  if (mode === 'get_readme' || /readme/i.test(message)) {
    const content = await getReadme();
    return res.status(200).json({ success: true, mode: 'get_readme', response: content });
  }

  const pathMatch = message.match(/[\w./-]+\.\w+/);
  if (mode === 'get_file' || pathMatch) {
    const path = (pathMatch ? pathMatch[0] : '').replace(/^\/+/, '');
    if (!path) return res.status(200).json({ success: false, error: 'Could not identify a file path in the request.' });
    const { content } = await getFileContent(path);
    return res.status(200).json({ success: true, mode: 'get_file', response: content });
  }

  return res.status(200).json({ success: false, error: 'Say a filename or "readme" so I know what to fetch.' });
}

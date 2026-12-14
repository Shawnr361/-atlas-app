import { requireOwner } from './_lib/gate.js';
import { llm } from './_lib/llm.js';
import { ghFetch, isConfigured, getFileContent, getReadme } from './_lib/github.js';
import dns from 'node:dns/promises';
import net from 'node:net';
import { crawl, webLookup, safeFetch, htmlToText, pageTitle } from './_lib/web.js';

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
  if (!requireOwner(req, res)) return;
  
  const { action, ...payload } = req.body || {};

  try {
    switch (action) {
      case 'research':
        return await handleResearch(payload, res);
      case 'crawl':
        return await handleCrawl(payload, res);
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

// Research with real sources: free lookups (Wikipedia + DuckDuckGo instant
// answers), reads the top pages, then answers with numbered sources.
async function handleResearch(payload, res) {
  const query = String(payload.query || '').slice(0, 500);
  if (!query) return res.status(200).json({ success: false, error: 'query is required.' });
  const topic = query
    .replace(/\b(please|can you|could you|research|find out|look up|search for|search|tell me|about|what do you know about|the latest on|latest|news on)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim() || query;

  const hits = await webLookup(topic, { limit: 4 });
  const pages = await Promise.all(hits.filter((h) => h.url).slice(0, 3).map(async (h) => {
    try {
      const r = await safeFetch(h.url, { timeoutMs: 7000 });
      return { ...h, text: r.ok ? htmlToText(r.body, 3000) : h.snippet };
    } catch { return { ...h, text: h.snippet }; }
  }));
  const extra = hits.filter((h) => !pages.find((p) => p.url === h.url));
  const sources = [...pages, ...extra].slice(0, 5);

  const context = sources.length
    ? sources.map((s, i) => `[${i + 1}] ${s.title} (${s.url || 'no link'})\n${(s.text || s.snippet || '').slice(0, 3000)}`).join('\n\n')
    : 'No sources were found.';
  const response = await llm([
    { role: 'system', content: "You are ATLAS's research assistant. Answer the question using the numbered sources below, citing them like [1]. If the sources don't cover it, say so plainly and give only what you are confident about, marked as from your own knowledge. Keep it clear and conversational.\n\nSOURCES:\n" + context },
    { role: 'user', content: query },
  ], { budgetMs: 35000 });
  return res.status(200).json({
    success: true,
    response,
    sources: sources.map(({ title, url }) => ({ title, url })),
  });
}

// Crawls a website the user names (same site only) and answers about it.
async function handleCrawl(payload, res) {
  const url = String(payload.url || '');
  const question = String(payload.question || '').slice(0, 500);
  const maxPages = Math.min(10, Math.max(1, Number(payload.maxPages) || 6));
  if (!url) return res.status(200).json({ success: false, error: 'url is required.' });
  const pages = await crawl(url, { maxPages, budgetMs: 22000 });
  if (!pages.length) return res.status(200).json({ success: false, error: `I couldn't read ${url}. The site may block automated visitors or need a sign-in.` });
  let summary = '';
  try {
    summary = await llm([
      { role: 'system', content: 'You are ATLAS. You crawled the website pages below. Answer the user from these pages only, citing pages like [1]. If the pages are empty or blocked, say so.\n\n' +
        pages.map((p, i) => `[${i + 1}] ${p.title} (${p.url})\n${p.text}`).join('\n\n').slice(0, 24000) },
      { role: 'user', content: question || `Summarise what this website is about and the key information on it.` },
    ], { budgetMs: 30000 });
  } catch (e) {
    summary = `I read ${pages.length} page(s) but couldn't summarise them just now: ${e.message}`;
  }
  return res.status(200).json({
    success: true,
    response: summary,
    pages: pages.map(({ url: u, title, text }) => ({ url: u, title, chars: text.length })),
  });
}

async function handleNetRecon(payload, res) {
  const { action: netAction, target } = payload;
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
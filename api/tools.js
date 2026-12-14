import { requireOwner } from './_lib/gate.js';
import { llm } from './_lib/llm.js';
import { ghFetch, isConfigured, getFileContent, getReadme } from './_lib/github.js';
import dns from 'node:dns/promises';
import net from 'node:net';
import { crawl, webLookup, webSearch, newsLookup, isNewsQuery, keyedSearch, safeFetch, htmlToText, pageTitle } from './_lib/web.js';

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
      case 'web-context': {
        const q = String(payload.query || '').slice(0, 500);
        if (!q) return res.status(200).json({ success: false, error: 'query is required.' });
        const { sources, wantsNews } = await gatherSources(q, payload.mode);
        return res.status(200).json({
          success: true,
          now: lagosNow(),
          news: wantsNews,
          context: sourcesText(sources),
          sources: sources.map(({ title, url, source, published }) => ({ title, url, source, published })),
        });
      }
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

// Research with real sources, no account needed. News and "latest" questions
// read Google News and Bing News RSS (or the top-story feeds), newest first;
// other questions use Wikipedia, DuckDuckGo and a web search. It reads the top
// pages, then answers with today's date and numbered sources.
function lagosNow() {
  return new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function readPages(items, n) {
  return Promise.all(items.slice(0, n).map(async (h) => {
    // Google News links are script redirects; their headline and snippet are what we have.
    if (!h.url || /news\.google\.com/.test(h.url)) return { ...h, text: h.snippet };
    try {
      const r = await safeFetch(h.url, { timeoutMs: 6000, maxBytes: 900_000 });
      const text = r.ok ? htmlToText(r.body, 2500) : '';
      return { ...h, text: text.length > 200 ? text : h.snippet };
    } catch { return { ...h, text: h.snippet }; }
  }));
}

async function gatherSources(query, mode) {
  const wantsNews = mode === 'news' || isNewsQuery(query);
  const topic = query
    .replace(/\b(please|can you|could you|atlas|research|find out|look up|search for|search the web for|search|tell me|give me|show me|about|what do you know about|what'?s|what is|the latest on|latest|recent|news on|news about|news|headlines|today'?s?|today|right now|currently|current|happening|going on|update on|updates on|in the)\b/gi, ' ')
    .replace(/[?!.]+/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/^(the|on|of|for|in)\s+/i, '');

  let sources = [];
  // The owner's own search key (Google results through Serper, Google's own API,
  // Brave or Tavily) goes first when one is set in Vercel.
  const keyed = await keyedSearch(topic || query, { limit: 6, news: wantsNews });
  if (keyed.length) {
    sources = [...(await readPages(keyed, 3)), ...keyed.slice(3)];
  }
  if (wantsNews && sources.length < 4) {
    const news = await newsLookup(topic, { limit: 8 });
    const read = await readPages(news.filter((n) => !/news\.google\.com/.test(n.url)), 3);
    sources = [...sources, ...read, ...news.filter((n) => !read.find((r) => r.url === n.url))].slice(0, 8);
  }
  if (sources.length < 3) {
    const [hits, web] = await Promise.all([webLookup(topic || query, { limit: 3 }), webSearch(topic || query, { limit: 5 })]);
    const merged = [...web, ...hits].filter((h, i, a) => h.url && a.findIndex((x) => x.url === h.url) === i);
    sources = [...sources, ...(await readPages(merged, 3)), ...merged.slice(3)].slice(0, 8);
  }

  return { sources, wantsNews };
}

function sourcesText(sources) {
  return sources.length
    ? sources.map((s, i) => `[${i + 1}] ${s.title}${s.source ? ` | ${s.source}` : ''}${s.published ? ` | published ${s.published}` : ''} (${s.url || 'no link'})\n${(s.text || s.snippet || '').slice(0, 2500)}`).join('\n\n')
    : 'No sources were found.';
}

async function handleResearch(payload, res) {
  const query = String(payload.query || '').slice(0, 500);
  if (!query) return res.status(200).json({ success: false, error: 'query is required.' });
  const { sources, wantsNews } = await gatherSources(query, payload.mode);
  const context = sourcesText(sources);
  const response = await llm([
    { role: 'system', content: `You are ATLAS's research assistant. Right now it is ${lagosNow()} Nigeria time (WAT). Answer using the numbered sources below, citing them like [1], and say how recent the news is using the published dates. Prefer the newest sources. If the sources don't cover the question, say so plainly, and mark anything from your own knowledge as possibly out of date. Keep it clear and conversational.\n\nSOURCES:\n` + context },
    { role: 'user', content: query },
  ], { budgetMs: 32000 });
  return res.status(200).json({
    success: true,
    response,
    news: wantsNews,
    sources: sources.map(({ title, url, source, published }) => ({ title, url, source, published })),
  });
}

// Crawls a website the user names (same site only) and answers about it.
async function handleCrawl(payload, res) {
  const url = String(payload.url || '');
  const question = String(payload.question || '').slice(0, 500);
  const maxPages = Math.min(10, Math.max(1, Number(payload.maxPages) || 6));
  if (!url) return res.status(200).json({ success: false, error: 'url is required.' });
  const pages = await crawl(url, { maxPages, budgetMs: 22000 });
  if (!pages.length) return res.status(200).json({ success: false, sign_in: pages.signIn || null, error: pages.signIn ? `${url} wants you to sign in before I can read it.` : `I couldn't read ${url}. The site may block automated visitors or need a sign-in.` });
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
    sign_in: pages.signIn || null,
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
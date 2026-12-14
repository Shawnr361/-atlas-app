// Safe web fetching for ATLAS: its built-in browser, crawler and research.
// Only public http(s) sites are allowed — never localhost or private network
// addresses — and every fetch has a time and size limit.
import dns from 'node:dns/promises';
import net from 'node:net';

const UA = 'Mozilla/5.0 (compatible; ATLAS-Browser/1.0)';

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

export async function assertPublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('That is not a valid web address.'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Only http and https sites can be opened.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (/^localhost$/i.test(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private addresses cannot be opened.');
  }
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error(`Could not find the site ${host}.`);
  if (addrs.some((a) => isPrivateIp(a.address))) throw new Error('Private addresses cannot be opened.');
  return u;
}

/** Fetches a public page, following up to 5 redirects and checking each hop. */
export async function safeFetch(raw, { timeoutMs = 9000, maxBytes = 1_500_000, accept } = {}) {
  let url = (await assertPublicUrl(raw)).toString();
  for (let hop = 0; hop < 6; hop++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let r;
    try {
      r = await fetch(url, {
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'User-Agent': UA, Accept: accept || 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8' },
      });
    } finally {
      clearTimeout(timer);
    }
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      url = (await assertPublicUrl(new URL(r.headers.get('location'), url).toString())).toString();
      continue;
    }
    const type = r.headers.get('content-type') || '';
    const buf = new Uint8Array(await r.arrayBuffer());
    const body = new TextDecoder('utf-8', { fatal: false }).decode(buf.slice(0, maxBytes));
    return { url, status: r.status, ok: r.ok, type, body };
  }
  throw new Error('Too many redirects.');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
function decode(s) {
  return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function pageTitle(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decode(m[1]).replace(/\s+/g, ' ').trim().slice(0, 200) : '';
}

export function htmlToText(html, max = 6000) {
  const text = decode(
    html
      .replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
  return text.slice(0, max);
}

export function pageLinks(html, base) {
  const out = new Set();
  const re = /<a\s[^>]*href\s*=\s*["']([^"'#]+)/gi;
  let m;
  while ((m = re.exec(html)) && out.size < 300) {
    try {
      const u = new URL(decode(m[1]), base);
      if (u.protocol === 'http:' || u.protocol === 'https:') { u.hash = ''; out.add(u.toString()); }
    } catch {}
  }
  return [...out];
}

/**
 * Crawls from a start page, staying on the same site, up to maxPages pages
 * and within the time budget. Returns [{ url, title, text }].
 */
export async function crawl(startUrl, { maxPages = 6, budgetMs = 30000, perPageChars = 3500 } = {}) {
  const start = await assertPublicUrl(startUrl);
  const deadline = Date.now() + budgetMs;
  const queue = [start.toString()];
  const seen = new Set(queue);
  const pages = [];
  while (queue.length && pages.length < maxPages && Date.now() < deadline) {
    const batch = queue.splice(0, 3);
    const results = await Promise.all(batch.map(async (u) => {
      try {
        const r = await safeFetch(u, { timeoutMs: Math.min(8000, Math.max(1000, deadline - Date.now())) });
        if (!r.ok || !/html|text/i.test(r.type)) return null;
        return { url: r.url, html: r.body };
      } catch { return null; }
    }));
    for (const r of results) {
      if (!r || pages.length >= maxPages) continue;
      pages.push({ url: r.url, title: pageTitle(r.html), text: htmlToText(r.html, perPageChars) });
      for (const link of pageLinks(r.html, r.url)) {
        if (seen.has(link)) continue;
        try {
          if (new URL(link).hostname !== start.hostname) continue;
        } catch { continue; }
        if (/\.(png|jpe?g|gif|webp|svg|pdf|zip|mp4|mp3|css|js)(\?|$)/i.test(link)) continue;
        seen.add(link);
        queue.push(link);
      }
    }
  }
  return pages;
}

/**
 * Free web lookup with no key: Wikipedia search plus DuckDuckGo instant
 * answers. Returns [{ title, url, snippet }].
 */
export async function webLookup(query, { limit = 5 } = {}) {
  const q = encodeURIComponent(query.slice(0, 200));
  const results = [];
  const tasks = [
    safeFetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=${limit}&format=json&origin=*`, { accept: 'application/json' })
      .then((r) => {
        const data = JSON.parse(r.body);
        for (const s of data?.query?.search || []) {
          results.push({
            title: s.title,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}`,
            snippet: htmlToText(s.snippet || '', 300),
            source: 'wikipedia',
          });
        }
      }).catch(() => {}),
    safeFetch(`https://api.duckduckgo.com/?q=${q}&format=json&no_html=1&skip_disambig=1`, { accept: 'application/json' })
      .then((r) => {
        const d = JSON.parse(r.body);
        if (d.AbstractText) results.unshift({ title: d.Heading || query, url: d.AbstractURL, snippet: d.AbstractText, source: 'duckduckgo' });
        if (d.Answer) results.unshift({ title: 'Instant answer', url: d.AbstractURL || '', snippet: String(d.Answer), source: 'duckduckgo' });
      }).catch(() => {}),
  ];
  await Promise.all(tasks);
  return results.slice(0, limit + 2);
}

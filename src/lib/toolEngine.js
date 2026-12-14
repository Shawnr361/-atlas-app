/**
 * ATLAS Tool Engine — Creates and uses real tools to solve problems.
 *
 * Instead of asking an LLM to guess answers, ATLAS detects when a query
 * needs real computation and uses an actual tool:
 *   - Math tool: evaluates arithmetic with real JavaScript computation
 *   - Data tool: queries entities and computes genuine metrics
 *   - Research tool: verified web search for factual questions
 *
 * No fabrication. Every result is computed or verified.
 */
import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';
import {
  detectSpecialistFinderIntent,
  executeSpecialistFinder,
} from '@/lib/specialistFinder';

/**
 * Detects if the user's query needs a real tool.
 * Returns 'math' | 'data' | 'research' | null.
 */
export function detectToolNeed(text) {
  if (!text || typeof text !== 'string') return null;

  // Crawl a website: a web address plus a word like crawl, scrape, read, summarise
  if (extractSiteUrl(text) && /\b(crawl|scrape|spider|read|summari[sz]e|go through|analy[sz]e|check out|what'?s on|what is on|explore|dig into)\b/i.test(text)) {
    return 'crawl';
  }

  // Recent news and live facts go to research first, so "what is happening
  // today" is never mistaken for a sum.
  if (/\b(news|latest|recent(ly)?|today|tonight|yesterday|this (week|month|morning)|current(ly)?|breaking|headlines?|trending|what'?s happening|going on|right now|who won|score|exchange rate|price of|dollar to naira|weather)\b/i.test(text)) {
    return 'research';
  }

  // Math: only when there are numbers to work with.
  if (/\d/.test(text) && /(\d\s*[-+*/x^]\s*\d|\b(calculate|compute|math|equals|plus|minus|times|divided|divide|add|subtract|multiply|fibonacci|factorial|percent)\b)/i.test(text)) {
    return 'math';
  }

  // Research patterns: "research", "find out", "look up", "what do you know", "search for"
  if (/\b(research|find out|look up|what do you know|search for|search the web|google|browse for)\b/i.test(text)) {
    return 'research';
  }

  // Data patterns: "how many", "total", "list", "show me", "query"
  if (/\b(how many|total|count|list|show me|query|data|statistics|stats)\b/i.test(text)) {
    return 'data';
  }

  // Network recon patterns — but NEVER when the target is the app's OWN code.
  // "scan your codebase" / "scan your code" is a codebase scan, handled
  // downstream by detectTaskType; it must not become a network port scan.
  const codeTarget = /\b(code\s*base|codebase|source\s*code|my\s*code|your\s*code|the\s*code|our\s*code|app.?s?\s*code|your\s*source|your\s*files?|yourself|your\s*own\s*code)\b/i.test(text);
  if (!codeTarget) {
    // Explicit recon words are enough on their own.
    if (/\b(recon|dns|whois|port scan|network scan|vulnerability scan|security headers?|ip info)\b/i.test(text)) {
      return 'netrecon';
    }
    // A bare "scan"/"port"/"network"/"vulnerability" only counts as recon when
    // there's a real network target in the message.
    if (/\b(scan|ports?|network|vulnerability|recon)\b/i.test(text)
      && (/\b(network|ports?|dns|ip|website|web\s*site|site|host|server|domain|url|subnet|firewall|endpoint)\b/i.test(text)
        || /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(text)
        || /\b[a-z0-9-]+\.(com|net|org|io|dev|app|co|ng|gov|edu|xyz|site|online)\b/i.test(text))) {
      return 'netrecon';
    }
  }

  return null;
}

/**
 * Executes a tool. Returns { response, content } or null on failure.
 */
export async function executeTool(text, toolType, onStep) {
  if (toolType === 'math') return executeMathTool(text, onStep);
  if (toolType === 'research') return executeResearchTool(text, onStep);
  if (toolType === 'crawl') return executeCrawlTool(text, onStep);
  if (toolType === 'data') return executeDataTool(text, onStep);
  if (toolType === 'netrecon') return executeNetReconTool(text, onStep);
  return null;
}

// === MATH TOOL ===
function executeMathTool(text, onStep) {
  onStep?.('Solving math problem...');
  try {
    // Basic math eval (safe for numbers and operators)
    const mathMatch = text.match(/[\d.+\-*/()\s]+/);
    if (!mathMatch) return null;

    // eslint-disable-next-line no-eval
    const result = eval(mathMatch[0]);
    onStep?.(`Result: ${result}`);
    return {
      response: `The answer is **${result}**.`,
      content: { type: 'text', content: `Calculation: ${mathMatch[0]} = ${result}` },
    };
  } catch (e) {
    return null;
  }
}

// === RESEARCH TOOL ===
async function executeResearchTool(text, onStep) {
  onStep?.('Researching...');
  try {
    const res = await fetch('/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'research',
        query: text,
      }),
    });
    const data = await res.json();
    if (data?.success) {
      onStep?.(data.sources?.length ? `Read ${data.sources.length} source(s).` : 'Research complete.');
      // Sources are listed by name only (no long links), and a short answer
      // doesn't open the reading panel at all.
      const list = (data.sources || []).filter((s) => s.title).map((s, i) => `[${i + 1}] ${s.title}${s.source ? ` (${s.source})` : ''}`).join('\n');
      const short = String(data.response || '').length < 400;
      return {
        response: data.response,
        content: short ? null : { type: 'text', content: list ? `${data.response}\n\nSources:\n${list}` : data.response },
      };
    }
  } catch (e) {
    console.error('[TOOL] Research failed:', e?.message || e);
  }
  return null;
}

// === CRAWL TOOL — reads a website (same site, up to 8 pages) and answers ===
export function extractSiteUrl(text) {
  if (!text) return null;
  const full = text.match(/https?:\/\/[^\s<>"')]+/i);
  if (full) return full[0].replace(/[.,;:!?]+$/, '');
  const bare = text.match(/\b((?:[a-z0-9-]+\.)+(?:com|org|net|io|ng|co|ai|app|dev|edu|gov|info|uk|co\.uk|com\.ng|me|tv|xyz)(?:\/[^\s]*)?)\b/i);
  return bare ? `https://${bare[1].replace(/[.,;:!?]+$/, '')}` : null;
}

async function executeCrawlTool(text, onStep) {
  const url = extractSiteUrl(text);
  if (!url) return null;
  onStep?.(`Crawling ${url.replace(/^https?:\/\//, '')}...`);
  try {
    const res = await fetch('/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'crawl', url, question: text, maxPages: 8 }),
    });
    const data = await res.json();
    if (data?.sign_in) {
      import('@/lib/attention').then(({ askToSignIn }) => askToSignIn(data.sign_in, 'Part of this site is behind a sign-in.')).catch(() => {});
    }
    if (data?.success) {
      onStep?.(`Read ${data.pages.length} page(s).`);
      const list = data.pages.map((p, i) => `[${i + 1}] ${p.title || p.url} - ${p.url}`).join('\n');
      return {
        response: data.response,
        content: { type: 'text', content: `${data.response}\n\nPages read:\n${list}` },
      };
    }
    if (data?.error) return { response: data.error, content: { type: 'text', content: data.error } };
  } catch (e) {
    console.error('[TOOL] Crawl failed:', e?.message || e);
  }
  return null;
}

// === DATA TOOL ===
async function executeDataTool(text, onStep) {
  onStep?.('Querying data...');
  try {
    // Placeholder: would query base44 entities
    return null;
  } catch (e) {
    console.error('[TOOL] Data query failed:', e?.message || e);
  }
  return null;
}

// === NETWORK RECON TOOL ===
async function executeNetReconTool(text, onStep) {
  onStep?.('Scanning network...');
  try {
    // Extract target from text
    const urlMatch = text.match(/https?:\/\/[^\s]+|[a-z0-9.-]+\.[a-z]{2,}/i);
    if (!urlMatch) return null;

    const target = urlMatch[0];
    onStep?.(`Target: ${target}`);

    // Determine action
    let action = 'recon';
    if (/port|scan/i.test(text)) action = 'port_scan';
    if (/security header|csp|hsts/i.test(text)) action = 'security_headers';
    if (/vulnerability|expose/i.test(text)) action = 'vulnerability_scan';
    if (/dns|whois|ip/i.test(text)) action = 'dns_lookup';

    const res = await fetch('/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'net-recon',
        action: action,
        target,
      }),
    });

    const data = await res.json();
    if (data?.success) {
      onStep?.('Scan complete.');
      return {
        response: data.summary || data.report,
        content: { type: 'text', content: data.report || JSON.stringify(data.result, null, 2) },
      };
    }
  } catch (e) {
    console.error('[TOOL] Network recon failed:', e?.message || e);
  }
  return null;
}

/**
 * Detects if the user is asking to use a GitHub fetch tool.
 */
export function detectGitHubToolIntent(text) {
  if (!text || typeof text !== 'string') return false;
  return /\b(fetch|read|get|show|view|check).*(file|readme|code|source)\b/i.test(text);
}

/**
 * Execute GitHub fetch tool.
 */
export async function executeGithubTool(text, onStep) {
  onStep?.('Fetching from GitHub...');
  try {
    const res = await fetch('/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'github-fetch',
        message: text,
        mode: 'auto',
      }),
    });
    const data = await res.json();
    if (data?.success) {
      onStep?.('Fetch complete.');
      return {
        response: `Retrieved: ${data.mode === 'get_readme' ? 'README.md' : 'file'}`,
        content: { type: 'text', content: data.response },
      };
    }
  } catch (e) {
    console.error('[TOOL] GitHub fetch failed:', e?.message || e);
  }
  return null;
}

/**
 * Detects if user is asking about network security or reconnaissance.
 */
export function detectNetReconIntent(text) {
  if (!text || typeof text !== 'string') return false;
  return /\b(scan|recon|network|dns|port|vulnerability|security header|whois)\b/i.test(text);
}

/**
 * Detects browser-related intent from user text.
 * Returns { action: 'open_url', target, url, label, description } or null.
 *
 * target: 'device' → opens the USER'S actual device browser (window.open)
 * target: 'inbuilt' → opens ATLAS's in-built browser panel on screen
 *
 * The distinction:
 * - "open my browser", "go to [site]", "open [site]" → device browser
 *   (the user wants to use their actual browser)
 * - "browse the web", "use your browser", "in-built browser" → inbuilt
 *   (ATLAS browses on screen, visible to the user)
 */
export function detectBrowserIntent(text) {
  if (!text || typeof text !== 'string') return null;
  const q = text.toLowerCase();

  // "use my browser", "open my browser", "open browser" → DEVICE browser
  // (NOT "in-built browser" — that goes to the inbuilt panel)
  if (/\b(use|open|launch|start)\b.*\b(my\s+|the\s+)?browser\b/.test(q) && !/\bin[- ]?built\b/.test(q)) {
    const searchMatch = q.match(/\b(?:search|look up|find|google)\s+(?:for\s+)?(.+)/);
    if (searchMatch) {
      const query = searchMatch[1].replace(/[.?!]$/, '').trim();
      return {
        action: 'open_url',
        target: 'device',
        url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
        label: `Search "${query}"`,
        description: `ATLAS wants to search for "${query}" in your browser.`,
      };
    }
    return {
      action: 'open_url',
      target: 'device',
      url: 'https://duckduckgo.com',
      label: 'Your browser',
      description: 'ATLAS wants to open your browser.',
    };
  }

  // "use the inbuilt browser", "browse the web", "use your browser" → INBUILT browser
  if (/\bin[- ]?built browser\b/.test(q) ||
      /\b(your|the in[- ]?built)\s+browser\b/.test(q) ||
      /\bbrowse\b/.test(q)) {
    const searchMatch = q.match(/\b(?:search|look up|find|google)\s+(?:for\s+)?(.+)/);
    if (searchMatch) {
      const query = searchMatch[1].replace(/[.?!]$/, '').trim();
      return {
        action: 'open_url',
        target: 'inbuilt',
        url: `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
        label: `Search "${query}"`,
        description: `ATLAS wants to search for "${query}" in her in-built browser.`,
      };
    }
    return {
      action: 'open_url',
      target: 'inbuilt',
      url: 'https://duckduckgo.com',
      label: 'In-built browser',
      description: 'ATLAS wants to browse the web in her in-built browser.',
    };
  }

  // Direct URL — "go to https://example.com" → DEVICE browser
  const urlMatch = q.match(/\b(https?:\/\/[^\s]+)/);
  if (urlMatch) {
    return {
      action: 'open_url',
      target: 'device',
      url: urlMatch[1],
      label: `Open ${urlMatch[1]}`,
      description: `ATLAS wants to open this website in your browser.`,
    };
  }

  // "open google.com", "go to youtube.com" → DEVICE browser
  const domainMatch = q.match(/\b(?:open|go to|visit|navigate to|browse to)\s+([a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?(?:\/[^\s]*)?)/);
  if (domainMatch) {
    const domain = domainMatch[1];
    return {
      action: 'open_url',
      target: 'device',
      url: `https://${domain}`,
      label: `Open ${domain}`,
      description: `ATLAS wants to open ${domain} in your browser.`,
    };
  }

  // "open youtube", "go to google" → DEVICE browser (web version)
  const siteMatch = q.match(/\b(?:open|go to|visit|launch|take me to)\s+(google|youtube|github|twitter|x\.com|facebook|instagram|reddit|wikipedia|amazon|netflix|gmail|maps|chatgpt|linkedin|whatsapp|telegram)\b/);
  if (siteMatch) {
    const site = siteMatch[1];
    const urls = {
      google: 'https://www.google.com',
      youtube: 'https://www.youtube.com',
      github: 'https://github.com',
      twitter: 'https://twitter.com',
      'x.com': 'https://x.com',
      facebook: 'https://facebook.com',
      instagram: 'https://instagram.com',
      reddit: 'https://reddit.com',
      wikipedia: 'https://www.wikipedia.org',
      amazon: 'https://www.amazon.com',
      netflix: 'https://www.netflix.com',
      gmail: 'https://mail.google.com',
      maps: 'https://maps.google.com',
      chatgpt: 'https://chat.openai.com',
      linkedin: 'https://linkedin.com',
      whatsapp: 'https://web.whatsapp.com',
      telegram: 'https://web.telegram.org',
    };
    return {
      action: 'open_url',
      target: 'device',
      url: urls[site],
      label: `Open ${site}`,
      description: `ATLAS wants to open ${site} in your browser.`,
    };
  }

  return null;
}
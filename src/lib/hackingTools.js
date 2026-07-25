/**
 * ATLAS Hacking Tools — crypto/encoding, network recon, and security audit.
 *
 * Detection + execution for three tool categories:
 *   1. Crypto & encoding: hash, base64, hex, URL encode/decode, JWT decode
 *   2. Network & recon: DNS lookup, IP info, port scan, HTTP headers (backend)
 *   3. Security audit: password strength, security headers, vulnerability scan
 *
 * Client-side tools run directly; network/recon calls the atlasNetRecon
 * backend function for server-side operations.
 */
import { base44 } from '@/api/base44Client';

// === DETECTION ===
export function detectHackingTool(text) {
  const q = text.toLowerCase().trim();

  // === CRYPTO & ENCODING ===
  if (/\b(hash|sha256|sha-256|sha1|sha-1|sha512|sha-512|md5)\b/.test(q) && /\b(of|for|this|string|text|password)\b/.test(q)) return 'crypto';
  if (/\b(base64|base\s*64)\b/.test(q) && /\b(encode|decode|of|for)\b/.test(q)) return 'crypto';
  if (/\b(hex(?:adecimal)?\s+(?:encode|decode)|encode\s+hex|decode\s+hex)\b/.test(q)) return 'crypto';
  if (/\b(url\s+(?:encode|decode)|encode\s+url|decode\s+url)\b/.test(q)) return 'crypto';
  if (/\b(decode\s+jwt|jwt\s+decode|parse\s+jwt|read\s+jwt)\b/.test(q)) return 'crypto';

  // === NETWORK & RECON ===
  if (/\b(dns\s+(?:lookup|query|resolve)|lookup\s+dns|resolve\s+dns)\b/.test(q)) return 'recon';
  if (/\b(ip\s+(?:info|address|lookup|details)|what.?s?\s+(?:my|the)\s+ip|ip\s+of)\b/.test(q)) return 'recon';
  if (/\b(port\s+scan|scan\s+ports|scan\s+.*\bports?\b|open\s+ports)\b/.test(q)) return 'recon';
  if (/\b(http\s+headers?|response\s+headers?|check\s+headers?|inspect\s+headers?|header\s+check)\b/.test(q)) return 'recon';
  if (/\b(whois|domain\s+(?:info|lookup|whois))\b/.test(q)) return 'recon';

  // === SECURITY AUDIT ===
  if (/\b(password\s+strength|check\s+password|strong\s+is\s+(?:my|this)\s+password|password\s+(?:check|audit|score))\b/.test(q)) return 'security';
  if (/\b(security\s+headers?|check\s+security\s+headers?|audit\s+security\s+headers?)\b/.test(q)) return 'security';
  if (/\b(vulnerability\s+scan|vuln\s+scan|security\s+scan|scan\s+for\s+(?:vuln|security))\b/.test(q)) return 'security';

  return null;
}

// === EXECUTION DISPATCHER ===
export async function executeHackingTool(text, toolType, onStep) {
  if (toolType === 'crypto') return await executeCryptoTool(text, onStep);
  if (toolType === 'recon') return await executeReconTool(text, onStep);
  if (toolType === 'security') return await executeSecurityTool(text, onStep);
  return null;
}

// === CRYPTO & ENCODING TOOL (client-side) ===
async function executeCryptoTool(text, onStep) {
  onStep('Analyzing crypto request...');
  const q = text.toLowerCase();

  // --- HASH ---
  if (/\b(hash|sha256|sha-256|sha1|sha-1|sha512|sha-512|md5)\b/.test(q)) {
    const algorithm = q.match(/(sha512|sha-512|sha256|sha-256|sha1|sha-1|md5)/)?.[1] || 'sha256';
    const input = extractQuotedOrAfter(text, /\b(?:of|for|this|string|text|password)\b/) || text;
    onStep(`Hashing with ${algorithm.toUpperCase()}...`);

    let hashResult = null;
    if (algorithm.startsWith('sha')) {
      const algo = algorithm.replace('-', '').toUpperCase();
      const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(input));
      hashResult = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } else if (algorithm === 'md5') {
      hashResult = md5Hash(input);
    }

    if (hashResult) {
      const report = `=== HASH RESULT ===\nAlgorithm: ${algorithm.toUpperCase()}\nInput: ${input.substring(0, 100)}${input.length > 100 ? '...' : ''}\nHash: ${hashResult}\nLength: ${hashResult.length} hex chars (${hashResult.length * 4} bits)`;
      return {
        response: `Hashed your input with ${algorithm.toUpperCase()}. The hash is ${hashResult.substring(0, 32)}${hashResult.length > 32 ? '...' : ''} — full result is on screen.`,
        content: { type: 'text', content: report, caption: `${algorithm.toUpperCase()} Hash` },
      };
    }
  }

  // --- BASE64 ---
  if (/\bbase64\b/.test(q)) {
    const isDecode = /\bdecode\b/.test(q);
    const input = extractQuotedOrAfter(text, /\b(?:of|for|this|string|text)\b/) || text.replace(/.*base\s*64/i, '').trim();
    onStep(`${isDecode ? 'Decoding' : 'Encoding'} base64...`);
    try {
      const result = isDecode
        ? atob(input)
        : btoa(input);
      const report = `=== BASE64 ${isDecode ? 'DECODE' : 'ENCODE'} ===\nInput: ${input.substring(0, 100)}${input.length > 100 ? '...' : ''}\nOutput: ${result.substring(0, 200)}${result.length > 200 ? '...' : ''}`;
      return {
        response: `${isDecode ? 'Decoded' : 'Encoded'} your base64${isDecode ? ' — the plaintext is on screen' : ' — the encoded string is on screen'}.`,
        content: { type: 'text', content: report, caption: `Base64 ${isDecode ? 'Decode' : 'Encode'}` },
      };
    } catch (e) {
      return { response: `I couldn't ${isDecode ? 'decode' : 'encode'} that base64 — the input may be malformed.` };
    }
  }

  // --- HEX ---
  if (/\bhex/i.test(q)) {
    const isDecode = /\bdecode\b/.test(q);
    const input = extractQuotedOrAfter(text, /\b(?:of|for|this|string|text)\b/) || text.replace(/.*hex/i, '').trim();
    onStep(`${isDecode ? 'Decoding' : 'Encoding'} hex...`);
    try {
      let result;
      if (isDecode) {
        const cleaned = input.replace(/\s+/g, '').replace(/0x/gi, '');
        result = cleaned.match(/.{1,2}/g).map(b => String.fromCharCode(parseInt(b, 16))).join('');
      } else {
        result = Array.from(input).map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join(' ');
      }
      const report = `=== HEX ${isDecode ? 'DECODE' : 'ENCODE'} ===\nInput: ${input.substring(0, 100)}\nOutput: ${result.substring(0, 200)}`;
      return {
        response: `${isDecode ? 'Decoded' : 'Encoded'} hex — the result is on screen.`,
        content: { type: 'text', content: report, caption: `Hex ${isDecode ? 'Decode' : 'Encode'}` },
      };
    } catch (e) {
      return { response: `I couldn't ${isDecode ? 'decode' : 'encode'} that hex — the input may be malformed.` };
    }
  }

  // --- URL ENCODE/DECODE ---
  if (/\burl\s+(?:encode|decode)/.test(q) || /\b(encode|decode)\s+url\b/.test(q)) {
    const isDecode = /\bdecode\b/.test(q);
    const input = extractQuotedOrAfter(text, /\b(?:of|for|this|string|text)\b/) || text.replace(/.*url/i, '').trim();
    onStep(`${isDecode ? 'Decoding' : 'Encoding'} URL...`);
    const result = isDecode ? decodeURIComponent(input) : encodeURIComponent(input);
    const report = `=== URL ${isDecode ? 'DECODE' : 'ENCODE'} ===\nInput: ${input.substring(0, 100)}\nOutput: ${result.substring(0, 200)}`;
    return {
      response: `${isDecode ? 'Decoded' : 'Encoded'} your URL — the result is on screen.`,
      content: { type: 'text', content: report, caption: `URL ${isDecode ? 'Decode' : 'Encode'}` },
    };
  }

  // --- JWT DECODE ---
  if (/\bjwt\b/.test(q)) {
    const input = extractQuotedOrAfter(text, /\b(?:jwt|token)\b/) || text.replace(/.*jwt/i, '').trim();
    onStep('Decoding JWT...');
    try {
      const parts = input.split('.');
      if (parts.length < 2) throw new Error('Invalid JWT format');
      const decodeB64 = (s) => {
        s = s.replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        return JSON.parse(atob(s));
      };
      const header = decodeB64(parts[0]);
      const payload = decodeB64(parts[1]);
      const report = `=== JWT DECODED ===\n\nHEADER:\n${JSON.stringify(header, null, 2)}\n\nPAYLOAD:\n${JSON.stringify(payload, null, 2)}${parts[2] ? '\n\nSignature: ' + parts[2].substring(0, 40) + '...' : '\n\nNo signature (unsecured)'}`;
      return {
        response: `Decoded your JWT — the header and payload are on screen.`,
        content: { type: 'text', content: report, caption: 'JWT Decoded' },
      };
    } catch (e) {
      return { response: `I couldn't decode that JWT — the format may be invalid.` };
    }
  }

  return null;
}

// === NETWORK & RECON TOOL (backend) ===
async function executeReconTool(text, onStep) {
  const q = text.toLowerCase();

  let action = 'auto';
  let target = null;

  if (/\bdns\b/.test(q)) action = 'dns';
  else if (/\bport\s+scan\b/.test(q)) action = 'port_scan';
  else if (/\bhttp\s+headers?|response\s+headers?|check\s+headers?/.test(q)) action = 'headers';
  else if (/\bwhois\b/.test(q)) action = 'whois';

  // Extract target — domain, IP, or URL
  target = extractDomainOrIP(text);
  if (!target) {
    return {
      response: "I need a domain name or IP address to run recon on. What's the target?",
      content: null,
    };
  }

  onStep(`Running ${action} on ${target}...`);

  try {
    const res = await base44.functions.invoke('atlasNetRecon', { action, target, user_request: text });
    const data = res.data;

    if (!data?.success) {
      return { response: `Recon failed — ${data?.error || 'unknown error'}.` };
    }

    onStep('Recon complete. Formatting report...');

    let report = `=== NETWORK RECON REPORT ===\nTarget: ${target}\nAction: ${data.action || action}\n\n`;
    report += data.report || JSON.stringify(data.result, null, 2);

    const spokenSummary = data.summary || `Recon complete on ${target} — full report is on screen.`;

    return {
      response: spokenSummary,
      content: { type: 'text', content: report, caption: `Recon: ${target}` },
    };
  } catch (e) {
    return { response: `Recon failed — ${e.message || 'connection error'}.` };
  }
}

// === SECURITY AUDIT TOOL ===
async function executeSecurityTool(text, onStep) {
  const q = text.toLowerCase();

  // --- PASSWORD STRENGTH (client-side) ---
  if (/\bpassword\b/.test(q) && !/\bsecurity\s+headers?\b/.test(q)) {
    const password = extractQuotedOrAfter(text, /\b(?:password|pass)\b/) || '';
    if (!password) {
      return { response: "I need a password to check. What's the password you want me to audit?" };
    }
    onStep('Analyzing password strength...');

    const audit = auditPassword(password);
    const report = `=== PASSWORD STRENGTH AUDIT ===\n\nPassword: ${'•'.repeat(password.length)} (${password.length} chars)\n\nScore: ${audit.score}/100 (${audit.rating})\n\n--- ANALYSIS ---\n${audit.checks.map(c => `${c.passed ? '✓' : '✗'} ${c.label}: ${c.detail}`).join('\n')}\n\n--- CRACK TIME ESTIMATE ---\n${audit.crackTime}\n\n--- RECOMMENDATIONS ---\n${audit.recommendations.map(r => `• ${r}`).join('\n') || 'No issues found — strong password.'}`;

    return {
      response: `Password audit complete — score ${audit.score}/100 (${audit.rating}). ${audit.recommendations.length > 0 ? `I found ${audit.recommendations.length} improvement${audit.recommendations.length !== 1 ? 's' : ''} — check the report on screen.` : 'That\'s a solid password.'}`,
      content: { type: 'text', content: report, caption: 'Password Audit' },
    };
  }

  // --- SECURITY HEADERS & VULN SCAN (backend) ---
  const target = extractDomainOrIP(text);
  if (!target) {
    return { response: "I need a domain or URL to scan. What's the target?" };
  }

  const action = /\bsecurity\s+headers?\b/.test(q) ? 'security_headers' : 'vuln_scan';
  onStep(`Running ${action === 'security_headers' ? 'security header audit' : 'vulnerability scan'} on ${target}...`);

  try {
    const res = await base44.functions.invoke('atlasNetRecon', { action, target, user_request: text });
    const data = res.data;

    if (!data?.success) {
      return { response: `Security audit failed — ${data?.error || 'unknown error'}.` };
    }

    onStep('Audit complete. Generating report...');

    const report = `=== ${action === 'security_headers' ? 'SECURITY HEADERS' : 'VULNERABILITY'} AUDIT ===\nTarget: ${target}\n\n${data.report || JSON.stringify(data.result, null, 2)}`;

    return {
      response: data.summary || `Security audit complete on ${target} — full report on screen.`,
      content: { type: 'text', content: report, caption: `Security Audit: ${target}` },
    };
  } catch (e) {
    return { response: `Security audit failed — ${e.message || 'connection error'}.` };
  }
}

// === HELPERS ===

function extractQuotedOrAfter(text, keyword) {
  // Try quoted strings first
  const quoted = text.match(/["'`]([^"'`]+)["'`]/);
  if (quoted) return quoted[1];

  // Try extracting after keyword
  const match = text.match(new RegExp(keyword.source + '\\s+(.+)', 'i'));
  if (match) return match[1].replace(/[.?!]$/, '').trim();

  return null;
}

function extractDomainOrIP(text) {
  // URL
  const urlMatch = text.match(/https?:\/\/([^\s\/]+)/i);
  if (urlMatch) return urlMatch[1];

  // IP address
  const ipMatch = text.match(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/);
  if (ipMatch) return ipMatch[1];

  // Domain name
  const domainMatch = text.match(/\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|org|net|io|co|ai|dev|app|xyz|me|ng|uk|us|de|fr|tv|info|biz|cloud|tech|online|site|store))[\/\s]?/i);
  if (domainMatch) return domainMatch[1].toLowerCase();

  // Domain with subdomain
  const subdomainMatch = text.match(/\b([a-z0-9][-a-z0-9.]+\.[a-z]{2,})[\/\s]?/i);
  if (subdomainMatch) return subdomainMatch[1].toLowerCase();

  return null;
}

function auditPassword(password) {
  const checks = [
    { label: 'Length ≥ 12', passed: password.length >= 12, detail: `${password.length} characters` },
    { label: 'Length ≥ 8', passed: password.length >= 8, detail: `${password.length} characters` },
    { label: 'Uppercase letter', passed: /[A-Z]/.test(password), detail: /[A-Z]/.test(password) ? 'Present' : 'Missing' },
    { label: 'Lowercase letter', passed: /[a-z]/.test(password), detail: /[a-z]/.test(password) ? 'Present' : 'Missing' },
    { label: 'Number', passed: /\d/.test(password), detail: /\d/.test(password) ? 'Present' : 'Missing' },
    { label: 'Special character', passed: /[^A-Za-z0-9]/.test(password), detail: /[^A-Za-z0-9]/.test(password) ? 'Present' : 'Missing' },
    { label: 'No common patterns', passed: !/(123|abc|password|qwerty|admin|letmein|welcome|monkey|dragon)/i.test(password), detail: !/(123|abc|password|qwerty|admin|letmein|welcome|monkey|dragon)/i.test(password) ? 'Clean' : 'Contains common pattern' },
  ];

  let score = 0;
  if (password.length >= 8) score += 10;
  if (password.length >= 12) score += 20;
  if (password.length >= 16) score += 10;
  if (/[A-Z]/.test(password)) score += 15;
  if (/[a-z]/.test(password)) score += 15;
  if (/\d/.test(password)) score += 15;
  if (/[^A-Za-z0-9]/.test(password)) score += 15;
  if (!/(123|abc|password|qwerty|admin|letmein|welcome|monkey|dragon)/i.test(password)) score += 10;

  score = Math.min(100, score);

  let rating = 'Very Weak';
  if (score >= 80) rating = 'Strong';
  else if (score >= 60) rating = 'Moderate';
  else if (score >= 40) rating = 'Weak';

  // Entropy-based crack time estimate
  const charset = (/[a-z]/.test(password) ? 26 : 0) + (/[A-Z]/.test(password) ? 26 : 0) + (/\d/.test(password) ? 10 : 0) + (/[^A-Za-z0-9]/.test(password) ? 32 : 0) || 26;
  const entropy = password.length * Math.log2(charset);
  const guessesPerSecond = 1e10; // offline fast hash
  const seconds = Math.pow(2, entropy) / guessesPerSecond;
  const crackTime = formatTime(seconds);

  const recommendations = [];
  if (password.length < 12) recommendations.push('Use at least 12 characters');
  if (!/[A-Z]/.test(password)) recommendations.push('Add uppercase letters');
  if (!/[a-z]/.test(password)) recommendations.push('Add lowercase letters');
  if (!/\d/.test(password)) recommendations.push('Add numbers');
  if (!/[^A-Za-z0-9]/.test(password)) recommendations.push('Add special characters (!@#$...)');
  if (/(123|abc|password|qwerty|admin|letmein|welcome|monkey|dragon)/i.test(password)) recommendations.push('Avoid common patterns and dictionary words');

  return { score, rating, checks, crackTime, recommendations };
}

function formatTime(seconds) {
  if (seconds < 1) return 'Instant';
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  if (seconds < 31536000) return `${Math.round(seconds / 86400)} days`;
  if (seconds < 31536000 * 100) return `${Math.round(seconds / 31536000)} years`;
  if (seconds < 31536000 * 1e6) return `${Math.round(seconds / 31536000 / 1000)} thousand years`;
  if (seconds < 31536000 * 1e9) return `${Math.round(seconds / 31536000 / 1e6)} million years`;
  return 'Centuries+ (effectively uncrackable)';
}

// === Minimal MD5 implementation (Web Crypto API doesn't support MD5) ===
function md5Hash(str) {
  function rotateLeft(x, n) { return (x << n) | (x >>> (32 - n)); }

  function addUnsigned(x, y) {
    const x4 = x & 0x40000000;
    const y4 = y & 0x40000000;
    const x8 = x & 0x80000000;
    const y8 = y & 0x80000000;
    const result = (x & 0x3fffffff) + (y & 0x3fffffff);
    if (x4 & y4) return result ^ 0x80000000 ^ x8 ^ y8;
    if (x4 | y4) {
      if (result & 0x40000000) return result ^ 0xc0000000 ^ x8 ^ y8;
      return result ^ 0x40000000 ^ x8 ^ y8;
    }
    return result ^ x8 ^ y8;
  }

  function F(x, y, z) { return (x & y) | (~x & z); }
  function G(x, y, z) { return (x & z) | (y & ~z); }
  function H(x, y, z) { return x ^ y ^ z; }
  function I(x, y, z) { return y ^ (x | ~z); }

  function FF(a, b, c, d, x, s, ac) { a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac)); return addUnsigned(rotateLeft(a, s), b); }
  function GG(a, b, c, d, x, s, ac) { a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac)); return addUnsigned(rotateLeft(a, s), b); }
  function HH(a, b, c, d, x, s, ac) { a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac)); return addUnsigned(rotateLeft(a, s), b); }
  function II(a, b, c, d, x, s, ac) { a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac)); return addUnsigned(rotateLeft(a, s), b); }

  function convertToWordArray(str) {
    const msgLength = str.length;
    const words = [];
    for (let i = 0; i < msgLength - 3; i += 4) {
      words[i >> 2] = str.charCodeAt(i) | (str.charCodeAt(i + 1) << 8) | (str.charCodeAt(i + 2) << 16) | (str.charCodeAt(i + 3) << 24);
    }
    const remaining = msgLength % 4;
    const wordIndex = msgLength - remaining;
    let word = str.charCodeAt(wordIndex);
    if (remaining > 1) word |= str.charCodeAt(wordIndex + 1) << 8;
    if (remaining > 2) word |= str.charCodeAt(wordIndex + 2) << 16;
    word |= 0x80 << (remaining * 8);
    words[wordIndex >> 2] = word;

    // Pad to 64-char boundary
    while ((words.length * 4) % 64 !== 56) words.push(0);
    const bitLength = msgLength * 8;
    words.push(bitLength & 0xffffffff);
    words.push(Math.floor(bitLength / 0x100000000));
    return words;
  }

  function wordToHex(value) {
    let str = '';
    for (let i = 0; i < 4; i++) {
      const v = (value >> (i * 8)) & 0xff;
      str += ('0' + v.toString(16)).slice(-2);
    }
    return str;
  }

  const x = convertToWordArray(str);
  const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
             5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
             4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
             6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  const K = [0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee,
             0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
             0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be,
             0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
             0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa,
             0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
             0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed,
             0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
             0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c,
             0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
             0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05,
             0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
             0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039,
             0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
             0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1,
             0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391];

  let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;

  for (let i = 0; i < x.length; i += 16) {
    const aa = a, bb = b, cc = c, dd = d;
    for (let j = 0; j < 64; j++) {
      let f, g;
      if (j < 16) { f = F(b, c, d); g = j; }
      else if (j < 32) { f = G(b, c, d); g = (5 * j + 1) % 16; }
      else if (j < 48) { f = H(b, c, d); g = (3 * j + 5) % 16; }
      else { f = I(b, c, d); g = (7 * j) % 16; }

      const temp = d;
      d = c;
      c = b;
      const tempA = addUnsigned(a, addUnsigned(addUnsigned(f, x[g + i] || 0), K[j]));
      b = addUnsigned(rotateLeft(tempA, S[j]), temp);
      a = temp;
    }
    a = addUnsigned(a, aa);
    b = addUnsigned(b, bb);
    c = addUnsigned(c, cc);
    d = addUnsigned(d, dd);
  }

  return (wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d)).toLowerCase();
}
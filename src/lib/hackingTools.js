/**
 * ATLAS Hacking Tools — Security and reconnaissance utilities.
 * Client-side crypto/encoding tools (hash, base64, jwt-decode) run entirely
 * in the browser. Server-side tools (DNS, port scan, HTTP headers) use /api/tools.
 */

// === CLIENT-SIDE TOOLS (no API needed) ===

export function hash(input, algo = 'SHA-256') {
  const text = String(input || '');
  if (algo === 'MD5') return md5(text);
  if (algo === 'SHA-1') return sha1(text);
  if (algo === 'SHA-256') return sha256(text);
  return text;
}

export function base64Encode(str) {
  return btoa(unescape(encodeURIComponent(str || '')));
}

export function base64Decode(str) {
  try { return decodeURIComponent(escape(atob(str || ''))); } catch { return ''; }
}

export function jwtDecode(token) {
  try {
    const parts = (token || '').split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]));
    return payload;
  } catch {
    return null;
  }
}

// === SERVER-SIDE TOOLS (use /api/tools) ===

export async function dnsLookup(host) {
  const res = await fetch('/api/tools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'net-recon', innerAction: 'dns_lookup', target: host }),
  });
  const data = await res.json();
  return data.success ? data.report : null;
}

export async function portScan(host) {
  const res = await fetch('/api/tools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'net-recon', innerAction: 'port_scan', target: host }),
  });
  const data = await res.json();
  return data.success ? data : null;
}

export async function securityHeaders(url) {
  const res = await fetch('/api/tools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'net-recon', innerAction: 'security_headers', target: url }),
  });
  const data = await res.json();
  return data.success ? data.report : null;
}

export async function vulnerabilityScan(url) {
  const res = await fetch('/api/tools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'net-recon', innerAction: 'vulnerability_scan', target: url }),
  });
  const data = await res.json();
  return data.success ? data.report : null;
}

// === DETECTION & EXECUTION (for hackToolRunner) ===

/**
 * Detects if the user text matches a hacking/security tool pattern.
 * Returns the tool type or null if no match.
 */
export function detectHackingTool(text) {
  if (!text || typeof text !== 'string') return null;

  // Hash/encoding patterns (operate on literal input — need no host)
  if (/\b(hash|md5|sha|encode|decode|base64|jwt|jwt-decode)\b/i.test(text)) {
    return 'crypto';
  }

  // A request about Atlas's OWN code or app is NOT a network tool. Without this
  // guard, "scan your codebase" hit the bare "scan" rule below, grabbed "your"
  // as a host, and answered "Port scan failed for your". Let it fall through
  // (to the codebase scanner) unless a real network target is actually named.
  const codeTarget = /\b(code\s*base|codebase|source\s*code|my\s*code|your\s*code|the\s*code|our\s*code|app'?s?\s*code|your\s*source|your\s*files?|yourself|your\s*own\s*code|the\s*app|this\s*app)\b/i.test(text);
  const netTarget = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(text)
    || /\b[a-z0-9-]+\.(com|net|org|io|dev|app|co|ng|gov|edu|xyz|site|online)\b/i.test(text)
    || /\b(host|server|domain|url|website|web\s*site|ip\s*address|subnet|endpoint|firewall)\b/i.test(text);
  if (codeTarget && !netTarget) return null;

  // DNS/network patterns
  if (/\b(dns|lookup|nslookup|domain|whois|ip info|host)\b/i.test(text)) {
    return 'dns';
  }

  // Port scan patterns
  if (/\b(port|scan|open port|reachable|listening)\b/i.test(text)) {
    return 'port-scan';
  }

  // Security header patterns
  if (/\b(security header|csp|hsts|x-frame|ssl|tls|certificate)\b/i.test(text)) {
    return 'security-headers';
  }

  // Vulnerability patterns
  if (/\b(vulnerability|vulnerable|exploit|weakness|exposure)\b/i.test(text)) {
    return 'vuln-scan';
  }

  return null;
}

/**
 * Executes a hacking tool and returns { response, content } or null on failure.
 */
export async function executeHackingTool(text, toolType, onStep) {
  try {
    if (toolType === 'crypto') {
      return executeCryptoTool(text, onStep);
    }
    if (toolType === 'dns') {
      return executeDnsTool(text, onStep);
    }
    if (toolType === 'port-scan') {
      return executePortScanTool(text, onStep);
    }
    if (toolType === 'security-headers') {
      return executeSecurityHeadersTool(text, onStep);
    }
    if (toolType === 'vuln-scan') {
      return executeVulnScanTool(text, onStep);
    }
  } catch (e) {
    onStep?.(`Error: ${e.message}`);
  }
  return null;
}

async function executeCryptoTool(text, onStep) {
  onStep?.('Processing crypto/encoding...');

  // Extract algorithm or encoding type
  let algo = 'SHA-256';
  let input = text;

  if (/\bmd5\b/i.test(text)) algo = 'MD5';
  if (/\bsha-?1\b/i.test(text)) algo = 'SHA-1';
  if (/\bsha-?256\b/i.test(text)) algo = 'SHA-256';

  // Extract input (simple heuristic: after "hash" or "encode")
  const hashMatch = text.match(/hash[:\s]+([^\n]+)/i);
  const encodeMatch = text.match(/encode[:\s]+([^\n]+)/i);
  const decodeMatch = text.match(/decode[:\s]+([^\n]+)/i);

  if (hashMatch) {
    const result = hash(hashMatch[1].trim(), algo);
    return {
      response: `${algo} hash: ${result}`,
      content: { type: 'text', content: result },
    };
  }

  if (encodeMatch) {
    const result = base64Encode(encodeMatch[1].trim());
    return {
      response: `Base64 encoded: ${result}`,
      content: { type: 'text', content: result },
    };
  }

  if (decodeMatch) {
    const result = base64Decode(decodeMatch[1].trim());
    return {
      response: `Base64 decoded: ${result}`,
      content: { type: 'text', content: result },
    };
  }

  return {
    response: 'Crypto tool ready. Ask me to hash, encode, or decode something.',
    content: { type: 'text', content: 'Crypto tool ready' },
  };
}

async function executeDnsTool(text, onStep) {
  onStep?.('Running DNS lookup...');

  // Extract host from text
  const hostMatch = text.match(/(?:lookup|dns|host)\s+([a-z0-9.-]+\.[a-z]{2,})/i);
  if (!hostMatch) {
    return {
      response: 'DNS tool ready. Ask me to look up a domain.',
      content: { type: 'text', content: 'DNS tool ready' },
    };
  }

  const host = hostMatch[1];
  const result = await dnsLookup(host);

  return {
    response: result || `Could not resolve ${host}`,
    content: { type: 'text', content: result || `No DNS info for ${host}` },
  };
}

async function executePortScanTool(text, onStep) {
  onStep?.('Scanning ports...');

  // Extract host from text
  const hostMatch = text.match(/(?:scan|port)\s+([a-z0-9.-]+)/i);
  if (!hostMatch) {
    return {
      response: 'Port scan tool ready. Ask me to scan a host.',
      content: { type: 'text', content: 'Port scan ready' },
    };
  }

  const host = hostMatch[1];
  const result = await portScan(host);

  return {
    response: result?.report || `Port scan failed for ${host}`,
    content: { type: 'text', content: result?.report || `No results for ${host}` },
  };
}

async function executeSecurityHeadersTool(text, onStep) {
  onStep?.('Checking security headers...');

  // Extract URL from text
  const urlMatch = text.match(/https?:\/\/[^\s]+|[a-z0-9.-]+\.[a-z]{2,}/i);
  if (!urlMatch) {
    return {
      response: 'Security headers tool ready. Ask me to check a URL.',
      content: { type: 'text', content: 'Security headers ready' },
    };
  }

  const url = urlMatch[0];
  const result = await securityHeaders(url);

  return {
    response: result || `Could not check security headers for ${url}`,
    content: { type: 'text', content: result || `No headers for ${url}` },
  };
}

async function executeVulnScanTool(text, onStep) {
  onStep?.('Running vulnerability scan...');

  // Extract URL from text
  const urlMatch = text.match(/https?:\/\/[^\s]+|[a-z0-9.-]+\.[a-z]{2,}/i);
  if (!urlMatch) {
    return {
      response: 'Vulnerability scan tool ready. Ask me to scan a URL.',
      content: { type: 'text', content: 'Vuln scan ready' },
    };
  }

  const url = urlMatch[0];
  const result = await vulnerabilityScan(url);

  return {
    response: result || `Could not scan ${url} for vulnerabilities`,
    content: { type: 'text', content: result || `No vuln data for ${url}` },
  };
}

// === CRYPTO HELPERS (client-side) ===

function md5(str) {
  function rotateLeft(x, n) {
    return ((x << n) | (x >>> (32 - n)));
  }

  function md5cycle(x, k) {
    let a = x[0], b = x[1], c = x[2], d = x[3];

    const F = (x, y, z) => (x & y) | ((~x) & z);
    const G = (x, y, z) => (x & z) | (y & (~z));
    const H = (x, y, z) => x ^ y ^ z;
    const I = (x, y, z) => y ^ (x | (~z));

    a = ((a + F(b, c, d) + k[0]) >>> 0);
    d = ((d + F(a, b, c) + k[1]) >>> 0);
    c = ((c + F(d, a, b) + k[2]) >>> 0);
    b = ((b + F(c, d, a) + k[3]) >>> 0);

    return [a, b, c, d];
  }

  function add32(a, b) {
    return ((a + b) >>> 0);
  }

  function convertToWordArray(str) {
    const len = str.length;
    const nwords = ((len + 8) >> 6) + 1;
    const wa = new Array(nwords * 16);
    for (let i = 0; i < len; i++) {
      wa[i >> 2] |= str.charCodeAt(i) << ((i % 4) * 8);
    }
    wa[len >> 2] |= 0x80 << ((len % 4) * 8);
    wa[nwords * 16 - 2] = len * 8;
    return wa;
  }

  function wordToHex(v) {
    let s = '';
    for (let i = 0; i < 4; i++) {
      s += ('0' + ((v >>> (i * 8 + 4)) & 0xf).toString(16)).slice(-1);
      s += ('0' + ((v >>> (i * 8)) & 0xf).toString(16)).slice(-1);
    }
    return s;
  }

  const x = convertToWordArray(str);
  let a = 1732584193;
  let b = 4023233417;
  let c = 2562383102;
  let d = 271733878;

  for (let i = 0; i < x.length; i += 16) {
    const aa = a, bb = b, cc = c, dd = d;
    const res = md5cycle(x.slice(i, i + 16), []);
    a = add32(aa, res[0]);
    b = add32(bb, res[1]);
    c = add32(cc, res[2]);
    d = add32(dd, res[3]);
  }

  return wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d);
}

function sha1(msg) {
  function rotateLeft(n, b) {
    return ((n << b) | (n >>> (32 - b)));
  }

  function cvtHex(v) {
    let s = '';
    for (let i = 7; i >= 0; i--) {
      s += ((v >>> (i * 4)) & 0xf).toString(16);
    }
    return s;
  }

  msg = unescape(encodeURIComponent(msg));
  const msgLen = msg.length;
  let message = [];

  for (let i = 0; i < msgLen; i += 4) {
    message.push(
      (msg.charCodeAt(i) << 24) |
      (msg.charCodeAt(i + 1) << 16) |
      (msg.charCodeAt(i + 2) << 8) |
      msg.charCodeAt(i + 3)
    );
  }

  let appendBits;
  switch (msgLen % 4) {
    case 0:
      appendBits = 0x08000000;
      break;
    case 1:
      appendBits = (msg.charCodeAt(msgLen - 1) << 24) | 0x0800000;
      break;
    case 2:
      appendBits = (msg.charCodeAt(msgLen - 2) << 24) | (msg.charCodeAt(msgLen - 1) << 16) | 0x08000;
      break;
    case 3:
      appendBits = (msg.charCodeAt(msgLen - 3) << 24) | (msg.charCodeAt(msgLen - 2) << 16) | (msg.charCodeAt(msgLen - 1) << 8) | 0x80;
      break;
  }

  message.push(appendBits);

  while (message.length % 16 !== 14) {
    message.push(0);
  }

  message.push(msgLen >>> 29);
  message.push((msgLen << 3) & 0x0ffffffff);

  let H0 = 0x67452301;
  let H1 = 0xefcdab89;
  let H2 = 0x98badcfe;
  let H3 = 0x10325476;
  let H4 = 0xc3d2e1f0;

  for (let blockStart = 0; blockStart < message.length; blockStart += 16) {
    const W = new Array(80);

    for (let i = 0; i < 16; i++) {
      W[i] = message[blockStart + i];
    }

    for (let i = 16; i < 80; i++) {
      W[i] = rotateLeft(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
    }

    let A = H0, B = H1, C = H2, D = H3, E = H4;

    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) {
        f = (B & C) | ((~B) & D);
        k = 0x5a827999;
      } else if (i < 40) {
        f = B ^ C ^ D;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (B & C) | (B & D) | (C & D);
        k = 0x8f1bbcdc;
      } else {
        f = B ^ C ^ D;
        k = 0xca62c1d6;
      }

      const temp = (rotateLeft(A, 5) + f + E + k + W[i]) >>> 0;
      E = D;
      D = C;
      C = rotateLeft(B, 30);
      B = A;
      A = temp;
    }

    H0 = (H0 + A) >>> 0;
    H1 = (H1 + B) >>> 0;
    H2 = (H2 + C) >>> 0;
    H3 = (H3 + D) >>> 0;
    H4 = (H4 + E) >>> 0;
  }

  return cvtHex(H0) + cvtHex(H1) + cvtHex(H2) + cvtHex(H3) + cvtHex(H4);
}

function sha256(msg) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  msg = unescape(encodeURIComponent(msg));
  const msgLen = msg.length;
  const message = [];

  for (let i = 0; i < msgLen; i += 4) {
    message.push(
      ((msg.charCodeAt(i) || 0) << 24) |
      ((msg.charCodeAt(i + 1) || 0) << 16) |
      ((msg.charCodeAt(i + 2) || 0) << 8) |
      (msg.charCodeAt(i + 3) || 0)
    );
  }

  const bitLen = msgLen * 8;
  message.push(0x80000000);

  while ((message.length % 16) !== 14) {
    message.push(0);
  }

  message.push(0);
  message.push(bitLen >>> 0);

  let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];

  for (let blockStart = 0; blockStart < message.length; blockStart += 16) {
    const W = new Array(64);

    for (let i = 0; i < 16; i++) {
      W[i] = message[blockStart + i];
    }

    for (let i = 16; i < 64; i++) {
      const s0 = rightRotate(W[i - 15], 7) ^ rightRotate(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rightRotate(W[i - 2], 17) ^ rightRotate(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ ((~e) & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += ('0000000' + H[i].toString(16)).slice(-8);
  }
  return hex;
}

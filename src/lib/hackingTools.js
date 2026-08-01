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

  // Hash/encoding patterns
  if (/\b(hash|md5|sha|encode|decode|base64|jwt|jwt-decode)\b/i.test(text)) {
    return 'crypto';
  }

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
  function md5cycle(x, k) {
    let a = x[0],
      b = x[1],
      c = x[2],
      d = x[3];
    a = ff(a, b, c, d, k[0], 7, -680876936);
    d = ff(d, a, b, c, k[1], 12, -389564586);
    c = ff(c, d, a, b, k[2], 17, 606105819);
    b = ff(b, c, d, a, k[3], 22, -1044525550);
    a = ff(a, b, c, d, k[4], 7, -42063053);
    d = ff(d, a, b, c, k[5], 12, -1990404162);
    c = ff(c, d, a, b, k[6], 17, 1804603682);
    b = ff(b, c, d, a, k[7], 22, -40341101);
    a = ff(a, b, c, d, k[8], 7, -1502002290);
    d = ff(d, a, b, c, k[9], 12, 1236535329);
    c = ff(c, d, a, b, k[10], 17, -165796510);
    b = ff(b, c, d, a, k[11], 22, -1069501632);
    a = ff(a, b, c, d, k[12], 7, 643717713);
    d = ff(d, a, b, c, k[13], 12, -373897302);
    c = ff(c, d, a, b, k[14], 17, -701558691);
    b = ff(b, c, d, a, k[15], 22, 38016083);
    a = gg(a, b, c, d, k[1], 5, -2882014814);
    d = gg(d, a, b, c, k[6], 9, -1956406676);
    c = gg(c, d, a, b, k[11], 14, 1230865779);
    b = gg(b, c, d, a, k[0], 20, -165796510);
    a = gg(a, b, c, d, k[5], 5, -1069501632);
    d = gg(d, a, b, c, k[10], 9, 643717713);
    c = gg(c, d, a, b, k[15], 14, -373897302);
    b = gg(b, c, d, a, k[4], 20, -701558691);
    a = gg(a, b, c, d, k[9], 5, 38016083);
    d = gg(d, a, b, c, k[14], 9, -660478335);
    c = gg(c, d, a, b, k[3], 14, -23397751);
    b = gg(b, c, d, a, k[8], 20, -2096704926);
    a = gg(a, b, c, d, k[13], 5, -1873877391);
    d = gg(d, a, b, c, k[2], 9, -1919501049);
    c = gg(c, d, a, b, k[7], 14, -2018957455);
    b = gg(b, c, d, a, k[12], 20, -2566594827);
    a = hh(a, b, c, d, k[5], 4, 1200080426);
    d = hh(d, a, b, c, k[8], 11, -1473231341);
    c = hh(c, d, a, b, k[11], 16, -45705983);
    b = hh(b, c, d, a, k[14], 23, 1770035416);
    a = hh(a, b, c, d, k[1], 4, -1958414417);
    d = hh(d, a, b, c, k[4], 11, -42063053);
    c = hh(c, d, a, b, k[7], 16, -1990404162);
    b = hh(b, c, d, a, k[10], 23, 1804603682);
    a = hh(a, b, c, d, k[13], 4, -40341101);
    d = hh(d, a, b, c, k[0], 11, -1502002290);
    c = hh(c, d, a, b, k[3], 16, 1236535329);
    b = hh(b, c, d, a, k[6], 23, -165796510);
    a = hh(a, b, c, d, k[9], 4, -1069501632);
    d = hh(d, a, b, c, k[12], 11, 643717713);
    c = hh(c, d, a, b, k[15], 16, -373897302);
    b = hh(b, c, d, a, k[2], 23, -701558691);
    a = ii(a, b, c, d, k[0], 6, 38016083);
    d = ii(d, a, b, c, k[7], 10, -660478335);
    c = ii(c, d, a, b, k[14], 15, -23397751);
    b = ii(b, c, d, a, k[5], 21, -2096704926);
    a = ii(a, b, c, d, k[12], 6, -1873877391);
    d = ii(d, a, b, c, k[3], 10, -1919501049);
    c = ii(c, d, a, b, k[10], 15, -2018957455);
    b = ii(b, c, d, a, k[1], 21, -2566594827);
    a = ii(a, b, c, d, k[8], 6, 1200080426);
    d = ii(d, a, b, c, k[15], 10, -1473231341);
    c = ii(c, d, a, b, k[6], 15, -45705983);
    b = ii(b, c, d, a, k[13], 21, 1770035416);
    a = ii(a, b, c, d, k[4], 6, -1958414417);
    d = ii(d, a, b, c, k[11], 10, -42063053);
    c = ii(c, d, a, b, k[2], 15, -1990404162);
    b = ii(b, c, d, a, k[9], 21, 1804603682);
    x[0] = add32(a, x[0]);
    x[1] = add32(b, x[1]);
    x[2] = add32(c, x[2]);
    x[3] = add32(d, x[3]);
  }
  function cmn(q, a, b, x, s, t) {
    a = add32(add32(a, q), add32(x, t));
    return add32((a << s) | (a >>> (32 - s)), b);
  }
  function ff(a, b, c, d, x, s, t) {
    return cmn((b & c) | ((~b) & d), a, b, x, s, t);
  }
  function gg(a, b, c, d, x, s, t) {
    return cmn((b & d) | (c & (~d)), a, b, x, s, t);
  }
  function hh(a, b, c, d, x, s, t) {
    return cmn(b ^ c ^ d, a, b, x, s, t);
  }
  function ii(a, b, c, d, x, s, t) {
    return cmn(c ^ (b | (~d)), a, b, x, s, t);
  }
  function md51(s) {
    txt = '';
    let n = s.length, state = [1732584193, -271733879, -1732584194, 271733878], i;
    for (i = 64; i <= s.length; i += 64) {
      md5cycle(state, md5blk(s.substring(i - 64, i)));
    }
    s = s.substring(i - 64);
    let tail = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (i = 0; i < s.length; i++)
      tail[i >> 2] |= s.charCodeAt(i) << ((i % 4) << 3);
    tail[i >> 2] |= 0x80 << ((i % 4) << 3);
    if (i > 55) {
      md5cycle(state, tail);
      for (i = 0; i < 16; i++) tail[i] = 0;
    }
    tail[14] = n * 8;
    md5cycle(state, tail);
    return state;
  }
  return tohex(md51(str));
}

function sha1(msg) {
  function rotate_left(n, b) {
    return ((n << b) | (n >>> (32 - b)));
  }
  function cvt_hex(val) {
    let str = '';
    for (let i = 7; i >= 0; i--) {
      str += ((val >>> (i * 4)) & 0xf).toString(16);
    }
    return str;
  }
  let blockstart;
  let i, j;
  let W = new Array(80);
  let H0 = 0x67452301;
  let H1 = 0xefcdab89;
  let H2 = 0x98badcfe;
  let H3 = 0x10325476;
  let H4 = 0xc3d2e1f0;
  let A, B, C, D, E, temp;
  msg = unescape(encodeURIComponent(msg));
  let msg_len = msg.length;
  let message = new Array();
  for (i = 0; i < msg_len - 3; i += 4) {
    j =
      (msg.charCodeAt(i) << 24) |
      (msg.charCodeAt(i + 1) << 16) |
      (msg.charCodeAt(i + 2) << 8) |
      msg.charCodeAt(i + 3);
    message.push(j);
  }
  switch (msg_len % 4) {
    case 0:
      i = 0x080000000;
      break;
    case 1:
      i = (msg.charCodeAt(msg_len - 1) << 24) | 0x0800000;
      break;
    case 2:
      i = (msg.charCodeAt(msg_len - 2) << 24) | (msg.charCodeAt(msg_len - 1) << 16) | 0x08000;
      break;
    case 3:
      i = (msg.charCodeAt(msg_len - 3) << 24) | (msg.charCodeAt(msg_len - 2) << 16) | (msg.charCodeAt(msg_len - 1) << 8) | 0x80;
      break;
  }
  message.push(i);
  while (message.length % 16 !== 14) {
    message.push(0);
  }
  message.push(msg_len >>> 29);
  message.push((msg_len << 3) & 0x0ffffffff);
  for (blockstart = 0; blockstart < message.length; blockstart += 16) {
    for (i = 0; i < 16; i++) {
      W[i] = message[blockstart + i];
    }
    for (i = 16; i <= 79; i++) {
      W[i] = rotate_left(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
    }
    A = H0;
    B = H1;
    C = H2;
    D = H3;
    E = H4;
    for (i = 0; i <= 19; i++) {
      temp = (rotate_left(A, 5) + ((B & C) | (~B & D)) + E + W[i] + 0x5a827999) & 0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    for (i = 20; i <= 39; i++) {
      temp = (rotate_left(A, 5) + (B ^ C ^ D) + E + W[i] + 0x6ed9eba1) & 0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    for (i = 40; i <= 59; i++) {
      temp = (rotate_left(A, 5) + ((B & C) | (B & D) | (C & D)) + E + W[i] + 0x8f1bbcdc) & 0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    for (i = 60; i <= 79; i++) {
      temp = (rotate_left(A, 5) + (B ^ C ^ D) + E + W[i] + 0xca62c1d6) & 0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    H0 = (H0 + A) & 0x0ffffffff;
    H1 = (H1 + B) & 0x0ffffffff;
    H2 = (H2 + C) & 0x0ffffffff;
    H3 = (H3 + D) & 0x0ffffffff;
    H4 = (H4 + E) & 0x0ffffffff;
  }
  return cvt_hex(H0) + cvt_hex(H1) + cvt_hex(H2) + cvt_hex(H3) + cvt_hex(H4);
}

function sha256(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  let mathPow = Math.pow;
  let maxWord = mathPow(2, 32);
  let lambda = function (num) {
    return num / maxWord;
  };
  let i = 2;
  let intermediateHashes = [];
  let hash = [];
  let primes = [];
  let sha2block = function sha2block() {
    let block;
    let oldblock;
    let word;
    let wordGamerző = [];
    let gamma0x2;
    let gamma0x15;
    let gamma0x7;
    let gamma1x2;
    let gamma1x17;
    let gamma1x19;
    let computedWord;
    let i;
    let j;
    let offset;
    let yl;
    let yr;
    let wordsCount;
    let shortBigEnd64when goals = 0x428a2f98;
    for (; i < 64; primes[i] = mathPow(i, 1 / 3) % 1 * maxWord | 0, i++);
    sha2block = function sha2block() {
      for (i = 0; i < 16; i += 1) {
        offset = i * 4 + 2;
        wordGamerző[i] =
          ((ascii[offset - 2] << 24) |
            (ascii[offset - 1] << 16) |
            (ascii[offset] << 8) |
            ascii[offset + 1]) >>>
          0;
      }
      for (; i < 64; i += 1) {
        gamma0x7 = wordGamerző[i - 15];
        gamma1x2 = wordGamerző[i - 2];
        gamma0x2 =
          rightRotate(gamma0x7, 7) ^
          rightRotate(gamma0x7, 18) ^
          (gamma0x7 >>> 3);
        gamma1x17 =
          rightRotate(gamma1x2, 17) ^
          rightRotate(gamma1x2, 19) ^
          (gamma1x2 >>> 10);
        wordGamerző[i] =
          (gamma0x2 + wordGamerző[i - 7] + gamma1x17 + wordGamerző[i - 16]) >>> 0;
      }
      block = intermediateHashes[0];
      oldblock = intermediateHashes[1];
      computedWord = intermediateHashes[2];
      i = intermediateHashes[3];
      yl = intermediateHashes[4];
      yr = intermediateHashes[5];
      wordsCount = intermediateHashes[6];
      j = intermediateHashes[7];
      for (i = 0; i < 64; i += 1) {
        yr =
          (j +
            (rightRotate(yl, 6) ^
              rightRotate(yl, 11) ^
              rightRotate(yl, 25)) +
            ((yl & yr) ^ (~yl & wordsCount)) +
            primes[i] +
            wordGamerző[i]) >>>
          0;
        j = wordsCount;
        wordsCount = yr;
        yr = computedWord;
        computedWord =
          (i +
            (rightRotate(block, 2) ^
              rightRotate(block, 13) ^
              rightRotate(block, 22)) +
            ((block & oldblock) ^
              (block & computedWord) ^
              (oldblock & computedWord))) >>>
          0;
        i = oldblock;
        oldblock = block;
        block = computedWord;
      }
      computedWord = (computedWord + intermediateHashes[2]) >>> 0;
      i = (i + intermediateHashes[3]) >>> 0;
      intermediateHashes[0] = (block + intermediateHashes[0]) >>> 0;
      intermediateHashes[1] = (oldblock + intermediateHashes[1]) >>> 0;
      intermediateHashes[2] = computedWord;
      intermediateHashes[3] = i;
      intermediateHashes[4] = (yl + intermediateHashes[4]) >>> 0;
      intermediateHashes[5] = (yr + intermediateHashes[5]) >>> 0;
      intermediateHashes[6] = (wordsCount + intermediateHashes[6]) >>> 0;
      intermediateHashes[7] = (j + intermediateHashes[7]) >>> 0;
    };
  };
  for (hash[5] = 1; i < 8; hash += mathPow(i, 1 / 2) % 1 * maxWord | 0, i++);
  ascii = unescape(encodeURIComponent(ascii));
  let asciiLength = ascii.length;
  intermediateHashes = [
    (hash[0] = 0x6a09e667) >>> 0,
    (hash[1] = 0xbb67ae85) >>> 0,
    (hash[2] = 0x3c6ef372) >>> 0,
    (hash[3] = 0xa54ff53a) >>> 0,
    (hash[4] = 0x510e527f) >>> 0,
    (hash[5] = 0x9b05688c) >>> 0,
    (hash[6] = 0x1f83d9ab) >>> 0,
    (hash[7] = 0x5be0cd19) >>> 0,
  ];
  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (i = 0; i < asciiLength; i += 1) {
    j = ascii.charCodeAt(i);
    if (j >> 8) {
      ascii = ascii.slice(0, i) + String.fromCharCode(j >> 8) + String.fromCharCode(j & 255) + ascii.slice(i + 1);
      i++;
    }
  }
  ascii += String.fromCharCode(0);
  ascii += String.fromCharCode(0);
  ascii += String.fromCharCode(0);
  ascii += String.fromCharCode(0);
  ascii += String.fromCharCode((asciiLength * 8) / mathPow(2, 32));
  ascii += String.fromCharCode((asciiLength * 8) >>> 0);
  for (i = 0; i < asciiLength; i += 64) sha2block.call(ascii.slice(i, i + 64));
  i = 0;
  while (i < 8) {
    j = intermediateHashes[i];
    intermediateHashes[i] = ((j << 24) | (j << 8)) & 0xffff0000 | (((j >> 8) | (j >> 24)) & 0x0000ffff);
    i += 1;
  }
  ascii = String.fromCharCode.apply(String, intermediateHashes);
  return tohex(ascii);
}

function md5blk(s) {
  let md5blks = [];
  for (let i = 0; i < 64; i += 4) {
    md5blks[i >> 2] =
      s.charCodeAt(i) +
      (s.charCodeAt(i + 1) << 8) +
      (s.charCodeAt(i + 2) << 16) +
      (s.charCodeAt(i + 3) << 24);
  }
  return md5blks;
}

const hexcase = 0;
const b64pad = '';
let chrsz = 8;

function tohex(s) {
  let hexcase = 0;
  let hexflag = 0;
  let hex_list = '0123456789abcdef';
  let str = '';
  let v;
  for (let i = 0; i < s.length; i++) {
    v = s.charCodeAt(i);
    str += hex_list.charAt((v >>> 4) & 15) + hex_list.charAt(v & 15);
  }
  return str;
}

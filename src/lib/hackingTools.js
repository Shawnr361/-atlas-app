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
  const res = await fetch('/api/tools?action=net-recon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'dns_lookup', target: host }),
  });
  const data = await res.json();
  return data.success ? data.report : null;
}

export async function portScan(host) {
  const res = await fetch('/api/tools?action=net-recon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'port_scan', target: host }),
  });
  const data = await res.json();
  return data.success ? data : null;
}

export async function securityHeaders(url) {
  const res = await fetch('/api/tools?action=net-recon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'security_headers', target: url }),
  });
  const data = await res.json();
  return data.success ? data.report : null;
}

export async function vulnerabilityScan(url) {
  const res = await fetch('/api/tools?action=net-recon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'vulnerability_scan', target: url }),
  });
  const data = await res.json();
  return data.success ? data.report : null;
}

export function detectHackingTool(text) {
  if (!text || typeof text !== 'string') return null;
  if (/\b(md5|sha-?1|sha-?256|hash)\b/i.test(text)) return 'hash';
  if (/\bbase64\b.*\bdecode\b|\bdecode\b.*\bbase64\b/i.test(text)) return 'base64-decode';
  if (/\bbase64\b/i.test(text)) return 'base64-encode';
  if (/\bjwt\b.*\bdecode\b|\bdecode\b.*\bjwt\b/i.test(text)) return 'jwt-decode';
  if (/\b(port|scan)\b/i.test(text)) return 'port-scan';
  if (/\bsecurity headers?|hsts|csp|x-frame-options\b/i.test(text)) return 'security-headers';
  if (/\bvulnerability|exposure|x-powered-by\b/i.test(text)) return 'vulnerability-scan';
  if (/\bdns|whois|ip\b/i.test(text)) return 'dns-lookup';
  return null;
}

export async function executeHackingTool(text, tool, onStep) {
  const value = String(text || '');
  const targetMatch = value.match(/https?:\/\/[^\s]+|[a-z0-9.-]+\.[a-z]{2,}/i);
  const target = targetMatch ? targetMatch[0] : value.trim();

  if (tool === 'hash') {
    const algo = /\bmd5\b/i.test(value) ? 'MD5' : /\bsha-?1\b/i.test(value) ? 'SHA-1' : 'SHA-256';
    const hashed = hash(value, algo);
    return {
      response: `${algo} hash generated.`,
      content: { type: 'text', content: hashed, caption: `${algo} hash` },
    };
  }

  if (tool === 'base64-encode') {
    const encoded = base64Encode(value);
    return {
      response: 'Base64 encoding complete.',
      content: { type: 'text', content: encoded, caption: 'Base64 encoded' },
    };
  }

  if (tool === 'base64-decode') {
    const decoded = base64Decode(value);
    return {
      response: 'Base64 decoding complete.',
      content: { type: 'text', content: decoded, caption: 'Base64 decoded' },
    };
  }

  if (tool === 'jwt-decode') {
    const token = value.split(/\s+/).find((part) => part.split('.').length === 3) || value;
    const decoded = jwtDecode(token);
    return {
      response: decoded ? 'JWT decoded.' : 'Unable to decode JWT.',
      content: { type: 'text', content: decoded ? JSON.stringify(decoded, null, 2) : 'Invalid JWT token.', caption: 'JWT decode' },
    };
  }

  if (!target) return null;

  if (tool === 'dns-lookup') {
    onStep?.('Running DNS lookup...');
    const report = await dnsLookup(target);
    if (!report) return null;
    return { response: 'DNS lookup complete.', content: { type: 'text', content: report, caption: 'DNS lookup' } };
  }

  if (tool === 'port-scan') {
    onStep?.('Running port scan...');
    const data = await portScan(target);
    if (!data) return null;
    return { response: data.summary || 'Port scan complete.', content: { type: 'text', content: data.report || '', caption: 'Port scan' } };
  }

  if (tool === 'security-headers') {
    onStep?.('Checking security headers...');
    const report = await securityHeaders(target);
    if (!report) return null;
    return { response: 'Security header check complete.', content: { type: 'text', content: report, caption: 'Security headers' } };
  }

  if (tool === 'vulnerability-scan') {
    onStep?.('Running vulnerability exposure check...');
    const report = await vulnerabilityScan(target);
    if (!report) return null;
    return { response: 'Vulnerability exposure check complete.', content: { type: 'text', content: report, caption: 'Vulnerability scan' } };
  }

  return null;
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
    a = ff(a, b, c, d, k[4], 7, -176418261);
    d = ff(d, a, b, c, k[5], 12, 1200080426);
    c = ff(c, d, a, b, k[6], 17, -1473231341);
    b = ff(b, c, d, a, k[7], 22, -45705983);
    a = ff(a, b, c, d, k[8], 7, 1770035416);
    d = ff(d, a, b, c, k[9], 12, -1958414417);
    c = ff(c, d, a, b, k[10], 17, -42063);
    b = ff(b, c, d, a, k[11], 22, -1990404162);
    a = ff(a, b, c, d, k[12], 7, 1804603682);
    d = ff(d, a, b, c, k[13], 12, -40341101);
    c = ff(c, d, a, b, k[14], 17, -1502002290);
    b = ff(b, c, d, a, k[15], 22, 1236535329);
    a = gg(a, b, c, d, k[1], 5, -165796510);
    d = gg(d, a, b, c, k[6], 9, -1069501632);
    c = gg(c, d, a, b, k[11], 14, 643717713);
    b = gg(b, c, d, a, k[0], 20, -373897302);
    a = gg(a, b, c, d, k[5], 5, -701558691);
    d = gg(d, a, b, c, k[10], 9, 38016083);
    c = gg(c, d, a, b, k[15], 14, -660478335);
    b = gg(b, c, d, a, k[4], 20, -405537848);
    a = gg(a, b, c, d, k[9], 5, 568446438);
    d = gg(d, a, b, c, k[14], 9, -1019803690);
    c = gg(c, d, a, b, k[3], 14, -187363961);
    b = gg(b, c, d, a, k[8], 20, 1163531501);
    a = gg(a, b, c, d, k[13], 5, -1444681467);
    d = gg(d, a, b, c, k[2], 9, -51403784);
    c = gg(c, d, a, b, k[7], 14, 1735328473);
    b = gg(b, c, d, a, k[12], 20, -1926607734);
    a = hh(a, b, c, d, k[5], 4, -378558);
    d = hh(d, a, b, c, k[8], 11, -2022574632);
    c = hh(c, d, a, b, k[11], 16, 1839030562);
    b = hh(b, c, d, a, k[14], 23, -35309556);
    a = hh(a, b, c, d, k[1], 4, -1530992060);
    d = hh(d, a, b, c, k[4], 11, 1272893353);
    c = hh(c, d, a, b, k[7], 16, -155497632);
    b = hh(b, c, d, a, k[10], 23, -1094730640);
    a = hh(a, b, c, d, k[13], 4, 681279174);
    d = hh(d, a, b, c, k[0], 11, -358537222);
    c = hh(c, d, a, b, k[3], 16, -722521979);
    b = hh(b, c, d, a, k[6], 23, 76029189);
    a = hh(a, b, c, d, k[9], 4, -640364487);
    d = hh(d, a, b, c, k[12], 11, -421815);
    c = hh(c, d, a, b, k[15], 16, 530742520);
    b = hh(b, c, d, a, k[2], 23, -995338651);
    a = ii(a, b, c, d, k[0], 6, -198630844);
    d = ii(d, a, b, c, k[7], 10, 1126891415);
    c = ii(c, d, a, b, k[14], 15, -1416354905);
    b = ii(b, c, d, a, k[5], 21, -57434055);
    a = ii(a, b, c, d, k[12], 6, 1700485571);
    d = ii(d, a, b, c, k[3], 10, -1894986606);
    c = ii(c, d, a, b, k[10], 15, -1051523);
    b = ii(b, c, d, a, k[1], 21, -2054922799);
    a = ii(a, b, c, d, k[8], 6, 1873313359);
    d = ii(d, a, b, c, k[15], 10, -30611744);
    c = ii(c, d, a, b, k[6], 15, -1560198380);
    b = ii(b, c, d, a, k[13], 21, 1309151649);
    a = ii(a, b, c, d, k[4], 6, -145523070);
    d = ii(d, a, b, c, k[11], 10, -1120210379);
    c = ii(c, d, a, b, k[2], 15, 718787259);
    b = ii(b, c, d, a, k[9], 21, -343487606);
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
    return cmn((b & c) | (~b & d), a, b, x, s, t);
  }

  function gg(a, b, c, d, x, s, t) {
    return cmn((b & d) | (c & ~d), a, b, x, s, t);
  }

  function hh(a, b, c, d, x, s, t) {
    return cmn(b ^ c ^ d, a, b, x, s, t);
  }

  function ii(a, b, c, d, x, s, t) {
    return cmn(c ^ (b | ~d), a, b, x, s, t);
  }

  function add32(a, b) {
    return (a + b) >>> 0;
  }

  function rotateLeft(x, n) {
    return (x << n) | (x >>> (32 - n));
  }

  function F(x, y, z) {
    return (x & y) | (~x & z);
  }

  function G(x, y, z) {
    return (x & z) | (y & ~z);
  }

  function H(x, y, z) {
    return x ^ y ^ z;
  }

  function I(x, y, z) {
    return y ^ (x | ~z);
  }

  function convertToWordArray(str) {
    const lMessageLength = str.length;
    let lNumberOfWords = ((lMessageLength + 8) >> 6) + 1;
    const lWordArray = new Array(lNumberOfWords * 16);
    let lBytePosition = 0;
    let lByteCount = 0;
    while (lByteCount < lMessageLength) {
      lWordArray[lBytePosition >> 2] = (lWordArray[lBytePosition >> 2] || 0) | (str.charCodeAt(lByteCount) << (lBytePosition % 4) * 8);
      lBytePosition++;
      lByteCount++;
    }
    lWordArray[lBytePosition >> 2] = (lWordArray[lBytePosition >> 2] || 0) | (0x80 << (lBytePosition % 4) * 8);
    lNumberOfWords = ((lMessageLength + 8) >> 6) + 1;
    lWordArray[lNumberOfWords * 16 - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords * 16 - 1] = lMessageLength >>> 29;
    return lWordArray;
  }

  function wordToHex(value) {
    let output = '';
    let hex = '';
    for (let i = 0; i <= 3; i++) {
      hex = ((value >>> (i * 8 + 4)) & 0x0f).toString(16);
      output += hex;
      hex = (value >>> (i * 8) & 0x0f).toString(16);
      output += hex;
    }
    return output;
  }

  const x = convertToWordArray(str);
  let a = 1732584193;
  let b = 4023233417;
  let c = 2562383102;
  let d = 271733878;
  for (let i = 0; i < x.length; i += 16) {
    const aa = a;
    const bb = b;
    const cc = c;
    const dd = d;
    a = md5cycle(x.slice(i, i + 16), [a, b, c, d]);
    b = a[1];
    c = a[2];
    d = a[3];
    a = a[0];
  }
  return wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d);
}

function sha1(str) {
  const rotateLeft = (n, b) => (n << b) | (n >>> (32 - b));
  const cvtHex = (val) => {
    let hexStr = '';
    for (let i = 7; i >= 0; i--) hexStr += ((val >>> (i * 4)) & 0xf).toString(16);
    return hexStr;
  };
  const S = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8, 3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2, 4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13,
  ];
  const X = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  let W = [];
  for (let i = 0; i < 80; i++) W[i] = 0;
  const str2blks = (str) => {
    const nblk = ((str.length + 8) >> 6) + 1;
    const blks = [];
    for (let i = 0; i < nblk * 16; i++) blks[i] = 0;
    for (let i = 0; i < str.length; i++) blks[i >> 2] |= (str.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
    blks[str.length >> 2] |= 0x80 << (24 - (str.length % 4) * 8);
    blks[nblk * 16 - 1] = str.length * 8;
    return blks;
  };
  const blks = str2blks(str);
  for (let i = 0; i < blks.length; i += 16) {
    for (let j = 0; j < 16; j++) W[j] = blks[i + j];
    for (let j = 16; j < 80; j++) W[j] = rotateLeft(W[j - 3] ^ W[j - 8] ^ W[j - 14] ^ W[j - 16], 1);
    let A = X[0];
    let B = X[1];
    let C = X[2];
    let D = X[3];
    let E = X[4];
    for (let j = 0; j < 80; j++) {
      let F, K;
      if (j < 20) {
        F = (B & C) | (~B & D);
        K = 0x5a827999;
      } else if (j < 40) {
        F = B ^ C ^ D;
        K = 0x6ed9eba1;
      } else if (j < 60) {
        F = (B & C) | (B & D) | (C & D);
        K = 0x8f1bbcdc;
      } else {
        F = B ^ C ^ D;
        K = 0xca62c1d6;
      }
      const tmp = (rotateLeft(A, 5) + F + E + K + W[j]) >>> 0;
      E = D;
      D = C;
      C = rotateLeft(B, 30);
      B = A;
      A = tmp;
    }
    X[0] = (X[0] + A) >>> 0;
    X[1] = (X[1] + B) >>> 0;
    X[2] = (X[2] + C) >>> 0;
    X[3] = (X[3] + D) >>> 0;
    X[4] = (X[4] + E) >>> 0;
  }
  return cvtHex(X[0]) + cvtHex(X[1]) + cvtHex(X[2]) + cvtHex(X[3]) + cvtHex(X[4]);
}

function sha256(str) {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const Mask32 = 0x100000000;
  const add32 = (a, b) => (a + b) % Mask32;
  const X = [];
  const W = [];
  const toHexStr = (n) => {
    let s = '';
    for (let i = 7; i >= 0; i--) s += ((n >>> (i * 4)) & 0xf).toString(16);
    return s;
  };
  const Utf8Encode = (str) => {
    let s = '';
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 0x80) s += String.fromCharCode(c);
      else if (c < 0x800) s += String.fromCharCode(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c < 0x10000) s += String.fromCharCode(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      else s += String.fromCharCode(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return s;
  };
  str = Utf8Encode(str);
  const strLen = str.length * 8;
  const m = [];
  for (let i = 0; i < str.length; i++) m[i >> 2] = (m[i >> 2] || 0) | (str.charCodeAt(i) << (24 - (i % 4) * 8));
  m[strLen >> 5] = (m[strLen >> 5] || 0) | (0x80 << (24 - (strLen % 32)));
  m[(((strLen + 64) >> 9) << 4) + 15] = strLen;
  for (let i = 0; i < m.length; i += 16) {
    const w0 = m[i],
      w1 = m[i + 1],
      w2 = m[i + 2],
      w3 = m[i + 3],
      w4 = m[i + 4],
      w5 = m[i + 5],
      w6 = m[i + 6],
      w7 = m[i + 7],
      w8 = m[i + 8],
      w9 = m[i + 9],
      w10 = m[i + 10],
      w11 = m[i + 11],
      w12 = m[i + 12],
      w13 = m[i + 13],
      w14 = m[i + 14],
      w15 = m[i + 15];
    let a = H[0],
      b = H[1],
      c = H[2],
      d = H[3],
      e = H[4],
      f = H[5],
      g = H[6],
      h = H[7];
    W[0] = w0;
    W[1] = w1;
    W[2] = w2;
    W[3] = w3;
    W[4] = w4;
    W[5] = w5;
    W[6] = w6;
    W[7] = w7;
    W[8] = w8;
    W[9] = w9;
    W[10] = w10;
    W[11] = w11;
    W[12] = w12;
    W[13] = w13;
    W[14] = w14;
    W[15] = w15;
    for (let j = 16; j < 64; j++) {
      const s0 = ((W[j - 15] >>> 7) | (W[j - 15] << 25)) ^ ((W[j - 15] >>> 18) | (W[j - 15] << 14)) ^ (W[j - 15] >>> 3);
      const s1 = ((W[j - 2] >>> 17) | (W[j - 2] << 15)) ^ ((W[j - 2] >>> 19) | (W[j - 2] << 13)) ^ (W[j - 2] >>> 10);
      W[j] = add32(add32(add32(W[j - 16], s0), W[j - 7]), s1);
    }
    for (let j = 0; j < 64; j++) {
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t1 = add32(add32(add32(add32(h, S1), ch), K[j]), W[j]);
      const t2 = add32(S0, maj);
      h = g;
      g = f;
      f = e;
      e = add32(d, t1);
      d = c;
      c = b;
      b = a;
      a = add32(t1, t2);
    }
    H[0] = add32(H[0], a);
    H[1] = add32(H[1], b);
    H[2] = add32(H[2], c);
    H[3] = add32(H[3], d);
    H[4] = add32(H[4], e);
    H[5] = add32(H[5], f);
    H[6] = add32(H[6], g);
    H[7] = add32(H[7], h);
  }
  return toHexStr(H[0]) + toHexStr(H[1]) + toHexStr(H[2]) + toHexStr(H[3]) + toHexStr(H[4]) + toHexStr(H[5]) + toHexStr(H[6]) + toHexStr(H[7]);
}

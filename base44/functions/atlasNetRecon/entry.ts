import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS Network Recon & Security Audit Backend
 *
 * Server-side operations that can't run in the browser:
 *   - DNS lookup: resolves A, AAAA, MX, TXT, CNAME, NS records
 *   - IP info: geolocation, ISP, org data for any IP
 *   - Port scan: checks common ports on a host
 *   - HTTP headers: fetches response headers from a URL
 *   - Whois: domain registration info
 *   - Security headers audit: checks for HSTS, CSP, X-Frame-Options, etc.
 *   - Vulnerability scan: checks for common security issues
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { action, target } = body;

    if (!target) {
      return Response.json({ error: 'No target specified' }, { status: 400 });
    }

    // Normalize target — strip protocol and path
    const cleanTarget = target.replace(/^https?:\/\//, '').split('/')[0].trim();

    // Log to audit
    base44.asServiceRole.entities.AuditLog.create({
      action: `Network recon: ${action} on ${cleanTarget}`,
      category: 'Security',
      description: `User requested ${action} on ${cleanTarget}`,
      risk_level: 'Low',
      approved: true,
    }).catch(() => {});

    let result;
    switch (action) {
      case 'dns':
        result = await dnsLookup(cleanTarget);
        break;
      case 'port_scan':
        result = await portScan(cleanTarget);
        break;
      case 'headers':
        result = await fetchHeaders(cleanTarget);
        break;
      case 'whois':
        result = await whoisLookup(cleanTarget);
        break;
      case 'security_headers':
        result = await securityHeadersAudit(cleanTarget);
        break;
      case 'vuln_scan':
        result = await vulnScan(cleanTarget);
        break;
      default:
        // Auto — run DNS + headers + quick port scan
        const [dns, headers, ports] = await Promise.all([
          dnsLookup(cleanTarget).catch(() => null),
          fetchHeaders(cleanTarget).catch(() => null),
          portScan(cleanTarget).catch(() => null),
        ]);
        result = { dns, headers, ports };
    }

    return Response.json({
      success: true,
      action,
      target: cleanTarget,
      result,
      report: result.report || null,
      summary: result.summary || null,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});

// === DNS LOOKUP ===
async function dnsLookup(domain) {
  const recordTypes = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME'];
  const results = {};

  // Use Google's DNS-over-HTTPS API
  for (const type of recordTypes) {
    try {
      const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`, {
        headers: { 'Accept': 'application/dns-json' },
      });
      const data = await res.json();
      if (data.Answer) {
        results[type] = data.Answer.map(a => ({
          name: a.name,
          type: type,
          TTL: a.TTL,
          value: a.data,
        }));
      } else {
        results[type] = [];
      }
    } catch (e) {
      results[type] = { error: e.message };
    }
  }

  const aRecords = results.A || [];
  const mxRecords = results.MX || [];
  const txtRecords = results.TXT || [];

  const report = [
    `=== DNS LOOKUP: ${domain} ===`,
    ``,
    `A Records (IPv4):`,
    ...(aRecords.length > 0 ? aRecords.map(r => `  ${r.value} (TTL: ${r.TTL}s)`) : ['  None found']),
    ``,
    `AAAA Records (IPv6):`,
    ...(results.AAAA?.length > 0 ? results.AAAA.map(r => `  ${r.value}`) : ['  None found']),
    ``,
    `MX Records (Mail):`,
    ...(mxRecords.length > 0 ? mxRecords.map(r => `  ${r.value}`) : ['  None found']),
    ``,
    `NS Records (Nameservers):`,
    ...(results.NS?.length > 0 ? results.NS.map(r => `  ${r.value}`) : ['  None found']),
    ``,
    `TXT Records:`,
    ...(txtRecords.length > 0 ? txtRecords.map(r => `  ${r.value.substring(0, 80)}`) : ['  None found']),
    ``,
    `CNAME Records:`,
    ...(results.CNAME?.length > 0 ? results.CNAME.map(r => `  ${r.value}`) : ['  None found']),
  ].join('\n');

  return {
    ...results,
    report,
    summary: `DNS lookup complete for ${domain}: ${aRecords.length} A records, ${mxRecords.length} MX records, ${results.NS?.length || 0} nameservers. Full results on screen.`,
  };
}

// === PORT SCAN ===
async function portScan(host) {
  // Common ports to check — can't do real TCP connect from Deno easily,
  // so we use a fetch-based approach on HTTP/HTTPS ports and DNS for others
  const ports = [
    { port: 21, name: 'FTP', url: null },
    { port: 22, name: 'SSH', url: null },
    { port: 25, name: 'SMTP', url: null },
    { port: 53, name: 'DNS', url: null },
    { port: 80, name: 'HTTP', url: `http://${host}/` },
    { port: 443, name: 'HTTPS', url: `https://${host}/` },
    { port: 8080, name: 'HTTP-Alt', url: `http://${host}:8080/` },
    { port: 8443, name: 'HTTPS-Alt', url: `https://${host}:8443/` },
    { port: 3306, name: 'MySQL', url: null },
    { port: 5432, name: 'PostgreSQL', url: null },
    { port: 6379, name: 'Redis', url: null },
    { port: 27017, name: 'MongoDB', url: null },
  ];

  const results = [];

  for (const p of ports) {
    let status = 'unknown';
    if (p.url) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        const res = await fetch(p.url, { signal: controller.abort, method: 'HEAD' });
        clearTimeout(timeout);
        status = `open (HTTP ${res.status})`;
      } catch (e) {
        if (e.name === 'AbortError') {
          status = 'filtered/timeout';
        } else {
          // Connection refused means the port is reachable but not serving
          status = 'closed';
        }
      }
    } else {
      // Non-HTTP ports — can't check directly, mark as not scannable
      status = 'not scannable from web runtime';
    }
    results.push({ port: p.port, service: p.name, status });
  }

  const openPorts = results.filter(r => r.status.startsWith('open'));
  const report = [
    `=== PORT SCAN: ${host} ===`,
    ``,
    ...results.map(r => `  ${r.port.toString().padEnd(7)} ${r.service.padEnd(12)} ${r.status}`),
    ``,
    `Summary: ${openPorts.length} open port(s) detected out of ${results.length} checked.`,
    `Note: Only HTTP/HTTPS ports can be verified from a web runtime.`,
  ].join('\n');

  return {
    ports: results,
    report,
    summary: `Port scan on ${host}: ${openPorts.length} open ports found. ${openPorts.map(p => `${p.port}/${p.service}`).join(', ') || 'None detected'}. Full report on screen.`,
  };
}

// === HTTP HEADERS ===
async function fetchHeaders(target) {
  const url = target.startsWith('http') ? target : `https://${target}`;
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'follow' });
    const headers = {};
    res.headers.forEach((value, key) => {
      headers[key] = value;
    });

    const report = [
      `=== HTTP HEADERS: ${target} ===`,
      ``,
      `Status: ${res.status} ${res.statusText}`,
      `Final URL: ${res.url}`,
      ``,
      `Response Headers:`,
      ...Object.entries(headers).map(([k, v]) => `  ${k}: ${v.substring(0, 120)}`),
    ].join('\n');

    return {
      status: res.status,
      headers,
      report,
      summary: `Fetched headers from ${target} — HTTP ${res.status}, ${Object.keys(headers).length} headers. Full report on screen.`,
    };
  } catch (e) {
    return {
      error: e.message,
      report: `=== HTTP HEADERS: ${target} ===\n\nError: ${e.message}`,
      summary: `Couldn't fetch headers from ${target} — ${e.message}`,
    };
  }
}

// === WHOIS (simplified via RDAP) ===
async function whoisLookup(domain) {
  try {
    // RDAP is the modern replacement for WHOIS
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      headers: { 'Accept': 'application/rdap+json' },
    });
    if (!res.ok) throw new Error(`RDAP lookup failed (${res.status})`);
    const data = await res.json();

    const regDate = data.events?.find(e => e.eventAction === 'registration')?.eventDate || 'Unknown';
    const expDate = data.events?.find(e => e.eventAction === 'expiration')?.eventDate || 'Unknown';
    const registrar = data.entities?.find(e => e.roles?.includes('registrar'))?.vcardArray?.[1]?.find(v => v[0] === 'fn')?.[3] || 'Unknown';
    const nameservers = (data.nameservers || []).map(ns => ns.ldhName);

    const report = [
      `=== WHOIS / RDAP: ${domain} ===`,
      ``,
      `Registrar: ${registrar}`,
      `Registration Date: ${regDate}`,
      `Expiration Date: ${expDate}`,
      `Status: ${(data.status || []).join(', ') || 'Unknown'}`,
      ``,
      `Nameservers:`,
      ...(nameservers.length > 0 ? nameservers.map(ns => `  ${ns}`) : ['  None found']),
    ].join('\n');

    return {
      registrar,
      registrationDate: regDate,
      expirationDate: expDate,
      nameservers,
      report,
      summary: `WHOIS for ${domain}: registered via ${registrar}, expires ${expDate.substring(0, 10)}. Full report on screen.`,
    };
  } catch (e) {
    return {
      error: e.message,
      report: `=== WHOIS: ${domain} ===\n\nError: ${e.message}\n\nNote: RDAP lookup may not be available for this TLD.`,
      summary: `WHOIS lookup failed for ${domain} — ${e.message}`,
    };
  }
}

// === SECURITY HEADERS AUDIT ===
async function securityHeadersAudit(target) {
  const url = target.startsWith('http') ? target : `https://${target}`;
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'follow' });
    const headers = {};
    res.headers.forEach((value, key) => { headers[key.toLowerCase()] = value; });

    const checks = [
      {
        name: 'Strict-Transport-Security (HSTS)',
        header: 'strict-transport-security',
        passed: !!headers['strict-transport-security'],
        detail: headers['strict-transport-security'] || 'MISSING — site vulnerable to protocol downgrade',
      },
      {
        name: 'Content-Security-Policy (CSP)',
        header: 'content-security-policy',
        passed: !!headers['content-security-policy'],
        detail: headers['content-security-policy']?.substring(0, 100) || 'MISSING — vulnerable to XSS and data injection',
      },
      {
        name: 'X-Frame-Options',
        header: 'x-frame-options',
        passed: !!headers['x-frame-options'],
        detail: headers['x-frame-options'] || 'MISSING — vulnerable to clickjacking',
      },
      {
        name: 'X-Content-Type-Options',
        header: 'x-content-type-options',
        passed: headers['x-content-type-options'] === 'nosniff',
        detail: headers['x-content-type-options'] || 'MISSING — MIME type sniffing possible',
      },
      {
        name: 'Referrer-Policy',
        header: 'referrer-policy',
        passed: !!headers['referrer-policy'],
        detail: headers['referrer-policy'] || 'MISSING — referrer info may leak',
      },
      {
        name: 'Permissions-Policy',
        header: 'permissions-policy',
        passed: !!headers['permissions-policy'],
        detail: headers['permissions-policy']?.substring(0, 100) || 'MISSING — browser features not restricted',
      },
      {
        name: 'X-XSS-Protection',
        header: 'x-xss-protection',
        passed: !!headers['x-xss-protection'],
        detail: headers['x-xss-protection'] || 'MISSING — legacy XSS filter not set (modern browsers use CSP)',
      },
    ];

    const passed = checks.filter(c => c.passed).length;
    const score = Math.round((passed / checks.length) * 100);
    let grade = 'F';
    if (score >= 85) grade = 'A';
    else if (score >= 70) grade = 'B';
    else if (score >= 50) grade = 'C';
    else if (score >= 30) grade = 'D';

    const report = [
      `=== SECURITY HEADERS AUDIT: ${target} ===`,
      ``,
      `Overall Score: ${score}/100 (Grade: ${grade})`,
      `${passed}/${checks.length} security headers present`,
      ``,
      `--- DETAILED RESULTS ---`,
      ...checks.map(c => `\n${c.passed ? '✓' : '✗'} ${c.name}\n   ${c.detail}`),
      ``,
      `--- RECOMMENDATIONS ---`,
      ...checks.filter(c => !c.passed).map(c => `• Add ${c.name} header`),
      ...(checks.filter(c => !c.passed).length === 0 ? ['• All security headers present — excellent configuration!'] : []),
    ].join('\n');

    return {
      score,
      grade,
      checks,
      report,
      summary: `Security headers audit on ${target}: score ${score}/100 (Grade ${grade}), ${passed}/${checks.length} headers present. Full report on screen.`,
    };
  } catch (e) {
    return {
      error: e.message,
      report: `=== SECURITY HEADERS AUDIT: ${target} ===\n\nError: ${e.message}`,
      summary: `Security audit failed for ${target} — ${e.message}`,
    };
  }
}

// === VULNERABILITY SCAN ===
async function vulnScan(target) {
  const url = target.startsWith('http') ? target : `https://${target}`;
  const findings = [];

  try {
    const res = await fetch(url, { method: 'GET', redirect: 'follow' });
    const headers = {};
    res.headers.forEach((value, key) => { headers[key.toLowerCase()] = value; });
    const body = await res.text();

    // Check 1: Security headers (reuse logic)
    if (!headers['strict-transport-security']) {
      findings.push({ severity: 'High', issue: 'Missing HSTS header', detail: 'Site is vulnerable to protocol downgrade attacks.' });
    }
    if (!headers['content-security-policy']) {
      findings.push({ severity: 'High', issue: 'Missing Content-Security-Policy', detail: 'Site is vulnerable to XSS and data injection attacks.' });
    }
    if (!headers['x-frame-options']) {
      findings.push({ severity: 'Medium', issue: 'Missing X-Frame-Options', detail: 'Site may be vulnerable to clickjacking.' });
    }
    if (!headers['x-content-type-options']) {
      findings.push({ severity: 'Low', issue: 'Missing X-Content-Type-Options', detail: 'Browser may sniff MIME types.' });
    }

    // Check 2: Server version disclosure
    if (headers['server']) {
      findings.push({ severity: 'Low', issue: 'Server version disclosed', detail: `Server header reveals: ${headers['server']}` });
    }
    if (headers['x-powered-by']) {
      findings.push({ severity: 'Medium', issue: 'Technology stack disclosed', detail: `X-Powered-By reveals: ${headers['x-powered-by']}` });
    }

    // Check 3: HTTPS redirect
    if (url.startsWith('https://') && res.redirected && res.url.startsWith('http://')) {
      findings.push({ severity: 'High', issue: 'No HTTPS redirect', detail: 'Site does not redirect HTTP to HTTPS.' });
    }

    // Check 4: Check for exposed sensitive paths in HTML
    const sensitivePatterns = [
      { pattern: /api[_-]?key/i, label: 'API key exposed in page source' },
      { pattern: /password\s*[:=]\s*['"]\s*[^'"]+\s*['"]/i, label: 'Password-like string in page source' },
      { pattern: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/, label: 'Private key in page source' },
      { pattern: /(?:aws_access_key_id|aws_secret_access_key)/i, label: 'AWS credentials in page source' },
    ];

    for (const { pattern, label } of sensitivePatterns) {
      if (pattern.test(body)) {
        findings.push({ severity: 'Critical', issue: label, detail: 'Sensitive data detected in page source.' });
      }
    }

    // Check 5: Cookie security
    const cookies = headers['set-cookie'];
    if (cookies) {
      if (!/secure/i.test(cookies)) {
        findings.push({ severity: 'Medium', issue: 'Cookies missing Secure flag', detail: 'Cookies can be transmitted over HTTP.' });
      }
      if (!/httponly/i.test(cookies)) {
        findings.push({ severity: 'Medium', issue: 'Cookies missing HttpOnly flag', detail: 'Cookies accessible via JavaScript (XSS risk).' });
      }
      if (!/samesite/i.test(cookies)) {
        findings.push({ severity: 'Low', issue: 'Cookies missing SameSite flag', detail: 'Cookies may be sent in cross-site requests.' });
      }
    }

    // Check 6: HTTPS certificate (basic check via fetch success)
    if (url.startsWith('https://')) {
      // If we got here, the TLS handshake succeeded
      findings.length === 0 && findings.push({ severity: 'Info', issue: 'No issues found', detail: 'TLS certificate is valid and HTTPS is active.' });
    }

    const severityOrder = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 };
    findings.sort((a, b) => (severityOrder[a.severity] || 5) - (severityOrder[b.severity] || 5));

    const critical = findings.filter(f => f.severity === 'Critical').length;
    const high = findings.filter(f => f.severity === 'High').length;
    const medium = findings.filter(f => f.severity === 'Medium').length;
    const low = findings.filter(f => f.severity === 'Low').length;

    const report = [
      `=== VULNERABILITY SCAN: ${target} ===`,
      ``,
      `Findings: ${critical} Critical, ${high} High, ${medium} Medium, ${low} Low`,
      ``,
      ...findings.map(f => `[${f.severity}] ${f.issue}\n  ${f.detail}\n`),
    ].join('\n');

    return {
      findings,
      report,
      summary: `Vulnerability scan on ${target}: ${findings.length} findings — ${critical} critical, ${high} high, ${medium} medium, ${low} low. Full report on screen.`,
    };
  } catch (e) {
    return {
      error: e.message,
      report: `=== VULNERABILITY SCAN: ${target} ===\n\nError: ${e.message}`,
      summary: `Vulnerability scan failed for ${target} — ${e.message}`,
    };
  }
}
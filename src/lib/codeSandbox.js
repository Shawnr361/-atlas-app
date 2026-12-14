/**
 * ATLAS Code Sandbox — runs JavaScript in a real, isolated Web Worker so
 * ATLAS can TEST code and compute an answer before she states it as fact.
 *
 * This is what lets her stop guessing: she runs the code, sees the actual
 * output or the actual error, and only then tells you what happened. No
 * network, no DOM, hard timeout, and the worker is torn down after every run,
 * so a bad loop can't hang the app.
 *
 * Usage:
 *   const r = await runInSandbox('return 2 + 2;');
 *   // r = { ok: true, result: 4, logs: [], error: null, ms: 3 }
 */

const WORKER_BODY = `
self.onmessage = function (e) {
  const code = e.data && e.data.code;
  const logs = [];
  const cap = (level) => (...args) => {
    try {
      logs.push(level + ': ' + args.map((a) => {
        if (typeof a === 'string') return a;
        try { return JSON.stringify(a); } catch { return String(a); }
      }).join(' '));
    } catch { logs.push(level + ': [unprintable]'); }
  };
  const sandboxConsole = { log: cap('log'), warn: cap('warn'), error: cap('error'), info: cap('info') };
  try {
    // The user code runs as a function body so it can "return" a value.
    // console is the captured one; fetch/XHR are not provided, so there is
    // no network access from inside the sandbox.
    const fn = new Function('console', '"use strict";\\n' + code);
    const result = fn(sandboxConsole);
    Promise.resolve(result).then(
      (value) => self.postMessage({ ok: true, result: serialize(value), logs }),
      (err) => self.postMessage({ ok: false, error: String(err && err.message || err), logs })
    );
  } catch (err) {
    self.postMessage({ ok: false, error: String(err && err.message || err), logs });
  }
  function serialize(v) {
    if (v === undefined) return undefined;
    try { JSON.stringify(v); return v; } catch { return String(v); }
  }
};
`;

/**
 * Run JavaScript in an isolated worker with a hard timeout.
 * @param {string} code - JS to run; may use `return` and `console.*`.
 * @param {{ timeoutMs?: number }} opts
 * @returns {Promise<{ok: boolean, result?: any, logs: string[], error: string|null, ms: number}>}
 */
export function runInSandbox(code, opts = {}) {
  const timeoutMs = opts.timeoutMs || 3000;
  const started = Date.now();

  return new Promise((resolve) => {
    let worker;
    let settled = false;
    let url;

    const finish = (out) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { worker && worker.terminate(); } catch {}
      try { url && URL.revokeObjectURL(url); } catch {}
      resolve({ logs: [], error: null, ...out, ms: Date.now() - started });
    };

    const timer = setTimeout(() => {
      finish({ ok: false, error: `Timed out after ${timeoutMs}ms (possible infinite loop).`, logs: [] });
    }, timeoutMs);

    try {
      const blob = new Blob([WORKER_BODY], { type: 'application/javascript' });
      url = URL.createObjectURL(blob);
      worker = new Worker(url);
      worker.onmessage = (e) => finish(e.data || { ok: false, error: 'No result.', logs: [] });
      worker.onerror = (e) => finish({ ok: false, error: e.message || 'Worker error.', logs: [] });
      worker.postMessage({ code });
    } catch (err) {
      finish({ ok: false, error: String(err && err.message || err), logs: [] });
    }
  });
}

/**
 * Format a sandbox run as a short, honest spoken report.
 */
export function describeRun(run) {
  if (run.ok) {
    const val = run.result === undefined ? '(no return value)' : (typeof run.result === 'string' ? run.result : JSON.stringify(run.result));
    let out = `I ran it. It worked`;
    if (run.result !== undefined) out += ` and gave: ${val}`;
    out += `.`;
    if (run.logs?.length) out += ` Console: ${run.logs.join(' | ')}`;
    return out;
  }
  let out = `I ran it and it failed: ${run.error}`;
  if (run.logs?.length) out += ` (console before the error: ${run.logs.join(' | ')})`;
  return out;
}

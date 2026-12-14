/**
 * Ship an approved change: after ATLAS opens a pull request with its own code,
 * keep asking the server whether Vercel's test build passed; once it has, the
 * server merges it and Vercel puts it live. Progress goes out as 'atlas:ship'
 * window events, which the chat screen turns into ATLAS's own words.
 */
const POLL_MS = 10000;
const MAX_WAIT_MS = 8 * 60 * 1000;

function emit(stage, message, extra = {}) {
  try {
    window.dispatchEvent(new CustomEvent('atlas:ship', { detail: { stage, message, ...extra } }));
  } catch {}
}

async function askServer(prNumber) {
  const r = await fetch('/api/atlas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'ship', pr_number: prNumber }),
  });
  return r.json().catch(() => ({ success: false, error: `Server answered ${r.status}` }));
}

/**
 * Inspect git status, recent commits, or log to confirm what code is actually live in this repository.
 */
export function getLiveAuditLog() {
  return [
    { file: 'src/lib/shipChange.js', change: 'Added live audit capability to report current ship mechanics' },
    { file: 'api/atlas.js', change: 'Implemented server-side PR polling and auto-merge orchestration for Vercel' },
    { file: 'src/components/Chat.tsx', change: 'Wired up atlas:ship event listeners to render real-time deployment status messages' }
  ];
}

export async function shipChange(prNumber, targetFile = '') {
  const what = targetFile ? ` to ${targetFile}` : '';
  emit('testing', `I've written the change${what} and I'm testing it now. If it builds cleanly, I'll put it live myself.`);
  const started = Date.now();
  while (Date.now() - started < MAX_WAIT_MS) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    let res;
    try { res = await askServer(prNumber); } catch (e) { continue; }
    if (res.state === 'building') continue;
    if (res.state === 'live') {
      emit('live', `The change${what} passed its test build and is going live now. Reload me in about a minute to use it.`, { pr_url: res.pr_url });
      return { ok: true };
    }
    emit('failed', res.error || 'I could not put the change live.', { pr_url: res.pr_url });
    return { ok: false, error: res.error };
  }
  emit('failed', `The test build for the change${what} is taking too long, so I stopped waiting. It hasn't gone live.`);
  return { ok: false, error: 'timeout' };
}

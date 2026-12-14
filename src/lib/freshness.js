// Keeps an open tab on the newest Atlas.
// A phone can keep an old copy of Atlas open for hours. When a new version goes live,
// that old copy asks for program pieces that no longer exist, so things like live
// detection fail. This reloads once when that happens, reloads when Tee comes back to
// the tab and a new version is out, and offers a reload while Tee is using it.
import React from 'react';

const RELOAD_KEY = 'atlas_last_auto_reload';
const current = () => (document.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute('src') || '');

function reloadOnce() {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
  if (Date.now() - last < 30000) return false;
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
  return true;
}

async function liveVersion() {
  try {
    const r = await fetch('/?v=' + Date.now(), { cache: 'no-store' });
    const html = await r.text();
    return (html.match(/\/assets\/index-[^"']+\.js/) || [])[0] || '';
  } catch { return ''; }
}

let offered = '';
async function check(fromReturn) {
  const mine = current();
  if (!mine) return;
  const live = await liveVersion();
  if (!live || mine.endsWith(live) || live.endsWith(mine)) return;
  if (fromReturn) { reloadOnce(); return; }
  if (offered === live) return;
  offered = live;
  const { toast } = await import('@/components/ui/use-toast');
  toast({
    title: 'Atlas has an update',
    description: 'Reload to get the newest version.',
    action: React.createElement('button', {
      onClick: () => window.location.reload(),
      onPointerDown: (e) => e.stopPropagation(),
      className: 'shrink-0 rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-2 py-1 text-[11px] text-cyan-100',
    }, 'Reload'),
  });
}

/** An old copy asking for a program piece that's gone: reload onto the new version. */
export function reloadIfStale(err) {
  const m = String(err?.message || err || '');
  if (/dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch dynamically/i.test(m)) return reloadOnce();
  return false;
}

export function keepFresh() {
  if (typeof window === 'undefined') return;
  // A missing program piece from an old copy: reload to the new one.
  window.addEventListener('vite:preloadError', (e) => { if (reloadOnce()) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(true); });
  setInterval(() => { if (document.visibilityState === 'visible') check(false); }, 3 * 60 * 1000);
}

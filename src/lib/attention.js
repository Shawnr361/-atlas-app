// When ATLAS needs you (a sign-in, a permission, a choice) it asks in a pop-up
// screen instead of burying it in a reply. Sign-ins always open the site's own
// page so you type your password there yourself; ATLAS never sees it.
import { notifyIfAway } from '@/lib/backgroundMode';

let nextId = 1;

/**
 * Shows the pop-up and resolves with the value of the button you tap
 * ('dismissed' if you close it).
 * actions: [{ label, value, href?, primary?, run? }]
 */
export function requestAttention({ title, body = '', actions = [], icon = 'alert' } = {}) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve('dismissed');
    const detail = { id: nextId++, title, body, icon, actions, resolve };
    window.dispatchEvent(new CustomEvent('atlas-attention', { detail }));
    notifyIfAway('ATLAS needs you', title);
  });
}

const siteName = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return 'this site'; } };

/** A site wants you signed in: open its own page in a new tab for you to sign in. */
export function askToSignIn(url, why = '') {
  const site = siteName(url);
  return requestAttention({
    icon: 'sign-in',
    title: `Sign in to ${site}`,
    body: `${why ? why + ' ' : ''}I'll open ${site}'s own page in a new tab. Sign in there yourself, then come back and ask me again. I never see your password.`,
    actions: [
      { label: `Open ${site}`, href: url, value: 'opened', primary: true },
      { label: 'Not now', value: 'later' },
    ],
  });
}

/** A browser permission (notifications, camera, microphone). */
export function askPermission({ title, body, allowLabel = 'Allow', run }) {
  return requestAttention({
    icon: 'permission',
    title,
    body,
    actions: [
      { label: allowLabel, value: 'allow', primary: true, run },
      { label: 'Not now', value: 'later' },
    ],
  });
}

/** A choice only you can make. options: [{ label, value }] */
export function askChoice(title, body, options) {
  return requestAttention({ icon: 'choice', title, body, actions: options.map((o, i) => ({ ...o, primary: i === 0 })) });
}

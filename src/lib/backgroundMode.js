// ATLAS background mode for the web app:
// - installs as a phone app (home-screen icon, full screen) via the manifest
//   and a service worker;
// - keeps working on a request while you switch to another app or tab, and
//   sends a notification when the reply is ready;
// - can keep the screen awake during long tasks.
// A web app can't keep running after the phone closes or freezes it; that
// needs a native app.

let registration = null;

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return registration;
  } catch (e) {
    console.warn('[ATLAS] Service worker not registered:', e?.message || e);
    return null;
  }
}

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notificationsEnabled() {
  return notificationsSupported() && Notification.permission === 'granted';
}

/** Must run straight from a tap (browsers only ask after a user action). */
export async function requestNotifications() {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}

export const NOTIFY_REQUEST = /\b(turn on|enable|allow|switch on|activate)\b.*\bnotifications?\b|\bnotify me\b|\bbackground mode\b|\bwork in the background\b/i;

/** Shows a notification only when ATLAS is not on screen. */
export async function notifyIfAway(title, body) {
  if (!notificationsEnabled() || document.visibilityState === 'visible') return false;
  const text = String(body || '').replace(/[*_#`]/g, '').slice(0, 180);
  try {
    const reg = registration || (await navigator.serviceWorker?.getRegistration?.());
    if (reg?.showNotification) {
      await reg.showNotification(title, { body: text, icon: '/atlas-icon-192.png', badge: '/atlas-icon-192.png', tag: 'atlas-reply', renotify: true });
    } else {
      new Notification(title, { body: text, icon: '/atlas-icon-192.png' });
    }
    return true;
  } catch {
    return false;
  }
}

let wakeLock = null;
/** Keeps the screen on while ATLAS works on something long. */
export async function holdScreenAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener?.('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {}
}

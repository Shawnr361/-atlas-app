// ATLAS's eyes: what the camera sees right now, and the last picture taken.
// The camera screen registers itself here while it is open, so any question Tee asks,
// by voice or text, can go to a picture-capable model together with the current frame.
// The last capture is kept for 15 minutes, so "what's in this picture?" still works
// after the camera screen is closed.
import { orRequest } from '@/lib/atlasBrain';

let camera = null; // { grab: () => dataUrl|null, objects: () => [{label, score}] }
let last = null; // { dataUrl, at, answer }
const KEEP_MS = 15 * 60 * 1000;

export function registerCamera(api) {
  camera = api;
  return () => { if (camera === api) camera = null; };
}
export const cameraOpen = () => !!camera;

export function rememberImage(dataUrl, answer = '') {
  if (dataUrl) last = { dataUrl, at: Date.now(), answer: String(answer || '').slice(0, 600) };
}
export function noteAnswer(answer) {
  if (last) last.answer = String(answer || '').slice(0, 600);
}
export function lastImage() {
  return last && Date.now() - last.at < KEEP_MS ? last : null;
}

/** Shrinks a frame so it uploads fast on a phone connection: 640px, JPEG 0.65 (about 40 KB). */
export function frameFrom(source, max = 640, quality = 0.65) {
  try {
    const w0 = source.videoWidth || source.naturalWidth || source.width;
    const h0 = source.videoHeight || source.naturalHeight || source.height;
    if (!w0 || !h0) return null;
    const scale = Math.min(1, max / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * scale);
    c.height = Math.round(h0 * scale);
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } catch { return null; }
}

export function describeObjects(objs = []) {
  const counts = {};
  for (const o of objs) counts[o.label] = (counts[o.label] || 0) + 1;
  return Object.entries(counts).map(([k, n]) => (n > 1 ? `${n} ${k}s` : k)).join(', ');
}

const ABOUT_PICTURE = /\b(picture|photo|pic|image|snap(shot)?|camera|captured?|screen ?shot|frame)\b|\b(you see|do you see|can you see|in (it|this|that|there)|on (it|this|that))\b/i;
const QUESTIONISH = /\?\s*$|^(what|what's|whats|who|whose|which|where|how|is|are|can|could|does|do|tell|describe|identify|read|explain|name|count|look|check|see)\b/i;
const NOT_ABOUT_VIEW = /\b(close|exit|stop|turn off|open|go to|navigate|remember|forget|weather|time|date|news)\b/i;
const COMMAND = /^(please\s+)?(close|exit|stop|turn off|hide|open|go to|navigate|remember|forget)\b/i;
const VIEW_WORDS = /\b(this|that|these|those|it|here|there|see|seeing|look|looking|thing|things|object|item|front|holding|pointing|showing)\b/i;

/**
 * Picks the picture a message is about, or null.
 * Camera open: the live frame (or the photo on screen) for any question about what's there.
 * Camera closed: the last photo, when the message mentions a picture or what Atlas saw.
 */
export function imageForQuestion(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  if (camera) {
    if (COMMAND.test(t)) return null;
    if (NOT_ABOUT_VIEW.test(t) && !ABOUT_PICTURE.test(t)) return null;
    if (!ABOUT_PICTURE.test(t) && !(QUESTIONISH.test(t) && VIEW_WORDS.test(t))) return null;
    const dataUrl = camera.grab?.();
    if (dataUrl) return { dataUrl, live: true, seen: describeObjects(camera.objects?.() || []) };
  }
  const prev = lastImage();
  if (prev && ABOUT_PICTURE.test(t)) return { dataUrl: prev.dataUrl, live: false, seen: '', earlier: prev.answer };
  return null;
}

const VISION_SOUL = `You are Atlas, Taiwo's personal AI. You speak as a warm Nigerian woman, in everyday Nigerian English, short and natural, because your words are read aloud. Call yourself Atlas or "I".`;
const VISION_RULES = `You are looking through Taiwo's phone camera. Answer what Taiwo asks about the picture directly and briefly, in plain words, the way you would say it out loud. Name what you can actually see. If the picture is too dark or blurry to tell, say so and suggest more light or a closer shot. Never claim you cannot see a picture: the picture is attached to this message.`;

/** Sends a question with a picture to a model that can see. Returns the answer text (⚠️… on failure). */
export async function askAboutImage(question, dataUrl, { seen = '', earlier = '', research = false } = {}) {
  const hints = [
    seen ? `My on-device detector currently labels: ${seen}.` : '',
    earlier ? `What I said about this picture earlier: ${earlier}` : '',
    research ? 'After naming what you see, add one short useful fact about the main thing.' : '',
  ].filter(Boolean).join('\n');
  // A short system prompt (not Atlas's full personality) keeps the picture call quick.
  const messages = [
    { role: 'system', content: VISION_SOUL + '\n\n' + VISION_RULES },
    { role: 'user', content: [
      { type: 'text', text: (hints ? hints + '\n\n' : '') + question },
      { type: 'image_url', image_url: { url: dataUrl } },
    ] },
  ];
  // fast: the server goes straight to Google's quickest picture model.
  return Promise.race([
    orRequest(messages, { max_tokens: research ? 350 : 250, fast: true }),
    new Promise((resolve) => setTimeout(() => resolve('⚠️ timeout: no answer about the picture after 35 seconds'), 35000)),
  ]);
}

/** Also shows an answer inside the open camera screen. */
export function showOnCamera(text) { try { camera?.show?.(text); } catch {} }

/** One line for the brain's context while the camera is open. */
export function cameraContextLine() {
  if (!camera) return '';
  const seen = describeObjects(camera.objects?.() || []);
  return seen
    ? `My camera is open right now and my on-device detector sees: ${seen}.`
    : 'My camera is open right now; my detector has not labelled anything yet.';
}

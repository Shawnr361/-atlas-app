/**
 * Silent error history — errors are logged here instead of displayed on screen.
 * Only surfaced when the user explicitly asks for the error log.
 */
const MAX_ENTRIES = 50;
let errors = [];

export function logError(message) {
  if (!message) return;
  errors.unshift({
    message,
    timestamp: new Date(),
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
  });
  if (errors.length > MAX_ENTRIES) errors = errors.slice(0, MAX_ENTRIES);
}

export function getErrorLog() {
  return [...errors];
}

export function clearErrorLog() {
  errors = [];
}
/**
 * Turns a long technical error into one short plain line, and keeps the full text
 * in the error log (tap Details to see it). Ordinary replies pass through unchanged.
 */
export function plainError(text) {
  if (typeof text !== 'string' || !text.startsWith('⚠️')) return text;
  if (/free-models-per-day|today's free AI allowance/i.test(text)) { logError(text); return "⚠️ I've used up today's free AI allowance. It resets at 1 AM Kaduna time."; }
  const technical = text.length > 160 || /[{}]|user_id|https?:\/\/|\b(404|429|500|502|503)\b|timed out/i.test(text);
  if (!technical) return text;
  logError(text);
  if (/brain|model|openrouter|chain/i.test(text)) return "⚠️ I couldn't reach my AI models just now. Try again in a minute.";
  if (/network|reach|fetch/i.test(text)) return "⚠️ I couldn't connect just now. Check your internet and try again.";
  return "⚠️ Something went wrong on my side. Tap Details to see what happened.";
}

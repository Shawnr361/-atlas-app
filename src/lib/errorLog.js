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
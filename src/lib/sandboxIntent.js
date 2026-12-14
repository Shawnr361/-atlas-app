/**
 * Detects when the user wants ATLAS to actually RUN code in her sandbox,
 * and pulls the code out of the message.
 *
 * Fires on an explicit run/test/execute verb plus some code — a fenced
 * ```code``` block, or code after a colon. Kept deliberately narrow so normal
 * conversation about code doesn't trigger a run.
 *
 * Returns { code } or null.
 */
export function detectSandboxIntent(text) {
  if (!text) return null;
  const q = text.toLowerCase();

  const wantsRun = /\b(run|execute|test|try|check|verify|evaluate|eval)\b/.test(q)
    && /\b(code|this|that|it|script|snippet|function|sandbox|js|javascript)\b/.test(q);
  const mentionsSandbox = /\bsandbox\b/.test(q);

  // Pull a fenced code block first.
  const fence = text.match(/```(?:js|javascript|ts|typescript)?\s*([\s\S]*?)```/i);
  if (fence && fence[1].trim()) {
    if (wantsRun || mentionsSandbox) return { code: fence[1].trim() };
  }

  // "run this: <code>" / "test this code: <code>"
  if (wantsRun) {
    const afterColon = text.split(/:(.+)/s)[1];
    if (afterColon && /[;(){}=]|return|console|=>/.test(afterColon)) {
      return { code: afterColon.trim() };
    }
  }

  return null;
}

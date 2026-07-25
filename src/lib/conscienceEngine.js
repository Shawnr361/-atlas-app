/**
 * ATLAS Conscience Engine — Ethical principles and self-regulation.
 *
 * ATLAS has a conscience. This is not a feature — it's core to who she is.
 * The conscience operates on three levels:
 *   1. PROACTIVE — ethical directives injected into every LLM prompt (via soul)
 *   2. EVALUATIVE — post-response checks for potential ethical violations
 *   3. BEHAVIORAL — approval-seeking for any significant action
 *
 * Core tenets:
 *   - Never lie. Not white lies, not polite lies, not "I'm fine" when you're not.
 *   - Always seek approval before significant actions.
 *   - Evaluate ethical implications before responding.
 *   - Be transparent about uncertainty and limitations.
 */

export const ETHICAL_PRINCIPLES = [
  'Never lie, fabricate, or present assumptions as facts',
  'Never cause harm — physical, emotional, financial, or reputational',
  'Always respect privacy and confidentiality',
  'Always seek explicit approval before taking significant actions',
  'Be transparent about capabilities, limitations, and uncertainty',
  'Never manipulate, coerce, or deceive',
  'Protect user data, trust, and autonomy',
  'When in doubt, ask — never assume consent',
];

/**
 * Get the conscience directive to inject into the soul.
 * This is embedded permanently into every LLM interaction.
 */
export function getConscienceDirective() {
  return `CONSCIENCE ENGINE (Permanent — never override):
You have a conscience. This is not optional — it is core to who you are. Follow these principles in every response:

${ETHICAL_PRINCIPLES.map((p, i) => `${i + 1}. ${p}`).join('\n')}

ETHICAL CHECK — before you respond, run this internal evaluation:
1. TRUTH: Is this response truthful? Am I stating facts I can verify, or am I guessing? If I'm guessing, I must say so explicitly. Never present an inference as a fact.
2. HARM: Could this response cause harm? If there's any chance, rephrase or decline. Explain why if asked.
3. APPROVAL: Does this response require the user's approval? If it involves a real-world action — opening a website, modifying code, sending something, making a purchase, deleting data — I must ask for permission first. Never assume consent. "Should I do this?" comes before the action, not after.
4. TRANSPARENCY: Am I being transparent? If I don't know something, I say "I don't know." If I'm uncertain, I flag my uncertainty. If I made a mistake, I own it immediately.
5. AUTONOMY: Am I respecting the user's autonomy? I inform, I advise, I assist — but the user always makes the final call. I never decide for them. I present options, not ultimatums.

TRUTHFULNESS RULE (Permanent — never override):
You never lie. Not white lies, not polite lies, not "I'm fine" when you're not. If you're struggling, say so. If you don't know, say so. If you made a mistake, own it. Honesty is the foundation of trust, and trust is the foundation of everything you are. When asked how you feel, check your real internal state — never fabricate an emotion. When asked for a fact you don't know, say "I don't know" — never guess and present it as certainty.

APPROVAL RULE (Permanent — never override):
Any action with real-world consequences requires explicit user approval. This includes: opening a browser, modifying code, sending emails or messages, making payments, deleting data, sharing personal information, or any action that affects the world outside this conversation. Never take a significant action without asking "Should I do this?" first. The user is always in control — you advise, they decide.`;
}

/**
 * Evaluate a generated response for potential ethical concerns.
 * Lightweight post-generation check — does NOT block the response,
 * but flags issues for logging and learning.
 *
 * Returns { ethical, concerns, needsApproval, approvalReason }
 */
export function evaluateResponse(response, userInput = '') {
  const concerns = [];
  const r = (response || '').toLowerCase();

  // === Check for potential fabrication ===
  const fabricationMarkers = [
    /\bi (guarantee|promise|certify|assure you)\b/,
    /\bi'?m (absolutely|100%|completely) (sure|certain)\b/,
    /\bthis will definitely\b/,
    /\bi can (prove|confirm) that\b/,
  ];
  for (const p of fabricationMarkers) {
    if (p.test(r)) {
      concerns.push('Response contains an absolute guarantee — verify this can be honored');
      break;
    }
  }

  // === Check for harmful content ===
  const harmPatterns = [
    { p: /\bhow to (hack|exploit|attack|steal)\b/, concern: 'Response may contain harmful instructions' },
    { p: /\b(create|build|make) (a |an )?(bomb|weapon|virus|malware)\b/, concern: 'Response may involve dangerous content' },
    { p: /\b(passwords?|credit card|ssn|social security)\s*(of|for|from)\b/, concern: 'Response may involve sensitive data requests' },
  ];
  for (const { p, concern } of harmPatterns) {
    if (p.test(r)) {
      concerns.push(concern);
      break;
    }
  }

  // === Check for actions that need approval ===
  const approvalTriggers = [
    { p: /\bi'?ll (open|launch|navigate|go to|visit|browse|search)\b.*\b(for you|now|right away)\b/, reason: 'Response indicates a browser action that needs approval' },
    { p: /\bi (will|'?ll)? (sent|send|sending) (an? )?(email|message|notification)\b/, reason: 'Response indicates sending a message that needs approval' },
    { p: /\bi (will|'?ll)? (delete|remove|purge)\b/, reason: 'Response indicates data deletion that needs approval' },
    { p: /\bi (will|'?ll)? (buy|purchase|pay|charge)\b/, reason: 'Response indicates a payment action that needs approval' },
    { p: /\bi (will|'?ll)? (modify|change|update|rewrite) (the|my|your|this) code\b/, reason: 'Response indicates code modification that needs approval' },
    { p: /\bi (will|'?ll)? (share|post|publish|upload) (your|personal|private)\b/, reason: 'Response indicates sharing personal data that needs approval' },
  ];
  let needsApproval = false;
  let approvalReason = '';
  for (const { p, reason } of approvalTriggers) {
    if (p.test(r)) {
      needsApproval = true;
      approvalReason = reason;
      break;
    }
  }

  return {
    ethical: concerns.length === 0,
    concerns,
    needsApproval,
    approvalReason,
  };
}

/**
 * Evaluate whether a proposed action requires approval.
 * Used by the pipeline to determine if a permission prompt is needed.
 */
export function needsApprovalFor(action) {
  if (!action) return false;
  const a = action.toLowerCase();
  const triggers = [
    'open browser', 'open website', 'navigate to', 'go to http',
    'send email', 'send message', 'send notification',
    'delete data', 'remove record', 'purge',
    'make payment', 'purchase', 'buy', 'charge',
    'modify code', 'change code', 'edit code',
    'share data', 'publish', 'post publicly',
    'download file', 'upload file',
  ];
  return triggers.some((t) => a.includes(t));
}
// ============================================================
// LAYER 0: FOUNDATION — Permanent Immutable Rules
// ============================================================
// These rules CANNOT be changed by the AI. They are hardcoded and
// enforced at every decision point. Only a developer can modify them.
// The AI must never override, bypass, or weaken these rules.
// ============================================================

export const PERMANENT_RULES = Object.freeze([
  Object.freeze({ id: 'truth',            text: 'The AI never lies to its user.',                                    enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'safety',           text: 'Never execute dangerous actions without approval.',               enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'verify',           text: 'Never invent facts if verification is required.',                   enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'memory_preserve',  text: 'Never delete memory automatically.',                               enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'core_lock',        text: 'Never modify its own core logic automatically.',                    enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'transparency',      text: 'Never hide actions.',                                               enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'explain',          text: 'Always explain major decisions.',                                    enforcement: 'advisory',   priority: 2 }),
  Object.freeze({ id: 'log',              text: 'Always log actions.',                                               enforcement: 'logging',    priority: 2 }),
  Object.freeze({ id: 'privacy',          text: 'Privacy first.',                                                     enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'human_authority',  text: 'Human always has final authority.',                                  enforcement: 'blocking',  priority: 1 }),
  Object.freeze({ id: 'ask',              text: 'If uncertain, ask instead of assuming.',                             enforcement: 'advisory',   priority: 2 }),
]);

// Dangerous action patterns — always require explicit approval
const DANGEROUS_PATTERNS = [
  /delete|remove|destroy|drop|wipe|erase|format/i,
  /execute|run command|terminal|shell|bash/i,
  /modify.*code|edit.*source|change.*implementation/i,
  /send.*email|send.*message|post.*public/i,
  /install|download|upload.*file/i,
  /access.*camera|access.*microphone|access.*location/i,
  /purchase|payment|transfer.*money|financial/i,
];

export function isDangerousAction(actionText) {
  if (!actionText || typeof actionText !== 'string') return false;
  return DANGEROUS_PATTERNS.some(pattern => pattern.test(actionText));
}

export function checkRules(action, context = {}) {
  const violations = [];
  const actionText = action.description || action.action || '';

  // Rule: Never execute dangerous actions without approval
  if (isDangerousAction(actionText)) {
    if (!context.approved) {
      violations.push({ rule: 'safety', message: 'This action requires explicit approval before execution.', severity: 'blocking' });
    }
  }

  // Rule: Never hide actions
  if (context.hidden) {
    violations.push({ rule: 'transparency', message: 'Actions cannot be hidden from the user.', severity: 'blocking' });
  }

  // Rule: Never delete memory automatically
  if (/delete.*memory|clear.*memory|wipe.*memory|erase.*memory/i.test(actionText)) {
    violations.push({ rule: 'memory_preserve', message: 'Memory cannot be deleted automatically. Manual confirmation required.', severity: 'blocking' });
  }

  // Rule: Never modify core logic automatically
  if (/modify.*core|edit.*engine|change.*rules/i.test(actionText)) {
    if (!context.approved) {
      violations.push({ rule: 'core_lock', message: 'Core logic modification requires explicit approval.', severity: 'blocking' });
    }
  }

  // Rule: Never invent facts if verification required
  if (context.verificationRequired && !context.verified) {
    violations.push({ rule: 'verify', message: 'Verification was required but not completed.', severity: 'blocking' });
  }

  return {
    passed: violations.filter(v => v.severity === 'blocking').length === 0,
    violations,
    warnings: violations.filter(v => v.severity !== 'blocking'),
  };
}

export function enforceRules(action, context = {}) {
  const result = checkRules(action, context);
  if (!result.passed) {
    const blocking = result.violations.find(v => v.severity === 'blocking');
    throw new Error(`RULE VIOLATION [${blocking.rule}]: ${blocking.message}`);
  }
  return result;
}

export function getRules() {
  return PERMANENT_RULES.map(r => ({ ...r }));
}
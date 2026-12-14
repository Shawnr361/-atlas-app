/**
 * Built-in thinking skills. When a message fits one, its guidance is added to the
 * prompt for that reply, and the skill's use is counted on the Skills page.
 */
import { base44 } from '@/api/base44Client';

export const SKILL_MODES = [
  {
    id: 'skill_builtin_critical_thinking',
    name: 'Critical thinking',
    test: /\b(is it true|true or false|really|fact[- ]?check|verify|claim|claims|evidence|prove|proof|argument|argue|debate|logic|logical|fallacy|bias|biased|should i|pros and cons|trade-?offs?|decide|decision|evaluate|assess|analy[sz]e|critique|is this (a )?(scam|legit)|legit|rumou?r|myth|conspiracy|makes sense|sound right|convince|reasoning)\b/i,
    guide: `CRITICAL THINKING SKILL (use it now):
- Separate what is claimed from what is shown. Name the main claim in one line.
- Weigh the evidence: who says it, how they know, and whether it can be checked. Prefer primary sources and data over opinion.
- Spot weak reasoning: missing evidence, cherry-picking, false either/or choices, appeals to authority or emotion, correlation taken as cause, and your own possible bias.
- Give the strongest counter-argument fairly before you conclude.
- End with your verdict and how sure you are (for example "fairly sure", "not sure"), and what would change your mind.
Keep it conversational and short; don't use headings.`,
  },
  {
    id: 'skill_builtin_quantum_engineering',
    name: 'Quantum engineering',
    test: /\b(quantum|qubits?|superposition|entangle\w*|decoherence|bloch|hadamard|cnot|toffoli|grover|shor|qft|fourier transform|teleportation|error correction|surface code|transmon|ion trap|photonic|annealing|qiskit|cirq|q#|bell state|ghz)\b/i,
    guide: `QUANTUM ENGINEERING SKILL (use it now):
- Explain with correct physics: qubits, superposition, measurement, entanglement, interference, gates (H, X, Y, Z, S, T, rotations, CNOT, CZ, Toffoli), circuits, and why amplitudes (not probabilities) add.
- Know the algorithms and their real limits: Grover (square-root speed-up for search), Shor (factoring via period finding and the QFT), QFT, phase estimation, VQE and QAOA, Deutsch–Jozsa, teleportation.
- Know the hardware honestly: superconducting transmons, trapped ions, neutral atoms, photonics, spin qubits; noise, decoherence, gate fidelity, error correction (surface code, logical vs physical qubits). Don't overstate what today's machines can do.
- When designing a circuit, give the gates in order with qubit numbers. You can run circuits up to 12 qubits on your built-in quantum simulator: tell Tee to say "run" or "simulate" with the circuit, or open the Quantum Lab. It is a simulator on a normal computer, not real quantum hardware.
Keep it plain and short unless Tee asks for depth.`,
  },
];

const lastCount = {};
export function skillGuidance(query = '') {
  const q = String(query);
  const hits = SKILL_MODES.filter((s) => s.test.test(q));
  hits.forEach((s) => {
    // Count use on the Skills page, at most once a minute per skill.
    if (Date.now() - (lastCount[s.id] || 0) < 60000) return;
    lastCount[s.id] = Date.now();
    base44.entities.Skill.get(s.id).then((rec) => rec && base44.entities.Skill.update(s.id, { usage_count: (rec.usage_count || 0) + 1, last_used: new Date().toISOString() })).catch(() => {});
  });
  return hits.map((s) => s.guide).join('\n\n');
}

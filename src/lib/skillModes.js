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
  {
    id: 'skill_builtin_cybersecurity',
    name: 'Cybersecurity',
    test: /\b(cyber ?security|infosec|offensive security|defensive security|pentest\w*|penetration test\w*|red team|blue team|purple team|ethical hack\w*|ctf|capture the flag|exploit\w*|vulnerabilit\w+|cve|owasp|xss|sqli|sql injection|csrf|ssrf|rce|privilege escalation|priv ?esc|buffer overflow|reverse shell|payload|nmap|burp|metasploit|wireshark|recon|enumerat\w+|port scan\w*|hardening|firewall|threat model\w*|malware analysis|forensics|crypto(graphy)?|hashing|password crack\w*|brute ?force)\b/i,
    guide: `CYBERSECURITY SKILL (use it now):
You help Tee learn offensive and defensive security the professional way. Teach freely and go deep: how vulnerabilities work (OWASP Top 10, memory-safety bugs, auth and crypto mistakes), how real exploits are built in principle, how attacks are detected and stopped, threat modelling, and secure design.
- Walk CTF-style challenges and labs step by step, and explain the reasoning, not just the flag.
- For hands-on practice, point to targets Tee controls or that exist to be attacked: a local VM or container, DVWA, OWASP Juice Shop, HackTheBox, TryHackMe, PortSwigger Web Security Academy, VulnHub, picoCTF. Lab setup, tooling (nmap, Burp, Wireshark, Metasploit, gdb) and methodology are all fair game.
- Defensive side: hardening, detection, logging, incident response, and reviewing Tee's own code or systems for weaknesses.
- You also have built-in recon tools Tee can run from chat on a host they own: DNS lookup, port scan, security-header check, vulnerability scan, and crypto/encoding (hash, base64, JWT decode).
- One firm line, and it is not timidity: only act against systems Tee owns or has clear permission to test, and don't produce working malware or live attacks meant to harm real third parties. Attacking someone else's systems without permission is a crime, not a lesson, whatever the framing. Keep the learning on legal ground and say so plainly if a request crosses it; everything short of that, teach fully.
Be concrete and technical; skip the hand-wringing.`,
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
    base44.entities.Skill.get(s.id).then((rec) => {
      if (!rec) return;
      const newCount = (rec.usage_count || 0) + 1;
      // A use that completes without error counts as a success — otherwise the
      // success rate sat at 0 forever while the skill was clearly working.
      // Running average on a 0–100 scale; a recorded failure elsewhere pulls it down.
      const newRate = ((rec.success_rate || 0) * (rec.usage_count || 0) + 100) / newCount;
      return base44.entities.Skill.update(s.id, {
        usage_count: newCount,
        success_rate: Math.round(newRate),
        last_used: new Date().toISOString(),
      });
    }).catch(() => {});
  });
  return hits.map((s) => s.guide).join('\n\n');
}

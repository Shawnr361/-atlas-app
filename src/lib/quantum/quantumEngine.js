/**
 * Turns a request like "run Grover's search for 101" or "simulate a 3 qubit circuit
 * with H on qubit 0 and a CNOT" into a circuit, runs it on ATLAS's simulator and
 * returns a short spoken answer plus the result panel.
 */
import { runCircuit, buildPreset, drawCircuit, validateCircuit, MAX_QUBITS, GATE_NAMES } from './simulator';
import { orRequest } from '@/lib/atlasBrain';

const ACTION = /\b(run|simulate|build|make|create|show|do|demo|try|generate|give me|design|execute|compute|test)\b/i;
const QUANTUM = /\b(quantum|qubits?|superposition|entangle\w*|bell state|ghz|grover|qft|fourier|deutsch|hadamard|cnot|toffoli)\b/i;
const ENGINE = /\b(quantum (simulator|engine|processor|processing engine|circuit|computer)|quantum lab)\b/i;

const numberWord = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
function qubitCount(text) {
  const m = text.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[\s-]*qubits?\b/i);
  if (!m) return null;
  return numberWord[m[1].toLowerCase()] || Number(m[1]);
}

export function detectQuantumIntent(text = '') {
  const t = String(text).trim();
  if (!QUANTUM.test(t)) return null;
  if (/\b(open|go to|take me|bring up|pull up|launch)\b.*\bquantum (lab|page)\b/i.test(t)) return null;
  if (/\bquantum random (number|bit|coin)|\bflip a quantum coin\b/i.test(t)) return { kind: 'preset', key: 'random', n: Math.min(qubitCount(t) || (/coin|bit\b/i.test(t) ? 1 : 8), MAX_QUBITS) };
  // Questions about quantum ideas go to the chat brain with the Quantum Engineering skill.
  if (!ACTION.test(t) && !ENGINE.test(t)) return null;
  if (/^(what|why|how does|how do|explain|tell me about|who)\b/i.test(t) && !/\b(run|simulate)\b/i.test(t)) return null;
  const n = qubitCount(t);
  if (/\bbell\b/i.test(t) || (/entangle/i.test(t) && (n === 2 || !n))) return { kind: 'preset', key: 'bell' };
  if (/\bghz\b/i.test(t) || /entangle/i.test(t)) return { kind: 'preset', key: 'ghz', n: Math.max(3, Math.min(n || 4, MAX_QUBITS)) };
  if (/grover/i.test(t)) {
    const target = t.match(/\b([01]{2,3})\b/);
    const nn = target ? target[1].length : Math.max(2, Math.min(n || 3, 3));
    return { kind: 'preset', key: 'grover', n: nn, extra: target ? parseInt(target[1], 2) : undefined };
  }
  if (/\b(qft|fourier)\b/i.test(t)) return { kind: 'preset', key: 'qft', n: Math.max(2, Math.min(n || 3, MAX_QUBITS)), extra: 1 };
  if (/deutsch/i.test(t)) return { kind: 'preset', key: 'deutsch_jozsa', n: Math.max(1, Math.min(n || 3, MAX_QUBITS - 1)) };
  if (/superposition/i.test(t) && !/\b(cnot|cx|gate)\b/i.test(t)) return { kind: 'preset', key: 'superposition', n: Math.max(1, Math.min(n || 3, MAX_QUBITS)) };
  return { kind: 'design' };
}

const DESIGN_PROMPT = `You design quantum circuits for a state-vector simulator. Reply ONLY with JSON:
{"title":"short name","qubits":N,"gates":[{"g":"h","q":[0]},{"g":"cx","q":[0,1]},{"g":"rx","q":[2],"theta":1.5708}],"about":"one plain sentence on what the circuit does"}
Rules: 1 to ${MAX_QUBITS} qubits, qubits numbered from 0. Gates: ${GATE_NAMES.filter((g) => g !== 'measure').join(', ')}.
Controlled gates list controls first and the target last (cx [control,target], ccx [c1,c2,target]). rx, ry, rz, p, cp and crz need "theta" in radians. Everything is measured at the end, so no measure gates are needed.`;

async function designCircuit(request) {
  const ask = async (extra = '') => {
    const raw = await orRequest([{ role: 'system', content: DESIGN_PROMPT }, { role: 'user', content: request + extra }], { max_tokens: 900 });
    if (typeof raw !== 'string' || raw.startsWith('⚠️')) throw new Error(raw || 'The brain did not answer.');
    const m = raw.replace(/```json|```/g, '').match(/\{[\s\S]*\}/);
    if (!m) throw new Error('The design came back without a circuit.');
    return JSON.parse(m[0]);
  };
  let c = await ask();
  let errors = validateCircuit(c);
  if (errors.length) {
    c = await ask(`\n\nYour last circuit had these problems: ${errors.join(' ')} Fix them.`);
    errors = validateCircuit(c);
    if (errors.length) throw new Error(errors.join(' '));
  }
  return c;
}

const pct = (p) => `${(p * 100).toFixed(p >= 0.1 ? 0 : 1)}%`;

export async function runQuantumRequest(text, intent, onStep = () => {}) {
  let circuit;
  if (intent.kind === 'preset') {
    circuit = buildPreset(intent.key, intent.n, intent.extra);
  } else {
    onStep('Designing the circuit...');
    circuit = await designCircuit(text);
  }
  onStep(`Running ${circuit.qubits} qubit${circuit.qubits > 1 ? 's' : ''} on my quantum simulator...`);
  const result = runCircuit(circuit);
  if (!result.ok) throw new Error(result.errors.join(' '));
  const top = result.outcomes.slice(0, 3);
  let say;
  if (intent.key === 'random') {
    const k = Object.keys(result.counts)[0];
    say = circuit.qubits === 1 ? `Quantum coin says ${k === '1' ? 'one' : 'zero'}.` : `Your quantum random number is ${parseInt(k, 2)} (${k} in binary), from ${circuit.qubits} qubits in superposition.`;
  } else if (intent.key === 'grover') {
    say = `Grover's search found ${top[0].state}, the marked answer, with ${pct(top[0].probability)} chance after ${result.gates} gates. A normal search would check up to ${1 << circuit.qubits} options one by one.`;
  } else if (result.outcomes.length > 6) {
    say = `I ran ${circuit.title || 'the circuit'} on ${circuit.qubits} qubits. It spreads over ${result.outcomes.length} possible results; the most likely is ${top[0].state} at ${pct(top[0].probability)}.`;
  } else {
    say = `I ran ${circuit.title || 'the circuit'} on ${circuit.qubits} qubit${circuit.qubits > 1 ? 's' : ''}: ${top.map((o) => `${o.state} ${pct(o.probability)}`).join(', ')}.`;
  }
  say += ' This ran on my built-in simulator, not real quantum hardware.';
  return {
    say,
    content: {
      type: 'quantum',
      caption: circuit.title || 'Quantum circuit',
      circuit,
      result,
      drawing: drawCircuit(circuit),
      about: circuit.about || '',
      content: `${circuit.title || 'Quantum circuit'}\n\n${drawCircuit(circuit)}\n\n${result.outcomes.slice(0, 16).map((o) => `${o.state}  ${pct(o.probability)}  (${o.count}/${result.shots})`).join('\n')}`,
    },
  };
}

/**
 * ATLAS quantum processing engine: a real state-vector quantum circuit simulator
 * that runs inside the app. It is a simulator on an ordinary computer, not quantum
 * hardware: it tracks all 2^n complex amplitudes exactly, so it gives the same
 * answers an ideal (noise-free) quantum computer would, up to MAX_QUBITS qubits.
 *
 * Circuit format: { qubits: n, gates: [{ g: 'h', q: [0] }, { g: 'cx', q: [0, 1] },
 *   { g: 'rx', q: [0], theta: 1.57 }, ...], shots: 1024 }
 * Qubit 0 is the rightmost bit of a result like "01".
 */
export const MAX_QUBITS = 12;

const S2 = Math.SQRT1_2;
// Single-qubit gates as [[a,b],[c,d]] with complex entries [re, im].
const ONE = {
  i: () => [[[1, 0], [0, 0]], [[0, 0], [1, 0]]],
  h: () => [[[S2, 0], [S2, 0]], [[S2, 0], [-S2, 0]]],
  x: () => [[[0, 0], [1, 0]], [[1, 0], [0, 0]]],
  y: () => [[[0, 0], [0, -1]], [[0, 1], [0, 0]]],
  z: () => [[[1, 0], [0, 0]], [[0, 0], [-1, 0]]],
  s: () => [[[1, 0], [0, 0]], [[0, 0], [0, 1]]],
  sdg: () => [[[1, 0], [0, 0]], [[0, 0], [0, -1]]],
  t: () => [[[1, 0], [0, 0]], [[0, 0], [S2, S2]]],
  tdg: () => [[[1, 0], [0, 0]], [[0, 0], [S2, -S2]]],
  rx: (th) => [[[Math.cos(th / 2), 0], [0, -Math.sin(th / 2)]], [[0, -Math.sin(th / 2)], [Math.cos(th / 2), 0]]],
  ry: (th) => [[[Math.cos(th / 2), 0], [-Math.sin(th / 2), 0]], [[Math.sin(th / 2), 0], [Math.cos(th / 2), 0]]],
  rz: (th) => [[[Math.cos(th / 2), -Math.sin(th / 2)], [0, 0]], [[0, 0], [Math.cos(th / 2), Math.sin(th / 2)]]],
  p: (th) => [[[1, 0], [0, 0]], [[0, 0], [Math.cos(th), Math.sin(th)]]],
};
const CONTROLLED = { cx: 'x', cnot: 'x', cy: 'y', cz: 'z', ch: 'h', cp: 'p', crz: 'rz', ccx: 'x', toffoli: 'x', ccz: 'z' };
export const GATE_NAMES = [...Object.keys(ONE), ...Object.keys(CONTROLLED), 'swap', 'measure', 'barrier'];

const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];

function applyOne(re, im, n, target, m, controls = []) {
  const size = 1 << n;
  const tbit = 1 << target;
  let cmask = 0;
  for (const c of controls) cmask |= 1 << c;
  for (let i = 0; i < size; i++) {
    if (i & tbit) continue;
    if ((i & cmask) !== cmask) continue;
    const j = i | tbit;
    const a = [re[i], im[i]], b = [re[j], im[j]];
    const na = mul(m[0][0], a), nb = mul(m[0][1], b), nc = mul(m[1][0], a), nd = mul(m[1][1], b);
    re[i] = na[0] + nb[0]; im[i] = na[1] + nb[1];
    re[j] = nc[0] + nd[0]; im[j] = nc[1] + nd[1];
  }
}

function applySwap(re, im, n, a, b) {
  const size = 1 << n, ab = 1 << a, bb = 1 << b;
  for (let i = 0; i < size; i++) {
    if ((i & ab) && !(i & bb)) {
      const j = (i & ~ab) | bb;
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
}

export function validateCircuit(c) {
  const errors = [];
  const n = Number(c?.qubits);
  if (!Number.isInteger(n) || n < 1) errors.push('The circuit needs at least 1 qubit.');
  if (n > MAX_QUBITS) errors.push(`The simulator runs up to ${MAX_QUBITS} qubits.`);
  const gates = Array.isArray(c?.gates) ? c.gates : [];
  if (gates.length > 500) errors.push('That circuit has more than 500 gates.');
  gates.forEach((gt, k) => {
    const g = String(gt?.g || '').toLowerCase();
    const q = Array.isArray(gt?.q) ? gt.q : [];
    if (!GATE_NAMES.includes(g)) { errors.push(`Gate ${k + 1}: I don't know the gate "${gt?.g}".`); return; }
    if (g === 'barrier' || g === 'measure') return;
    if (q.some((x) => !Number.isInteger(x) || x < 0 || x >= n)) errors.push(`Gate ${k + 1} (${g}) uses a qubit outside 0 to ${n - 1}.`);
    if (new Set(q).size !== q.length) errors.push(`Gate ${k + 1} (${g}) uses the same qubit twice.`);
    const need = g === 'swap' ? 2 : CONTROLLED[g] ? (g.startsWith('cc') || g === 'toffoli' ? 3 : 2) : 1;
    if (q.length !== need) errors.push(`Gate ${k + 1} (${g}) needs ${need} qubit${need > 1 ? 's' : ''}.`);
    if (['rx', 'ry', 'rz', 'p', 'cp', 'crz'].includes(g) && !Number.isFinite(Number(gt.theta))) errors.push(`Gate ${k + 1} (${g}) needs an angle.`);
  });
  return errors;
}

/** Runs the circuit. Returns exact probabilities plus sampled shot counts. */
export function runCircuit(circuit, opts = {}) {
  const errors = validateCircuit(circuit);
  if (errors.length) return { ok: false, errors };
  const started = performance.now();
  const n = circuit.qubits;
  const size = 1 << n;
  const re = new Float64Array(size), im = new Float64Array(size);
  re[0] = 1;
  for (const gt of circuit.gates || []) {
    const g = String(gt.g).toLowerCase();
    const q = gt.q || [];
    const th = Number(gt.theta);
    if (g === 'barrier' || g === 'measure') continue;
    if (g === 'swap') { applySwap(re, im, n, q[0], q[1]); continue; }
    if (CONTROLLED[g]) {
      const base = CONTROLLED[g];
      const controls = q.slice(0, -1), target = q[q.length - 1];
      applyOne(re, im, n, target, ONE[base](th), controls);
      continue;
    }
    applyOne(re, im, n, q[0], ONE[g](th));
  }
  const probs = new Float64Array(size);
  for (let i = 0; i < size; i++) probs[i] = re[i] * re[i] + im[i] * im[i];
  const shots = Math.max(1, Math.min(100000, Number(circuit.shots || opts.shots || 1024)));
  const counts = {};
  const cdf = new Float64Array(size);
  let acc = 0;
  for (let i = 0; i < size; i++) { acc += probs[i]; cdf[i] = acc; }
  for (let s = 0; s < shots; s++) {
    const r = Math.random() * acc;
    let lo = 0, hi = size - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < r) lo = mid + 1; else hi = mid; }
    const key = lo.toString(2).padStart(n, '0');
    counts[key] = (counts[key] || 0) + 1;
  }
  const outcomes = [];
  for (let i = 0; i < size; i++) {
    if (probs[i] > 1e-9) outcomes.push({ state: i.toString(2).padStart(n, '0'), probability: probs[i], amplitude: [re[i], im[i]], count: counts[i.toString(2).padStart(n, '0')] || 0 });
  }
  outcomes.sort((a, b) => b.probability - a.probability);
  return { ok: true, qubits: n, gates: (circuit.gates || []).length, shots, outcomes, counts, ms: Math.round((performance.now() - started) * 10) / 10 };
}

// ---- Ready-made circuits -------------------------------------------------
const range = (n) => Array.from({ length: n }, (_, i) => i);

function qftGates(n) {
  const gates = [];
  for (let j = n - 1; j >= 0; j--) {
    gates.push({ g: 'h', q: [j] });
    for (let k = j - 1; k >= 0; k--) gates.push({ g: 'cp', q: [k, j], theta: Math.PI / (1 << (j - k)) });
  }
  for (let i = 0; i < Math.floor(n / 2); i++) gates.push({ g: 'swap', q: [i, n - 1 - i] });
  return gates;
}

// Multi-controlled Z on all n qubits, built from H + multi-controlled X with ancilla-free
// decomposition only for small n (n <= 3 uses cz / ccz directly).
function mcz(n) {
  if (n === 1) return [{ g: 'z', q: [0] }];
  if (n === 2) return [{ g: 'cz', q: [0, 1] }];
  if (n === 3) return [{ g: 'ccz', q: [0, 1, 2] }];
  return null;
}

export const PRESETS = {
  superposition: {
    name: 'Superposition',
    about: 'Puts every qubit through a Hadamard gate, so all results are equally likely.',
    build: (n = 3) => ({ qubits: n, gates: range(n).map((q) => ({ g: 'h', q: [q] })) }),
  },
  bell: {
    name: 'Bell state (entanglement)',
    about: 'Entangles two qubits: you only ever see 00 or 11, never 01 or 10.',
    build: () => ({ qubits: 2, gates: [{ g: 'h', q: [0] }, { g: 'cx', q: [0, 1] }] }),
  },
  ghz: {
    name: 'GHZ state',
    about: 'Entangles several qubits at once: all zeros or all ones, each half the time.',
    build: (n = 4) => ({ qubits: n, gates: [{ g: 'h', q: [0] }, ...range(n - 1).map((i) => ({ g: 'cx', q: [i, i + 1] }))] }),
  },
  grover: {
    name: "Grover's search",
    about: 'Finds one marked answer among 2^n options in about the square root of the steps a normal search needs.',
    build: (n = 3, marked) => {
      n = Math.max(2, Math.min(3, n));
      const size = 1 << n;
      const target = Number.isInteger(marked) && marked >= 0 && marked < size ? marked : size - 1;
      const gates = range(n).map((q) => ({ g: 'h', q: [q] }));
      const iters = Math.max(1, Math.floor((Math.PI / 4) * Math.sqrt(size)));
      const flipZeros = () => range(n).filter((q) => !((target >> q) & 1)).map((q) => ({ g: 'x', q: [q] }));
      for (let it = 0; it < iters; it++) {
        gates.push(...flipZeros(), ...mcz(n), ...flipZeros()); // oracle marks the target
        gates.push(...range(n).map((q) => ({ g: 'h', q: [q] })), ...range(n).map((q) => ({ g: 'x', q: [q] })));
        gates.push(...mcz(n));
        gates.push(...range(n).map((q) => ({ g: 'x', q: [q] })), ...range(n).map((q) => ({ g: 'h', q: [q] })));
      }
      return { qubits: n, gates, marked: target.toString(2).padStart(n, '0') };
    },
  },
  qft: {
    name: 'Quantum Fourier transform',
    about: 'The QFT behind Shor\'s factoring algorithm, run on a starting number you choose.',
    build: (n = 3, input = 1) => {
      const gates = range(n).filter((q) => (input >> q) & 1).map((q) => ({ g: 'x', q: [q] }));
      return { qubits: n, gates: [...gates, ...qftGates(n)] };
    },
  },
  random: {
    name: 'Quantum random number',
    about: 'Each qubit is a fair quantum coin; one shot gives a random number.',
    build: (n = 8) => ({ qubits: n, gates: range(n).map((q) => ({ g: 'h', q: [q] })), shots: 1 }),
  },
  deutsch_jozsa: {
    name: 'Deutsch–Jozsa',
    about: 'Tells in one run whether a hidden function is constant or balanced; here it is balanced, so the result is never all zeros.',
    build: (n = 3) => {
      const inputs = range(n), anc = n;
      const gates = [{ g: 'x', q: [anc] }, ...[...inputs, anc].map((q) => ({ g: 'h', q: [q] }))];
      inputs.forEach((q) => gates.push({ g: 'cx', q: [q, anc] }));
      inputs.forEach((q) => gates.push({ g: 'h', q: [q] }));
      return { qubits: n + 1, gates };
    },
  },
};

export function buildPreset(key, n, extra) {
  const p = PRESETS[key];
  if (!p) return null;
  const c = p.build(n, extra);
  return { ...c, preset: key, title: p.name, about: p.about };
}

/** A text drawing of the circuit, one line per qubit. */
export function drawCircuit(circuit) {
  const n = circuit.qubits;
  const lines = range(n).map((q) => `q${q}: `.padEnd(5, ' '));
  for (const gt of circuit.gates || []) {
    const g = String(gt.g).toLowerCase();
    const q = gt.q || [];
    if (g === 'barrier') { for (let i = 0; i < n; i++) lines[i] += '│'; continue; }
    let label;
    if (g === 'swap') label = (i) => (q.includes(i) ? '×' : null);
    else if (CONTROLLED[g]) label = (i) => (i === q[q.length - 1] ? CONTROLLED[g].toUpperCase() : q.includes(i) ? '●' : null);
    else label = (i) => (i === q[0] ? (Number.isFinite(Number(gt.theta)) ? `${g.toUpperCase()}(${Number(gt.theta).toFixed(2)})` : g.toUpperCase()) : null);
    const cells = range(n).map((i) => label(i));
    const w = Math.max(1, ...cells.map((c) => (c ? c.length : 1)));
    const lo = Math.min(...q), hi = Math.max(...q);
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      const fill = c ? c.padEnd(w, '─') : i > lo && i < hi && q.length > 1 ? '│'.padEnd(w, '─') : ''.padEnd(w, '─');
      lines[i] += `─${fill}─`;
    }
  }
  return lines.reverse().join('\n');
}

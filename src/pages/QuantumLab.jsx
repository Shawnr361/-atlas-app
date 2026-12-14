import React, { useState } from 'react';
import { Atom, Play, Loader2, Wand2 } from 'lucide-react';
import PageWrapper from '@/components/atlas/PageWrapper';
import QuantumResult from '@/components/atlas/QuantumResult';
import { PRESETS, buildPreset, runCircuit, drawCircuit, MAX_QUBITS } from '@/lib/quantum/simulator';
import { runQuantumRequest } from '@/lib/quantum/quantumEngine';

const btn = 'inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest border rounded-lg px-3 py-2';
const SIZES = { superposition: [1, MAX_QUBITS], ghz: [3, MAX_QUBITS], grover: [2, 3], qft: [2, MAX_QUBITS], random: [1, MAX_QUBITS], deutsch_jozsa: [1, MAX_QUBITS - 1], bell: [2, 2] };

export default function QuantumLab() {
  const [preset, setPreset] = useState('bell');
  const [n, setN] = useState(2);
  const [ask, setAsk] = useState('');
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [error, setError] = useState('');

  const pick = (k) => {
    setPreset(k);
    const [lo, hi] = SIZES[k] || [1, MAX_QUBITS];
    setN((v) => Math.max(lo, Math.min(hi, k === 'bell' ? 2 : k === 'grover' ? 3 : v < lo ? lo : v)));
  };

  const runPreset = () => {
    setError('');
    const c = buildPreset(preset, n);
    const result = runCircuit(c);
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    setOut({ circuit: c, result, drawing: drawCircuit(c), about: c.about, title: c.title });
  };

  const design = async () => {
    if (!ask.trim()) return;
    setBusy(true); setError('');
    try {
      const r = await runQuantumRequest(ask, { kind: 'design' });
      setOut({ ...r.content, title: r.content.caption });
    } catch (e) { setError(e?.message || String(e)); }
    setBusy(false);
  };

  const [lo, hi] = SIZES[preset] || [1, MAX_QUBITS];

  return (
    <PageWrapper title="Quantum Lab" subtitle="ATLAS'S QUANTUM PROCESSING ENGINE · SIMULATOR">
      <div className="rounded-xl border border-violet-400/40 bg-violet-500/10 p-4 text-sm text-violet-100 mb-5">
        This is a real quantum circuit simulator running inside ATLAS, up to {MAX_QUBITS} qubits. It works out exactly what an ideal quantum computer would do, on a normal computer. It is not real quantum hardware.
      </div>

      <div className="rounded-xl border border-cyan-500/20 bg-slate-950/70 p-5 mb-5">
        <div className="flex items-center gap-2 text-cyan-200 font-mono text-xs tracking-widest uppercase mb-3"><Atom className="w-4 h-4" /> Ready-made circuits</div>
        <div className="flex flex-wrap gap-2 mb-4">
          {Object.entries(PRESETS).map(([k, p]) => (
            <button key={k} onClick={() => pick(k)} className={`${btn} ${preset === k ? 'border-cyan-300 bg-cyan-500/20 text-cyan-50' : 'border-slate-600/60 text-slate-200'}`}>{p.name}</button>
          ))}
        </div>
        <p className="text-sm text-slate-200 mb-3">{PRESETS[preset]?.about}</p>
        {hi > lo && (
          <label className="flex items-center gap-3 text-xs font-mono text-slate-200 mb-4">
            Qubits: {n}
            <input type="range" min={lo} max={hi} value={n} onChange={(e) => setN(Number(e.target.value))} className="flex-1 accent-cyan-400" />
          </label>
        )}
        <button onClick={runPreset} className={`${btn} border-cyan-400/60 bg-cyan-500/20 text-cyan-50`}><Play className="w-3.5 h-3.5" /> Run</button>
      </div>

      <div className="rounded-xl border border-cyan-500/20 bg-slate-950/70 p-5 mb-5">
        <div className="flex items-center gap-2 text-cyan-200 font-mono text-xs tracking-widest uppercase mb-3"><Wand2 className="w-4 h-4" /> Describe your own circuit</div>
        <textarea value={ask} onChange={(e) => setAsk(e.target.value)} rows={3} placeholder="e.g. 3 qubits: Hadamard on qubit 0, CNOT from 0 to 1, then RY of 0.8 on qubit 2" className="w-full bg-slate-800/60 border border-slate-700/60 rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:border-cyan-500/60 focus:outline-none mb-3" />
        <button onClick={design} disabled={busy || !ask.trim()} className={`${btn} border-cyan-400/60 bg-cyan-500/20 text-cyan-50 disabled:opacity-40`}>
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />} {busy ? 'Designing…' : 'Design and run'}
        </button>
      </div>

      {error && <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200 mb-4">{error}</div>}

      {out && (
        <div className="rounded-xl border border-cyan-500/20 bg-slate-950/80 p-5">
          <h3 className="text-base font-semibold text-cyan-50 mb-3">{out.title}</h3>
          <QuantumResult circuit={out.circuit} result={out.result} drawing={out.drawing} about={out.about} />
        </div>
      )}
    </PageWrapper>
  );
}

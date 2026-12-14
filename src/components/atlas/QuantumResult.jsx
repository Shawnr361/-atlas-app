import React from 'react';

// Shows a simulated quantum run: the circuit, then how often each result came up.
export default function QuantumResult({ circuit, result, drawing, about }) {
  if (!result) return null;
  const rows = result.outcomes.slice(0, 16);
  const max = Math.max(...rows.map((o) => o.probability), 0.0001);
  return (
    <div className="space-y-3 text-slate-100">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-mono tracking-widest uppercase border border-violet-400/50 bg-violet-500/15 text-violet-200 rounded-full px-2 py-0.5">Simulator · not real quantum hardware</span>
        <span className="text-[11px] font-mono text-slate-300">{result.qubits} qubits · {result.gates} gates · {result.shots} shots · {result.ms} ms</span>
      </div>
      {about && <p className="text-sm text-slate-200 leading-relaxed">{about}</p>}
      {drawing && (
        <pre className="text-[11px] leading-snug font-mono text-cyan-100 bg-slate-950/80 border border-cyan-500/20 rounded-lg p-3 overflow-x-auto whitespace-pre">{drawing}</pre>
      )}
      <div className="space-y-1.5">
        {rows.map((o) => (
          <div key={o.state} className="flex items-center gap-2">
            <span className="w-24 shrink-0 font-mono text-xs text-cyan-100 text-right">|{o.state}⟩</span>
            <div className="flex-1 h-4 rounded bg-slate-800/70 overflow-hidden">
              <div className="h-full rounded bg-gradient-to-r from-cyan-500 to-violet-500" style={{ width: `${(o.probability / max) * 100}%` }} />
            </div>
            <span className="w-24 shrink-0 font-mono text-[11px] text-slate-200 tabular-nums">{(o.probability * 100).toFixed(1)}% · {o.count}</span>
          </div>
        ))}
        {result.outcomes.length > rows.length && (
          <p className="text-[11px] text-slate-300">and {result.outcomes.length - rows.length} more results with smaller chances.</p>
        )}
      </div>
      <p className="text-[11px] text-slate-300">Bars show the exact chance of each result. The number after it is how many of the {result.shots} simulated runs landed there.</p>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { Search, Check, Loader2, Sparkles, Zap } from 'lucide-react';
import { currentModel, setBrainModel, fetchModelList } from '@/lib/brainModel';

// Families shown first, the ones Tee asked about (Claude, GPT, Gemini) at the top.
const FAMILY_ORDER = ['anthropic', 'openai', 'google', 'deepseek', 'meta-llama', 'qwen', 'x-ai', 'mistralai', 'moonshotai', 'z-ai'];
// Google models on Tee's own key come first: they're free and don't use OpenRouter's allowance.
const famRank = (id) => { if (String(id).startsWith('gemini:')) return -1; const i = FAMILY_ORDER.indexOf(String(id).split('/')[0]); return i < 0 ? FAMILY_ORDER.length : i; };
const price = (m) => (m.free ? 'FREE' : `$${m.input_per_1m} in · $${m.output_per_1m} out / 1M`);

export default function ModelPicker({ onPick }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all'); // all | free | paid
  const [picked, setPicked] = useState(currentModel());
  const [saving, setSaving] = useState('');
  const [test, setTest] = useState(null); // null | {state:'testing'} | {ok, text}

  // Tries the chosen model on its own (automatic tries the whole chain), and says how long it took.
  const runTest = async () => {
    setTest({ state: 'testing' });
    try {
      const r = await fetch('/api/brain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'test', model: picked || undefined }) });
      const j = await r.json().catch(() => ({}));
      const secs = j.ms ? ` in ${(j.ms / 1000).toFixed(1)} s` : '';
      const who = String(j.model || picked || 'Atlas').replace(/^gemini:/, '');
      if (j.ok) setTest({ ok: true, text: `${who} answered${secs}: "${String(j.reply || '').trim().slice(0, 80)}"` });
      else {
        const e = String(j.error || `server ${r.status}`);
        const plain = /free-models-per-day|exceeded your current quota|RESOURCE_EXHAUSTED|429/i.test(e) ? `${who} has used today's free allowance. Pick another model, or go back to automatic.`
          : /402|credit/i.test(e) ? `${who} needs OpenRouter credit.`
          : /timed out/i.test(e) ? `${who} didn't answer in time.`
          : /404|not a valid model|no endpoints/i.test(e) ? `${who} isn't available right now.` : `${who} didn't answer: ${e.slice(0, 120)}`;
        setTest({ ok: false, text: plain });
      }
    } catch (e) { setTest({ ok: false, text: 'Could not reach Atlas: ' + ((e && e.message) || 'network error') }); }
  };

  const load = (force) => {
    setError('');
    fetchModelList(force).then((j) => setList(j.models || [])).catch((e) => setError(e.message));
  };
  useEffect(() => { load(false); }, []);

  // A saved pick that OpenRouter no longer offers goes back to automatic (free).
  useEffect(() => {
    if (!list || !picked) return;
    const m = list.find((x) => x.id === picked);
    if (!m || m.unavailable) { setBrainModel(''); setPicked(''); onPick?.('', null); }
  }, [list, picked]);

  const shown = useMemo(() => {
    if (!list) return [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return list
      .filter((m) => !m.unavailable)
      .filter((m) => (filter === 'free' ? m.free : filter === 'paid' ? !m.free : true))
      .filter((m) => words.every((w) => (m.id + ' ' + m.name).toLowerCase().includes(w)))
      .sort((a, b) => famRank(a.id) - famRank(b.id) || (b.created || 0) - (a.created || 0))
      .slice(0, q ? 60 : 30);
  }, [list, q, filter]);

  const choose = async (m) => {
    const id = m ? m.id : '';
    setSaving(id || 'auto');
    await setBrainModel(id, m || {});
    setPicked(id);
    setSaving('');
    setTest(null);
    onPick?.(id, m);
  };

  const pickedInfo = list?.find((m) => m.id === picked);

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-slate-700/60 bg-slate-800/40 px-3 py-2">
        <p className="text-[9px] font-mono text-slate-500 uppercase tracking-widest">Thinking with</p>
        <p className="text-xs font-mono text-cyan-200 mt-0.5 break-all">
          {picked ? (pickedInfo?.name || picked) : 'Automatic · best free models today'}
        </p>
        {picked && pickedInfo && !pickedInfo.free && (
          <p className="text-[9px] font-mono text-amber-300/80 mt-1 leading-relaxed">
            Paid: each message uses your OpenRouter credit ({price(pickedInfo)}). If there's no credit, a free model answers instead.
          </p>
        )}
        <div className="mt-2 flex items-center gap-3">
          <button onClick={runTest} disabled={test?.state === 'testing'} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-cyan-500/40 text-[10px] font-mono uppercase tracking-widest text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-50">
            {test?.state === 'testing' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />} {test?.state === 'testing' ? 'Testing…' : 'Test this model'}
          </button>
        </div>
        {test && test.state !== 'testing' && (
          <p className={`text-[10px] font-mono mt-1.5 leading-relaxed ${test.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{test.ok ? '✓ ' : '⚠ '}{test.text}</p>
        )}
        {picked && (
          <button onClick={() => choose(null)} className="mt-1.5 text-[9px] font-mono uppercase tracking-widest text-slate-400 hover:text-cyan-300">
            {saving === 'auto' ? 'Saving…' : 'Back to automatic (free)'}
          </button>
        )}
      </div>

      <div className="flex gap-1.5">
        {['all', 'free', 'paid'].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`flex-1 py-1.5 rounded-md text-[9px] font-mono uppercase tracking-widest border ${filter === f ? 'border-cyan-500/50 text-cyan-300 bg-cyan-500/10' : 'border-slate-700/60 text-slate-500'}`}>{f}</button>
        ))}
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: claude, gpt, gemini, deepseek…" className="w-full bg-slate-800/60 border border-slate-700/60 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder-slate-600 focus:border-cyan-500/60 focus:outline-none font-mono" />
      </div>

      {error && (
        <p className="text-[10px] font-mono text-rose-300/90">{error} <button onClick={() => load(true)} className="underline">Try again</button></p>
      )}
      {!list && !error && (
        <p className="text-[10px] font-mono text-slate-500 flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Loading models…</p>
      )}

      {list && (
        <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-800/80 divide-y divide-slate-800/80">
          {shown.length === 0 && <p className="p-3 text-[10px] font-mono text-slate-500">No model matches that.</p>}
          {shown.map((m) => (
            <button key={m.id} onClick={() => choose(m)} disabled={!!saving} className={`w-full text-left px-3 py-2 flex items-start gap-2 hover:bg-slate-800/50 ${picked === m.id ? 'bg-cyan-500/10' : ''}`}>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-slate-100 truncate">{m.name}</p>
                <p className="text-[9px] font-mono text-slate-500 truncate">{m.id}</p>
              </div>
              <span className={`shrink-0 text-[8px] font-mono px-1.5 py-0.5 rounded border ${m.used_up ? 'text-slate-400 border-slate-600' : m.google ? 'text-sky-300 border-sky-500/40' : m.free ? 'text-emerald-300 border-emerald-500/40' : 'text-amber-300 border-amber-500/40'}`}>
                {m.used_up ? 'USED UP TODAY' : m.google ? 'GOOGLE · FREE' : m.free ? 'FREE' : 'PAID'}
              </span>
              {saving === m.id ? <Loader2 className="w-3.5 h-3.5 text-cyan-300 animate-spin shrink-0" />
                : picked === m.id ? <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" /> : null}
            </button>
          ))}
        </div>
      )}
      {list && (
        <p className="text-[9px] font-mono text-slate-600 leading-relaxed flex gap-1"><Sparkles className="w-3 h-3 shrink-0" /> Paid prices are per million tokens; a normal message is a few thousand. Free models always stay as the backup.</p>
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Plug, Plus, Trash2, Copy, Check, RefreshCw, Inbox, Send, Brain, KeyRound } from 'lucide-react';
import PageWrapper from '@/components/atlas/PageWrapper';
import ModelPicker from '@/components/atlas/ModelPicker';
import { connApi, listConnections, runConnectionRequest } from '@/lib/connections';
import { askChoice } from '@/lib/attention';

const card = 'rounded-xl border border-cyan-500/20 bg-slate-950/60 p-5';
const h = 'flex items-center gap-2 text-cyan-300 font-mono text-xs tracking-widest uppercase mb-4';
const input = 'w-full bg-slate-800/60 border border-slate-700/60 rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:border-cyan-500/60 focus:outline-none';
const btn = 'inline-flex items-center justify-center gap-1.5 text-xs font-mono uppercase tracking-widest border rounded-lg px-3 py-2';

const AUTH = [
  { value: 'bearer', label: 'Bearer token (most apps)' },
  { value: 'header', label: 'Key in a header' },
  { value: 'query', label: 'Key in the address' },
  { value: 'none', label: 'No key' },
];

function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1800); }} className={`${btn} border-slate-600/60 text-slate-300`}>
      {done ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {done ? 'Copied' : label}
    </button>
  );
}

export default function Connections() {
  const [conns, setConns] = useState([]);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', base_url: 'https://', auth_type: 'bearer', auth_name: '', key: '', notes: '' });
  const [adding, setAdding] = useState(false);
  const [hooks, setHooks] = useState({}); // id -> webhook URL (shown only after you ask)
  const [tryBox, setTryBox] = useState({ id: '', request: '', busy: false, out: '' });

  const load = async () => {
    setLoading(true); setError('');
    const j = await listConnections();
    if (j.ok) setConns(j.connections); else setError(j.error || 'Could not load connections.');
    const e = await connApi('events', { limit: 30 });
    if (e.ok) setEvents(e.events);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    setAdding(true); setError('');
    const j = await connApi('add', form);
    setAdding(false);
    if (!j.ok) { setError(j.error || 'Could not add that app.'); return; }
    setForm({ name: '', base_url: 'https://', auth_type: 'bearer', auth_name: '', key: '', notes: '' });
    setHooks((x) => ({ ...x, [j.connection.id]: j.hook_url }));
    load();
  };

  const remove = async (c) => {
    const a = await askChoice(`Remove ${c.name}?`, 'ATLAS deletes its saved key and its events. The app itself is not touched.', [{ label: 'Remove', value: 'yes' }, { label: 'Keep', value: 'no' }]);
    if (a !== 'yes') return;
    await connApi('remove', { id: c.id });
    load();
  };

  const showHook = async (c, fresh) => {
    const j = await connApi(fresh ? 'new-hook' : 'hook-url', { id: c.id });
    if (j.ok) setHooks((x) => ({ ...x, [c.id]: j.hook_url }));
  };

  const markSeen = async () => { await connApi('seen'); load(); };

  const tryIt = async () => {
    const c = conns.find((x) => x.id === tryBox.id) || conns[0];
    if (!c || !tryBox.request.trim()) return;
    setTryBox((t) => ({ ...t, busy: true, out: '' }));
    const r = await runConnectionRequest({ id: c.id, name: c.name, request: tryBox.request });
    setTryBox((t) => ({ ...t, busy: false, out: r.text }));
  };

  return (
    <PageWrapper title="Connections" subtitle="ATLAS'S BRAIN AND THE APPS IT CAN REACH">
      {error && <p className="mb-4 text-sm text-amber-300">{error}</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className={card}>
          <div className={h}><Brain className="w-4 h-4" /> Brain model</div>
          <ModelPicker />
        </section>

        <section className={card}>
          <div className={h}><Plus className="w-4 h-4" /> Connect an app</div>
          <div className="space-y-2.5">
            <input className={input} placeholder="Name, e.g. Paystack" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={input} placeholder="API address, e.g. https://api.paystack.co" value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} autoCapitalize="none" autoCorrect="off" />
            <select className={input} value={form.auth_type} onChange={(e) => setForm({ ...form, auth_type: e.target.value })}>
              {AUTH.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
            {(form.auth_type === 'header' || form.auth_type === 'query') && (
              <input className={input} placeholder={form.auth_type === 'header' ? 'Header name, e.g. X-API-Key' : 'Address parameter, e.g. api_key'} value={form.auth_name} onChange={(e) => setForm({ ...form, auth_name: e.target.value })} autoCapitalize="none" />
            )}
            {form.auth_type !== 'none' && (
              <input className={input} type="password" placeholder="API key" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} autoComplete="off" />
            )}
            <textarea className={`${input} min-h-[70px]`} placeholder="Optional notes for ATLAS, e.g. 'GET /transaction lists payments'" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <button onClick={add} disabled={adding} className={`${btn} w-full border-cyan-500/40 text-cyan-300 bg-cyan-500/10 disabled:opacity-50`}>
              <Plug className="w-3.5 h-3.5" /> {adding ? 'Connecting…' : 'Connect'}
            </button>
            <p className="text-[11px] text-slate-500 flex gap-1.5"><KeyRound className="w-3.5 h-3.5 shrink-0" /> The key is locked away on ATLAS's server and never shown again, here or anywhere else. ATLAS asks you before any call that sends, pays or changes something.</p>
          </div>
        </section>

        <section className={`${card} lg:col-span-2`}>
          <div className="flex items-center justify-between mb-4">
            <div className={h.replace('mb-4', '')}><Plug className="w-4 h-4" /> Connected apps ({conns.length})</div>
            <button onClick={load} className={`${btn} border-cyan-500/30 text-cyan-300`}><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          </div>
          {!loading && conns.length === 0 && <p className="text-sm text-slate-500">No apps yet. Connect one above.</p>}
          <div className="space-y-3">
            {conns.map((c) => (
              <div key={c.id} className="rounded-lg border border-slate-800 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-100">{c.name} {c.unseen > 0 && <span className="ml-1 text-[10px] font-mono text-cyan-300">{c.unseen} new</span>}</p>
                    <p className="text-[11px] font-mono text-slate-500 break-all">{c.base_url}</p>
                    <p className="text-[11px] font-mono text-slate-600">{c.auth_type === 'none' ? 'no key' : `key ${c.key_hint}`}</p>
                  </div>
                  <button onClick={() => remove(c)} className="text-slate-500 hover:text-rose-300" aria-label={`Remove ${c.name}`}><Trash2 className="w-4 h-4" /></button>
                </div>
                <div className="mt-2">
                  {hooks[c.id] ? (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Webhook address for {c.name}</p>
                      <p className="text-[11px] font-mono text-cyan-200/90 break-all bg-slate-900/70 rounded p-2">{hooks[c.id]}</p>
                      <div className="flex gap-2">
                        <CopyButton text={hooks[c.id]} />
                        <button onClick={() => showHook(c, true)} className={`${btn} border-slate-600/60 text-slate-400`}>New address</button>
                      </div>
                      <p className="text-[11px] text-slate-500">Paste this into {c.name}'s webhook settings. It holds a secret, so keep it private. "New address" makes the old one stop working.</p>
                    </div>
                  ) : (
                    <button onClick={() => showHook(c, false)} className={`${btn} border-slate-600/60 text-slate-300`}>Show webhook address</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {conns.length > 0 && (
          <section className={card}>
            <div className={h}><Send className="w-4 h-4" /> Ask a connected app</div>
            <select className={`${input} mb-2`} value={tryBox.id || conns[0]?.id} onChange={(e) => setTryBox({ ...tryBox, id: e.target.value })}>
              {conns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <textarea className={`${input} min-h-[70px]`} placeholder="e.g. list my last 5 payments" value={tryBox.request} onChange={(e) => setTryBox({ ...tryBox, request: e.target.value })} />
            <button onClick={tryIt} disabled={tryBox.busy} className={`${btn} mt-2 w-full border-cyan-500/40 text-cyan-300 bg-cyan-500/10 disabled:opacity-50`}>{tryBox.busy ? 'Working…' : 'Ask'}</button>
            {tryBox.out && <p className="mt-3 text-sm text-slate-200 whitespace-pre-wrap">{tryBox.out}</p>}
          </section>
        )}

        <section className={conns.length > 0 ? card : `${card} lg:col-span-2`}>
          <div className="flex items-center justify-between mb-4">
            <div className={h.replace('mb-4', '')}><Inbox className="w-4 h-4" /> Events from apps</div>
            {events.some((e) => !e.seen) && <button onClick={markSeen} className={`${btn} border-slate-600/60 text-slate-300`}>Mark all read</button>}
          </div>
          {events.length === 0 && <p className="text-sm text-slate-500">Nothing yet. When an app sends to its webhook address, it shows up here.</p>}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {events.map((e) => (
              <div key={e.id} className={`rounded-lg border p-2.5 ${e.seen ? 'border-slate-800' : 'border-cyan-500/30 bg-cyan-500/5'}`}>
                <p className="text-[11px] font-mono text-slate-400">{e.name} · {new Date(e.received_at).toLocaleString()}</p>
                <pre className="mt-1 text-[11px] text-slate-300 whitespace-pre-wrap break-all max-h-40 overflow-y-auto">{JSON.stringify(e.body, null, 2).slice(0, 2000)}</pre>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageWrapper>
  );
}

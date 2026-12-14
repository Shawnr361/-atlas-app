import React, { useEffect, useState } from 'react';
import { History, GitCommit, GitPullRequest, Rocket, RefreshCw, Copy, Check, Clock, XCircle, ExternalLink } from 'lucide-react';
import PageWrapper from '@/components/atlas/PageWrapper';
import { getProposals } from '@/lib/cognitive/evolution';

// Every change ATLAS wrote to its own code, with the GitHub proof and the Vercel build.
const when = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  } catch { return iso; }
};

const STATE = {
  live: { label: 'LIVE', cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10', icon: Rocket },
  waiting: { label: 'TESTING', cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10', icon: Clock },
  closed: { label: 'NOT SHIPPED', cls: 'text-slate-300 border-slate-500/40 bg-slate-500/10', icon: XCircle },
};

const link = 'inline-flex items-center gap-1.5 text-xs font-mono text-cyan-200 border border-cyan-500/30 rounded-lg px-2.5 py-1.5 hover:bg-cyan-500/10';

export default function Changelog() {
  const [entries, setEntries] = useState([]);
  const [repo, setRepo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const r = await fetch('/api/atlas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'changelog' }) });
      const data = await r.json().catch(() => ({ success: false, error: `Server answered ${r.status}` }));
      if (r.status === 401) throw new Error('ATLAS is locked. Unlock it and try again.');
      if (!data.success) throw new Error(data.error || 'Could not read the changelog.');
      // Add each proposal's own words (why ATLAS made the change), where the proposal is still saved.
      let byId = {};
      try { (await getProposals() || []).forEach((p) => { byId[p.id] = p; }); } catch {}
      setRepo(data.repo || '');
      setEntries((data.entries || []).map((e) => {
        const p = e.proposal_id ? byId[e.proposal_id] : null;
        return { ...e, why: p ? (p.title || '') : '', detail: p ? (p.description || p.expected_benefit || '') : '' };
      }));
    } catch (e) { setError(e.message || String(e)); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const live = entries.filter((e) => e.state === 'live').length;

  const copy = (e) => {
    const text = `ATLAS rewrote its own code: ${e.why || e.file}\nCommit: ${e.commit_url}\nPull request: ${e.pr_url}`;
    navigator.clipboard?.writeText(text);
    setCopied(e.number); setTimeout(() => setCopied(''), 1800);
  };

  return (
    <PageWrapper title="Changelog" subtitle="CHANGES ATLAS MADE TO ITS OWN CODE">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-sm text-slate-200">
          {loading ? 'Reading GitHub…' : `${live} change${live === 1 ? '' : 's'} live, written and shipped by ATLAS itself.`}
        </p>
        <div className="flex gap-2">
          {repo && <a href={repo} target="_blank" rel="noreferrer" className={link}><ExternalLink className="w-3.5 h-3.5" /> Code on GitHub</a>}
          <button onClick={load} className={link}><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200 mb-4">{error}</div>}

      {!loading && !error && entries.length === 0 && (
        <div className="rounded-xl border border-cyan-500/20 bg-slate-950/70 p-6 text-sm text-slate-200">
          No self-made changes yet. Ask ATLAS to improve something, approve its proposal in Evolution, and it will show up here once it goes live.
        </div>
      )}

      <ol className="relative border-l border-cyan-500/25 ml-2 space-y-5">
        {entries.map((e) => {
          const s = STATE[e.state] || STATE.closed;
          const Icon = s.icon;
          return (
            <li key={e.number} className="ml-5">
              <span className="absolute -left-[7px] mt-5 w-3.5 h-3.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
              <div className="rounded-xl border border-cyan-500/20 bg-slate-950/75 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className={`inline-flex items-center gap-1 text-[11px] font-mono tracking-widest border rounded-full px-2 py-0.5 ${s.cls}`}><Icon className="w-3 h-3" /> {s.label}</span>
                  <span className="text-xs font-mono text-slate-300">#{e.number} · {when(e.merged_at || e.created_at)}</span>
                </div>
                <h3 className="text-base font-semibold text-cyan-50">{e.why || `Updated ${e.file}`}</h3>
                <p className="text-xs font-mono text-slate-300 mt-1">{e.file}</p>
                {e.detail && <p className="text-sm text-slate-200 mt-2 leading-relaxed">{e.detail}</p>}
                <div className="flex flex-wrap gap-2 mt-4">
                  {e.commit_url && <a href={e.commit_url} target="_blank" rel="noreferrer" className={link}><GitCommit className="w-3.5 h-3.5" /> Commit {String(e.commit_sha).slice(0, 7)}</a>}
                  <a href={e.files_url} target="_blank" rel="noreferrer" className={link}><GitPullRequest className="w-3.5 h-3.5" /> See the code change</a>
                  {e.build?.url && <a href={e.build.url} target="_blank" rel="noreferrer" className={link}><Rocket className="w-3.5 h-3.5" /> Vercel build {e.build.state === 'success' ? 'passed' : e.build.state}</a>}
                  {e.commit_url && <button onClick={() => copy(e)} className={link}>{copied === e.number ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === e.number ? 'Copied' : 'Copy proof'}</button>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </PageWrapper>
  );
}

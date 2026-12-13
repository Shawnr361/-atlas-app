import React, { useEffect, useMemo, useState } from 'react';
import { Wrench, Server, Package, Cpu, RefreshCw } from 'lucide-react';
import { base44, serverDataStatus } from '@/api/base44Client';
import PageWrapper from '@/components/atlas/PageWrapper';

// Everything ATLAS can do, what powers it, and whether that part of the backend is switched on.
const BUILT_IN = [
  { name: 'Chat brain', what: 'Answers you, with model failover', needs: 'brain', via: '/api/brain' },
  { name: 'Research', what: 'Looks things up and summarises', needs: 'brain', via: '/api/tools' },
  { name: 'Math and data', what: 'Calculations and counts over your saved data', needs: null, via: 'in the app' },
  { name: 'DNS lookup', what: 'A, AAAA and MX records for a domain', needs: null, via: '/api/tools' },
  { name: 'Port check', what: 'Checks common ports on a host you own', needs: null, via: '/api/tools' },
  { name: 'Security headers', what: 'Reads a site\'s security headers', needs: null, via: '/api/tools' },
  { name: 'Vulnerability scan', what: 'Basic checks on a site you own', needs: null, via: '/api/tools' },
  { name: 'Crypto kit', what: 'Hash, base64 and JWT decode', needs: null, via: 'in the app' },
  { name: 'Web browser', what: 'Fetches a page for the in-app browser', needs: null, via: '/api/integrations' },
  { name: 'Self-edit', what: 'Proposes a change to its own code', needs: 'brain', via: '/api/atlas' },
  { name: 'Module architect', what: 'Designs a new module to fill a gap', needs: 'brain', via: '/api/atlas' },
  { name: 'Apply to GitHub', what: 'Opens a pull request with an approved change', needs: 'github', via: '/api/atlas' },
  { name: 'Read GitHub', what: 'Reads files and the README of the repo', needs: 'github', via: '/api/tools' },
  { name: 'Saved data', what: 'Memories, goals, skills and modules on the server', needs: 'database', via: '/api/data' },
];

const SETUP = {
  brain: 'Add OPENROUTER_API_KEY in Vercel',
  database: 'Connect a Neon database in Vercel',
  github: 'Add GITHUB_TOKEN and GITHUB_REPO in Vercel',
};

const engineFiles = Object.keys(import.meta.glob('/src/lib/**/*.js'))
  .map((p) => p.replace('/src/lib/', '').replace(/\.js$/, ''))
  .sort();

const Dot = ({ on }) => (
  <span className={`inline-block w-2 h-2 rounded-full ${on ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400/80'}`} />
);

export default function ToolsPage() {
  const [status, setStatus] = useState(null);
  const [installed, setInstalled] = useState({ modules: [], skills: [], caps: [], proposals: [] });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/brain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status' }) });
      const j = await r.json();
      setStatus(j.ok ? j : { error: j.error || `server ${r.status}` });
    } catch (e) { setStatus({ error: 'Backend not reachable' }); }
    try {
      const [modules, skills, caps, proposals] = await Promise.all([
        base44.entities.ModuleInstallation.list(),
        base44.entities.Skill.list(),
        base44.entities.CapabilityRecord.list(),
        base44.entities.EvolutionProposal.list(),
      ]);
      setInstalled({ modules, skills, caps, proposals });
    } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const ready = (needs) => !needs || (status && status[needs]);
  const backendRows = useMemo(() => ([
    ['Airlock passcode', status?.passcode, 'Add ATLAS_PASSCODE in Vercel'],
    ['AI brain key', status?.brain, SETUP.brain],
    ['Database', status?.database, SETUP.database],
    ['GitHub write access', status?.github, SETUP.github],
  ]), [status]);

  const card = 'rounded-xl border border-cyan-500/20 bg-slate-950/60 p-5';
  const h = 'flex items-center gap-2 text-cyan-300 font-mono text-xs tracking-widest uppercase mb-4';

  return (
    <PageWrapper title="Tools" subtitle="EVERYTHING INSTALLED ON ATLAS">
      <div className="flex justify-end mb-4">
        <button onClick={load} className="flex items-center gap-2 text-xs font-mono text-cyan-300 border border-cyan-500/30 rounded-lg px-3 py-2 hover:bg-cyan-500/10">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={card}>
          <div className={h}><Server className="w-4 h-4" /> Backend</div>
          {status?.error && <p className="text-amber-300 text-sm mb-3">{status.error}</p>}
          <ul className="space-y-2">
            {backendRows.map(([label, on, fix]) => (
              <li key={label} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-slate-200"><Dot on={!!on} /> {label}</span>
                <span className="text-xs font-mono text-slate-500">{on ? 'on' : fix}</span>
              </li>
            ))}
          </ul>
          {status?.models && (
            <p className="mt-4 text-xs font-mono text-slate-500">Model chain: {status.models.join(' → ')}</p>
          )}
          <p className="mt-2 text-xs font-mono text-slate-500">Data sync this session: {serverDataStatus()}</p>
        </section>

        <section className={card}>
          <div className={h}><Package className="w-4 h-4" /> Installed by ATLAS</div>
          {[['Modules', installed.modules], ['Skills', installed.skills], ['Capabilities', installed.caps], ['Code proposals', installed.proposals]].map(([label, list]) => (
            <div key={label} className="mb-3">
              <div className="flex justify-between text-sm text-slate-200"><span>{label}</span><span className="font-mono text-cyan-300">{list.length}</span></div>
              {list.length > 0 && (
                <p className="text-xs text-slate-500 mt-1">{list.slice(0, 8).map((x) => x.name || x.title || x.module_name || x.id).join(' · ')}{list.length > 8 ? ' …' : ''}</p>
              )}
            </div>
          ))}
        </section>

        <section className={`${card} lg:col-span-2`}>
          <div className={h}><Wrench className="w-4 h-4" /> Built-in tools</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {BUILT_IN.map((t) => (
              <div key={t.name} className="flex items-start gap-3 rounded-lg border border-slate-800 px-3 py-2">
                <span className="mt-1.5"><Dot on={ready(t.needs)} /></span>
                <div className="min-w-0">
                  <div className="text-sm text-slate-100">{t.name} <span className="text-[10px] font-mono text-slate-500">{t.via}</span></div>
                  <div className="text-xs text-slate-400">{t.what}</div>
                  {!ready(t.needs) && <div className="text-[10px] font-mono text-amber-300/80 mt-0.5">{SETUP[t.needs]}</div>}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={`${card} lg:col-span-2`}>
          <div className={h}><Cpu className="w-4 h-4" /> Engines in this build ({engineFiles.length})</div>
          <p className="text-xs font-mono text-slate-400 leading-relaxed">{engineFiles.join(' · ')}</p>
        </section>
      </div>
    </PageWrapper>
  );
}

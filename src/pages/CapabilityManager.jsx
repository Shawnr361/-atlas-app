import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Package, Plus, Loader2, CheckCircle, XCircle, Sparkles, Boxes } from 'lucide-react';
import { listCapabilities, createCapability, activateCapability, deprecateCapability, CAPABILITY_TYPES } from '@/lib/cognitive/capabilities';
import ExitButton from '@/components/atlas/ExitButton';

const STATUS_COLORS = {
  Draft: 'text-slate-400 bg-slate-500/10',
  Active: 'text-green-400 bg-green-500/10',
  Testing: 'text-cyan-400 bg-cyan-500/10',
  Deprecated: 'text-amber-400 bg-amber-500/10',
  Archived: 'text-slate-600 bg-slate-700/10',
};

export default function CapabilityManager() {
  const [caps, setCaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', type: 'Module', goal: '', workflow: '' });

  const load = () => {
    setLoading(true);
    listCapabilities().then(c => { setCaps(c); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // Refresh when ATLAS's data changes (for example right after it fills in its built-in capabilities).
    const onData = () => load();
    window.addEventListener('atlas:data', onData);
    return () => window.removeEventListener('atlas:data', onData);
  }, []);

  const handleCreate = async () => {
    if (!formData.name.trim()) return;
    await createCapability({ ...formData, source: 'User-created' });
    setFormData({ name: '', description: '', type: 'Module', goal: '', workflow: '' });
    setShowForm(false);
    load();
  };

  return (
    <div className="min-h-screen pt-8 pb-32 px-6 lg:pl-24">
      <ExitButton />
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-cyan-300 glow-text mb-2">Capability Manager</h1>
            <p className="text-sm text-slate-400">A capability is broader than a skill — modules, APIs, workflows, prompts, models, composites</p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-xs font-mono uppercase tracking-wider">New</span>
          </button>
        </motion.div>

        {/* Capability Types */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-8">
          {CAPABILITY_TYPES.map(t => (
            <div key={t.id} className="glass-card rounded-lg p-3 text-center">
              <Boxes className="w-4 h-4 text-cyan-400/60 mx-auto mb-1" />
              <div className="text-xs font-bold text-slate-200">{t.id}</div>
              <div className="text-[9px] text-slate-500">{t.description}</div>
            </div>
          ))}
        </div>

        {/* Create Form */}
        {showForm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="glass-card rounded-2xl p-5 mb-6 border border-cyan-500/20">
            <h3 className="text-sm font-bold text-cyan-300 mb-4">Create Capability</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder="Name" className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40" />
              <select value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value })} className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40">
                {CAPABILITY_TYPES.map(t => <option key={t.id} value={t.id}>{t.id}</option>)}
              </select>
              <input value={formData.goal} onChange={e => setFormData({ ...formData, goal: e.target.value })} placeholder="Goal" className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40 md:col-span-2" />
              <textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} placeholder="Description" rows={2} className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40 md:col-span-2" />
              <textarea value={formData.workflow} onChange={e => setFormData({ ...formData, workflow: e.target.value })} placeholder="Workflow steps" rows={3} className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40 md:col-span-2" />
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={handleCreate} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 transition-colors">
                <CheckCircle className="w-4 h-4" /><span className="text-xs">Create</span>
              </button>
              <button onClick={() => setShowForm(false)} className="flex items-center gap-2 px-4 py-2 rounded-lg text-slate-400 border border-slate-600/30 hover:bg-slate-700/20 transition-colors">
                <XCircle className="w-4 h-4" /><span className="text-xs">Cancel</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* Capabilities List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
          </div>
        ) : caps.length === 0 ? (
          <div className="glass-card rounded-xl p-8 text-center">
            <Package className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No capabilities yet. Create one to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {caps.map((cap, i) => (
              <motion.div key={cap.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }} className="glass-card rounded-xl p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-bold text-slate-200">{cap.name}</h3>
                  </div>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full ${STATUS_COLORS[cap.status] || STATUS_COLORS.Draft}`}>{cap.status}</span>
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[9px] px-2 py-0.5 rounded bg-slate-800/50 text-slate-400">{cap.type}</span>
                  <span className="text-[9px] text-slate-600">v{cap.version}</span>
                  {cap.source && <span className="text-[9px] text-cyan-400/60">{cap.source}</span>}
                </div>
                {cap.description && <p className="text-[11px] text-slate-500 mb-3">{cap.description}</p>}
                <div className="flex items-center gap-3 text-[10px] text-slate-600 mb-3">
                  <span>Used {cap.usage_count || 0}x</span>
                  <span>{Math.round((cap.success_rate || 0) * 100)}% success</span>
                </div>
                <div className="flex gap-2">
                  {cap.status === 'Draft' && (
                    <button onClick={() => activateCapability(cap.id).then(load)} className="flex items-center gap-1 px-3 py-1 rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 text-[11px]">Activate</button>
                  )}
                  {cap.status === 'Active' && (
                    <button onClick={() => deprecateCapability(cap.id).then(load)} className="flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 text-[11px]">Deprecate</button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
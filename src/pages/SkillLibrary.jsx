import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Cpu, BarChart3, Activity } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageWrapper from '@/components/atlas/PageWrapper';
import StatusBadge from '@/components/atlas/StatusBadge';
import { Button } from '@/components/ui/button';

const domains = ['Business Intelligence', 'Research', 'Operations', 'Mixed'];
const statuses = ['Active', 'Learning', 'Proposed'];

export default function SkillLibrary() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', domain: 'Mixed', status: 'Proposed' });
  const [submitting, setSubmitting] = useState(false);

  const loadSkills = async () => {
    try {
      const data = await base44.entities.Skill.list('-created_date', 50);
      setSkills(data);
    } catch (e) {}
    setLoading(false);
  };

  useEffect(() => { loadSkills(); }, []);

  const submitSkill = async () => {
    if (!form.name.trim()) return;
    setSubmitting(true);
    try {
      await base44.entities.Skill.create({
        ...form,
        success_rate: Math.floor(Math.random() * 40) + 60,
        usage_count: 0,
        level: 1,
      });
      setForm({ name: '', description: '', domain: 'Mixed', status: 'Proposed' });
      setShowForm(false);
      loadSkills();
    } catch (e) {}
    setSubmitting(false);
  };

  return (
    <PageWrapper title="Skill Library" subtitle="CAPABILITY REGISTRY & STATUS">
      <div className="flex justify-end mb-6">
        <Button
          onClick={() => setShowForm(!showForm)}
          className="bg-purple-500/15 text-purple-400 border border-purple-500/30 hover:bg-purple-500/25"
        >
          {showForm ? <X className="w-4 h-4 mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
          {showForm ? 'Cancel' : 'Add Skill'}
        </Button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-8 overflow-hidden"
          >
            <div className="glass-card rounded-xl p-6 space-y-4">
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Skill name..."
                className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:border-purple-500/50 focus:outline-none font-mono"
              />
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Skill description..."
                rows={2}
                className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:border-purple-500/50 focus:outline-none font-mono resize-none"
              />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 block">Domain</label>
                  <select
                    value={form.domain}
                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-2.5 text-sm text-slate-200 focus:border-purple-500/50 focus:outline-none font-mono appearance-none"
                  >
                    {domains.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 block">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-2.5 text-sm text-slate-200 focus:border-purple-500/50 focus:outline-none font-mono appearance-none"
                  >
                    {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <Button
                onClick={submitSkill}
                disabled={submitting || !form.name.trim()}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              >
                {submitting ? 'Adding...' : 'Add Skill'}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-purple-500/30 border-t-purple-400 rounded-full animate-spin" />
        </div>
      ) : skills.length === 0 ? (
        <div className="text-center py-20">
          <Cpu className="w-12 h-12 text-slate-700 mx-auto mb-4" />
          <p className="text-slate-500 font-mono text-sm">No skills registered</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((skill, i) => (
            <motion.div
              key={skill.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              className="glass-card rounded-xl p-5 space-y-4 hover:border-purple-500/30 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-cyan-50">{skill.name}</h3>
                  <span className="text-[10px] font-mono text-slate-600">{skill.domain}</span>
                </div>
                <StatusBadge status={skill.status} />
              </div>

              {skill.description && (
                <p className="text-xs text-slate-500 line-clamp-2">{skill.description}</p>
              )}

              {/* Success rate bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono text-slate-600 flex items-center gap-1">
                    <Activity className="w-3 h-3" /> Success Rate
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400">{skill.success_rate || 0}%</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                    initial={{ width: 0 }}
                    animate={{ width: `${skill.success_rate || 0}%` }}
                    transition={{ duration: 1.2, ease: 'easeOut' }}
                  />
                </div>
              </div>

              {/* Level bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono text-slate-600 flex items-center gap-1">
                    <BarChart3 className="w-3 h-3" /> Level
                  </span>
                  <span className="text-[10px] font-mono text-purple-400">{skill.level || 1}/10</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-400"
                    initial={{ width: 0 }}
                    animate={{ width: `${((skill.level || 1) / 10) * 100}%` }}
                    transition={{ duration: 1.2, ease: 'easeOut' }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-800/50">
                <span className="text-[10px] font-mono text-slate-600">
                  Used {skill.usage_count || 0} times
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </PageWrapper>
  );
}
import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Target } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageWrapper from '@/components/atlas/PageWrapper';
import StatusBadge from '@/components/atlas/StatusBadge';
import { Button } from '@/components/ui/button';
import { executeGoal } from '@/lib/goalEngine';

const domains = ['Business Intelligence', 'Research', 'Operations', 'Mixed'];
const priorities = ['Critical', 'High', 'Medium', 'Low'];
const priorityColors = { Critical: '#ef4444', High: '#f97316', Medium: '#06b6d4', Low: '#64748b' };

export default function GoalEngine() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', domain: 'Mixed', priority: 'Medium' });
  const [submitting, setSubmitting] = useState(false);
  const location = useLocation();
  const creatorHandled = useRef(false);

  const loadGoals = async () => {
    try {
      const data = await base44.entities.Goal.list('-created_date', 50);
      setGoals(data);
    } catch (e) {}
    setLoading(false);
  };

  useEffect(() => {
    loadGoals();
    const unsubscribe = base44.entities.Goal.subscribe(() => { loadGoals(); });
    return unsubscribe;
  }, []);

  // Creator mode: open form at Critical priority
  useEffect(() => {
    if (creatorHandled.current) return;
    if (location.state?.openForm) {
      creatorHandled.current = true;
      setShowForm(true);
      setForm((f) => ({ ...f, priority: location.state.priority || 'Critical' }));
    }
  }, [location.state]);

  const submitGoal = async () => {
    if (!form.title.trim()) return;
    setSubmitting(true);
    try {
      await executeGoal(form); // creates goal in Executing state; runs in background
      setForm({ title: '', description: '', domain: 'Mixed', priority: 'Medium' });
      setShowForm(false);
      loadGoals();
    } catch (e) {}
    setSubmitting(false);
  };

  return (
    <PageWrapper title="Goal Engine" subtitle="STRATEGIC OBJECTIVE MANAGEMENT">
      <div className="flex justify-end mb-6">
        <Button
          onClick={() => setShowForm(!showForm)}
          className="bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/25"
        >
          {showForm ? <X className="w-4 h-4 mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
          {showForm ? 'Cancel' : 'New Goal'}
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
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Goal title..."
                className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none font-mono"
              />
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe the objective..."
                rows={3}
                className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none font-mono resize-none"
              />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 block">Domain</label>
                  <select
                    value={form.domain}
                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-2.5 text-sm text-slate-200 focus:border-cyan-500/50 focus:outline-none font-mono appearance-none"
                  >
                    {domains.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 block">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 py-2.5 text-sm text-slate-200 focus:border-cyan-500/50 focus:outline-none font-mono appearance-none"
                  >
                    {priorities.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <Button
                onClick={submitGoal}
                disabled={submitting || !form.title.trim()}
                className="w-full bg-cyan-600 hover:bg-cyan-700 text-white"
              >
                {submitting ? 'Executing...' : 'Submit Goal'}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
        </div>
      ) : goals.length === 0 ? (
        <div className="text-center py-20">
          <Target className="w-12 h-12 text-slate-700 mx-auto mb-4" />
          <p className="text-slate-500 font-mono text-sm">No goals registered</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {goals.map((goal, i) => (
            <motion.div
              key={goal.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`glass-card rounded-xl p-5 space-y-3 ${
                goal.status === 'Executing' ? 'border-cyan-500/30' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-cyan-50 flex-1">{goal.title}</h3>
                <StatusBadge status={goal.priority} />
              </div>

              {goal.description && (
                <p className="text-xs text-slate-500 line-clamp-2">{goal.description}</p>
              )}

              <div className="flex items-center gap-3">
                <StatusBadge status={goal.status} />
                <span className="text-[10px] font-mono text-slate-600">{goal.domain}</span>
              </div>

              {/* Executing state */}
              {goal.status === 'Executing' ? (
                <div className="flex items-center gap-2 py-1">
                  <motion.div
                    className="w-2 h-2 rounded-full bg-cyan-400"
                    animate={{ opacity: [1, 0.3, 1], scale: [1, 1.5, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                  <span className="text-xs font-mono text-cyan-400 tracking-widest uppercase">
                    Executing...
                  </span>
                  <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden ml-2">
                    <motion.div
                      className="h-full w-1/3 bg-cyan-400 rounded-full"
                      animate={{ x: ['-100%', '300%'] }}
                      transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-[10px] font-mono text-slate-600">Progress</span>
                      <span className="text-[10px] font-mono text-cyan-400">{goal.progress || 0}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: priorityColors[goal.priority] || '#06b6d4' }}
                        initial={{ width: 0 }}
                        animate={{ width: `${goal.progress || 0}%` }}
                        transition={{ duration: 1, ease: 'easeOut' }}
                      />
                    </div>
                  </div>

                  {/* Completed results */}
                  {goal.status === 'Completed' && (goal.outcome || goal.accuracy_score || goal.speed_score) && (
                    <div className="space-y-3 pt-1">
                      {goal.outcome && (
                        <div className="bg-slate-800/40 rounded-lg p-3 border-l-2 border-emerald-500/40">
                          <p className="text-[11px] text-slate-300 leading-relaxed">{goal.outcome}</p>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-slate-800/40 rounded-lg p-2.5 text-center">
                          <div className="text-[9px] font-mono text-slate-600 uppercase tracking-wider mb-0.5">Accuracy</div>
                          <div className="text-sm font-bold text-emerald-400">{goal.accuracy_score || 0}</div>
                        </div>
                        <div className="bg-slate-800/40 rounded-lg p-2.5 text-center">
                          <div className="text-[9px] font-mono text-slate-600 uppercase tracking-wider mb-0.5">Speed</div>
                          <div className="text-sm font-bold text-cyan-400">{goal.speed_score || 0}</div>
                        </div>
                      </div>
                      {goal.lessons_learned && (
                        <div className="bg-amber-500/5 rounded-lg p-2.5 border border-amber-500/15">
                          <div className="text-[9px] font-mono text-amber-500/70 uppercase tracking-wider mb-1">Lessons Learned</div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">{goal.lessons_learned}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {goal.status !== 'Completed' && goal.ai_response && (
                    <div className="bg-slate-800/40 rounded-lg p-3 border-l-2 border-cyan-500/30">
                      <p className="text-[11px] text-slate-400 leading-relaxed">{goal.ai_response}</p>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </PageWrapper>
  );
}
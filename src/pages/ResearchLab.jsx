import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FlaskConical, Plus, Search, Loader2, Trash2, Sparkles, ChevronDown, ChevronUp, Beaker, Lightbulb, CheckCircle2, XCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageWrapper from '@/components/atlas/PageWrapper';
import moment from 'moment';

const domains = ['All', 'Science', 'Technology', 'Business', 'Health', 'Social', 'General'];
const statuses = ['All', 'Hypothesis', 'Investigating', 'Analyzing', 'Concluded', 'Archived'];

const statusConfig = {
  Hypothesis: { icon: Lightbulb, color: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/30' },
  Investigating: { icon: Search, color: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/30' },
  Analyzing: { icon: Beaker, color: 'text-purple-400', bg: 'bg-purple-500/15', border: 'border-purple-500/30' },
  Concluded: { icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30' },
  Archived: { icon: XCircle, color: 'text-slate-500', bg: 'bg-slate-500/15', border: 'border-slate-500/30' },
};

export default function ResearchLab() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [domainFilter, setDomainFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [investigating, setInvestigating] = useState(null);

  const [form, setForm] = useState({
    question: '',
    hypothesis: '',
    domain: 'General',
    tags: '',
  });

  const load = useCallback(async () => {
    try {
      const data = await base44.entities.Research.list('-created_date', 50);
      setProjects(data);
    } catch (e) {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = projects.filter((p) => {
    if (domainFilter !== 'All' && p.domain !== domainFilter) return false;
    if (statusFilter !== 'All' && p.status !== statusFilter) return false;
    return true;
  });

  const submitProject = async () => {
    if (!form.question.trim()) return;
    setLoading(true);
    try {
      await base44.entities.Research.create({
        question: form.question.trim(),
        hypothesis: form.hypothesis.trim(),
        domain: form.domain,
        tags: form.tags.trim(),
        status: 'Hypothesis',
      });
      setForm({ question: '', hypothesis: '', domain: 'General', tags: '' });
      setShowForm(false);
      await load();
    } catch (e) {}
    setLoading(false);
  };

  const investigate = async (project) => {
    setInvestigating(project.id);
    try {
      await base44.entities.Research.update(project.id, { status: 'Investigating' });
      setProjects(prev => prev.map(p => p.id === project.id ? { ...p, status: 'Investigating' } : p));

      const prompt = `You are ATLAS, an autonomous AI research agent. Investigate this research question thoroughly:

Question: ${project.question}
${project.hypothesis ? `Initial Hypothesis: ${project.hypothesis}` : ''}

Provide a comprehensive research report in the following structure:
1. METHODOLOGY: What approach you took to investigate (web search, analysis, synthesis)
2. FINDINGS: Key discoveries, data points, and evidence — be specific and factual
3. CONCLUSION: Your synthesized conclusion based on the evidence
4. CONFIDENCE: A score from 0-100 on how confident you are in the conclusion
5. SOURCES: Key sources or domains consulted

Be rigorous, factual, and cite real information. Do not fabricate data.`;

      const res = await base44.integrations.Core.InvokeLLM({
        prompt,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            methodology: { type: 'string' },
            findings: { type: 'string' },
            conclusion: { type: 'string' },
            confidence_score: { type: 'number' },
            sources: { type: 'string' },
          },
        },
      });

      await base44.entities.Research.update(project.id, {
        status: 'Concluded',
        methodology: res.methodology || '',
        findings: res.findings || '',
        conclusion: res.conclusion || '',
        confidence_score: res.confidence_score || 0,
        sources_consulted: res.sources || '',
      });

      await load();
    } catch (e) {
      await base44.entities.Research.update(project.id, { status: 'Hypothesis' }).catch(() => {});
      setProjects(prev => prev.map(p => p.id === project.id ? { ...p, status: 'Hypothesis' } : p));
    }
    setInvestigating(null);
  };

  const deleteProject = async (id) => {
    try {
      await base44.entities.Research.delete(id);
      setProjects(prev => prev.filter(p => p.id !== id));
    } catch (e) {}
  };

  const stats = {
    total: projects.length,
    investigating: projects.filter(p => p.status === 'Investigating').length,
    concluded: projects.filter(p => p.status === 'Concluded').length,
    avgConfidence: projects.filter(p => p.status === 'Concluded').length > 0
      ? Math.round(projects.filter(p => p.status === 'Concluded').reduce((a, p) => a + (p.confidence_score || 0), 0) / projects.filter(p => p.status === 'Concluded').length)
      : 0,
  };

  return (
    <PageWrapper title="Research Lab" subtitle="AUTONOMOUS INQUIRY & EXPERIMENTATION">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        {[
          { label: 'Total Projects', value: stats.total, icon: FlaskConical, color: 'text-cyan-400' },
          { label: 'In Progress', value: stats.investigating, icon: Search, color: 'text-amber-400' },
          { label: 'Concluded', value: stats.concluded, icon: CheckCircle2, color: 'text-emerald-400' },
          { label: 'Avg Confidence', value: `${stats.avgConfidence}%`, icon: Sparkles, color: 'text-purple-400' },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="glass-card rounded-xl p-4"
          >
            <div className="flex items-center justify-between mb-2">
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
              <span className="text-xl font-bold text-cyan-50">{stat.value}</span>
            </div>
            <p className="text-[10px] font-mono text-slate-500 tracking-wider uppercase">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Action bar */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="bg-slate-800/50 border border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-300 focus:border-cyan-500/50 focus:outline-none font-mono appearance-none"
          >
            {domains.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-800/50 border border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-300 focus:border-cyan-500/50 focus:outline-none font-mono appearance-none"
          >
            {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20 transition-all text-xs font-mono tracking-wider uppercase"
        >
          <Plus className="w-3.5 h-3.5" />
          New Research
        </button>
      </div>

      {/* New research form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-6"
          >
            <div className="glass-card rounded-xl p-5 space-y-4 border-cyan-500/20">
              <div>
                <label className="text-[10px] font-mono text-cyan-400/70 tracking-wider uppercase mb-1.5 block">Research Question</label>
                <textarea
                  value={form.question}
                  onChange={(e) => setForm({ ...form, question: e.target.value })}
                  placeholder="What do you want ATLAS to investigate?"
                  rows={2}
                  className="w-full bg-slate-950/50 border border-slate-700/50 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none resize-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-mono text-cyan-400/70 tracking-wider uppercase mb-1.5 block">Initial Hypothesis (optional)</label>
                <textarea
                  value={form.hypothesis}
                  onChange={(e) => setForm({ ...form, hypothesis: e.target.value })}
                  placeholder="What do you think the answer might be?"
                  rows={2}
                  className="w-full bg-slate-950/50 border border-slate-700/50 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none resize-none"
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-[10px] font-mono text-cyan-400/70 tracking-wider uppercase mb-1.5 block">Domain</label>
                  <select
                    value={form.domain}
                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-lg px-3 py-2.5 text-sm text-slate-200 focus:border-cyan-500/50 focus:outline-none font-mono appearance-none"
                  >
                    {domains.filter(d => d !== 'All').map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="text-[10px] font-mono text-cyan-400/70 tracking-wider uppercase mb-1.5 block">Tags (comma-separated)</label>
                  <input
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    placeholder="AI, climate, economics"
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg text-xs font-mono text-slate-400 hover:text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={submitProject}
                  disabled={!form.question.trim() || loading}
                  className="px-4 py-2 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/30 transition-all text-xs font-mono tracking-wider uppercase disabled:opacity-30"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Launch'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Research projects */}
      {loading && projects.length === 0 ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <FlaskConical className="w-12 h-12 text-slate-700 mx-auto mb-4" />
          <p className="text-slate-500 font-mono text-sm">No research projects yet</p>
          <p className="text-slate-600 font-mono text-xs mt-1">Click "New Research" to launch an investigation</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((project, i) => {
            const cfg = statusConfig[project.status] || statusConfig.Hypothesis;
            const isExpanded = expandedId === project.id;
            const isInvestigating = investigating === project.id;
            const canInvestigate = project.status === 'Hypothesis' || project.status === 'Concluded';

            return (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="glass-card rounded-xl overflow-hidden"
              >
                {/* Header */}
                <div
                  className="p-4 cursor-pointer"
                  onClick={() => setExpandedId(isExpanded ? null : project.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-mono border ${cfg.bg} ${cfg.color} ${cfg.border} flex items-center gap-1`}>
                          <cfg.icon className="w-2.5 h-2.5" />
                          {project.status}
                        </span>
                        <span className="text-[9px] font-mono text-slate-600">{project.domain}</span>
                        {project.confidence_score > 0 && (
                          <span className="text-[9px] font-mono text-purple-400/70">{project.confidence_score}% confidence</span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-cyan-50 leading-snug">{project.question}</h3>
                      {project.hypothesis && !isExpanded && (
                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">{project.hypothesis}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                    </div>
                  </div>
                </div>

                {/* Expanded content */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden border-t border-cyan-500/10"
                    >
                      <div className="p-4 space-y-4">
                        {project.hypothesis && (
                          <div>
                            <p className="text-[9px] font-mono text-amber-400/60 tracking-wider uppercase mb-1">Hypothesis</p>
                            <p className="text-xs text-slate-400 leading-relaxed">{project.hypothesis}</p>
                          </div>
                        )}
                        {project.methodology && (
                          <div>
                            <p className="text-[9px] font-mono text-cyan-400/60 tracking-wider uppercase mb-1">Methodology</p>
                            <p className="text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">{project.methodology}</p>
                          </div>
                        )}
                        {project.findings && (
                          <div>
                            <p className="text-[9px] font-mono text-purple-400/60 tracking-wider uppercase mb-1">Findings</p>
                            <p className="text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">{project.findings}</p>
                          </div>
                        )}
                        {project.conclusion && (
                          <div>
                            <p className="text-[9px] font-mono text-emerald-400/60 tracking-wider uppercase mb-1">Conclusion</p>
                            <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{project.conclusion}</p>
                          </div>
                        )}
                        {project.sources_consulted && (
                          <div>
                            <p className="text-[9px] font-mono text-slate-500 tracking-wider uppercase mb-1">Sources</p>
                            <p className="text-xs text-slate-500 leading-relaxed">{project.sources_consulted}</p>
                          </div>
                        )}
                        {project.tags && (
                          <div className="flex flex-wrap gap-1.5">
                            {project.tags.split(',').map((tag, idx) => (
                              <span key={idx} className="px-2 py-0.5 rounded text-[9px] font-mono bg-slate-800/50 text-slate-500 border border-slate-700/30">
                                {tag.trim()}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex items-center gap-2 pt-2 border-t border-slate-800/50">
                          {canInvestigate && (
                            <button
                              onClick={(e) => { e.stopPropagation(); investigate(project); }}
                              disabled={isInvestigating}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/25 transition-all text-[10px] font-mono tracking-wider uppercase disabled:opacity-50"
                            >
                              {isInvestigating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
                              {isInvestigating ? 'Investigating...' : project.status === 'Concluded' ? 'Re-investigate' : 'Investigate'}
                            </button>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); deleteProject(project.id); }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400/70 hover:text-red-400 hover:bg-red-500/20 transition-all text-[10px] font-mono tracking-wider uppercase ml-auto"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>

                        <p className="text-[9px] font-mono text-slate-600">
                          Created {moment(project.created_date).fromNow()}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </PageWrapper>
  );
}
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Brain, Filter, Clock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PageWrapper from '@/components/atlas/PageWrapper';
import StatusBadge from '@/components/atlas/StatusBadge';
import moment from 'moment';

const domains = ['All', 'Business Intelligence', 'Research', 'Operations', 'Mixed'];
const eventTypes = ['All', 'Insight', 'Decision', 'Learning', 'Anomaly', 'Optimization'];

const impactColor = (score) => {
  if (score >= 80) return { text: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30' };
  if (score >= 60) return { text: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/30' };
  if (score >= 40) return { text: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/30' };
  return { text: 'text-slate-400', bg: 'bg-slate-500/15', border: 'border-slate-500/30' };
};

const eventIcons = {
  Insight: '💡',
  Decision: '⚖️',
  Learning: '📚',
  Anomaly: '⚠️',
  Optimization: '⚡',
};

export default function MemoryInsights() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [domainFilter, setDomainFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  useEffect(() => {
    const load = async () => {
      try {
        const data = await base44.entities.MemoryLog.list('-created_date', 50);
        setLogs(data);
      } catch (e) {}
      setLoading(false);
    };
    load();
  }, []);

  const filtered = logs.filter((log) => {
    if (domainFilter !== 'All' && log.domain !== domainFilter) return false;
    if (typeFilter !== 'All' && log.event_type !== typeFilter) return false;
    return true;
  });

  return (
    <PageWrapper title="Memory & Insights" subtitle="KNOWLEDGE TIMELINE & ANALYSIS">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-8">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-600" />
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="bg-slate-800/50 border border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-300 focus:border-cyan-500/50 focus:outline-none font-mono appearance-none"
          >
            {domains.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-800/50 border border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-300 focus:border-cyan-500/50 focus:outline-none font-mono appearance-none"
          >
            {eventTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Brain className="w-12 h-12 text-slate-700 mx-auto mb-4" />
          <p className="text-slate-500 font-mono text-sm">No memory entries found</p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-4 sm:left-6 top-0 bottom-0 w-px bg-gradient-to-b from-cyan-500/30 via-purple-500/20 to-transparent" />

          <div className="space-y-4">
            {filtered.map((log, i) => {
              const impact = impactColor(log.impact_score || 0);
              return (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="relative pl-10 sm:pl-14"
                >
                  {/* Timeline dot */}
                  <div className={`absolute left-2.5 sm:left-4.5 top-5 w-3 h-3 rounded-full border-2 ${impact.border} ${impact.bg}`} />

                  <div className="glass-card rounded-xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{eventIcons[log.event_type] || '📝'}</span>
                        <h3 className="text-sm font-semibold text-cyan-50">{log.title}</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${impact.bg} ${impact.text} ${impact.border}`}>
                          Impact: {log.impact_score || 0}
                        </span>
                      </div>
                    </div>

                    {log.description && (
                      <p className="text-xs text-slate-400 leading-relaxed">{log.description}</p>
                    )}

                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[10px] font-mono text-slate-600">{log.domain}</span>
                      <StatusBadge status={log.event_type} />
                      <span className="text-[10px] font-mono text-slate-600 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {moment(log.created_date).fromNow()}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </PageWrapper>
  );
}
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import PageWrapper from '@/components/atlas/PageWrapper';
import StatusBadge from '@/components/atlas/StatusBadge';
import ProgressRing from '@/components/atlas/ProgressRing';
import moment from 'moment';

export default function OptimizationDashboard() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await base44.entities.OptimizationLog.list('-created_date', 50);
        setLogs(data);
      } catch (e) {}
      setLoading(false);
    };
    load();
  }, []);

  const chartData = logs
    .slice()
    .reverse()
    .map((log, i) => ({
      name: moment(log.created_date).format('MMM D'),
      before: log.before_score || 0,
      after: log.after_score || 0,
      improvement: log.improvement_pct || 0,
    }));

  const avgImprovement = logs.length > 0
    ? Math.round(logs.reduce((sum, l) => sum + (l.improvement_pct || 0), 0) / logs.length)
    : 0;

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="glass-card rounded-lg p-3 border border-cyan-500/20 text-xs font-mono">
        <p className="text-slate-400 mb-1">{label}</p>
        {payload.map((p) => (
          <p key={p.name} style={{ color: p.color }}>
            {p.name}: {p.value}
          </p>
        ))}
      </div>
    );
  };

  return (
    <PageWrapper title="Optimization Dashboard" subtitle="SELF-IMPROVEMENT ANALYTICS">
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center py-20">
          <TrendingUp className="w-12 h-12 text-slate-700 mx-auto mb-4" />
          <p className="text-slate-500 font-mono text-sm">No optimization data yet</p>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Total Optimizations', value: logs.length, color: 'text-cyan-400' },
              { label: 'Avg Improvement', value: `${avgImprovement}%`, color: 'text-emerald-400' },
              { label: 'Applied', value: logs.filter((l) => l.status === 'Applied').length, color: 'text-purple-400' },
              { label: 'Testing', value: logs.filter((l) => l.status === 'Testing').length, color: 'text-amber-400' },
            ].map((card, i) => (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="glass-card rounded-xl p-4 text-center"
              >
                <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
                <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mt-1">{card.label}</div>
              </motion.div>
            ))}
          </div>

          {/* Trend chart */}
          {chartData.length > 1 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="glass-card rounded-xl p-6 mb-8"
            >
              <h3 className="text-sm font-semibold text-cyan-50 mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                Self-Improvement Trend
              </h3>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorAfter" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="before" stroke="#64748b" fill="transparent" strokeWidth={1.5} dot={false} name="Before" />
                  <Area type="monotone" dataKey="after" stroke="#06b6d4" fill="url(#colorAfter)" strokeWidth={2} dot={false} name="After" />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>
          )}

          {/* Log table */}
          <div className="space-y-3">
            {logs.map((log, i) => {
              const improved = (log.improvement_pct || 0) > 0;
              return (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.05 }}
                  className="glass-card rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <ProgressRing
                    value={Math.min(Math.abs(log.improvement_pct || 0), 100)}
                    size={64}
                    strokeWidth={5}
                    color={improved ? '#10b981' : '#ef4444'}
                  />

                  <div className="flex-1 space-y-1">
                    <h3 className="text-sm font-semibold text-cyan-50">{log.title}</h3>
                    {log.description && (
                      <p className="text-xs text-slate-500">{log.description}</p>
                    )}
                    <div className="flex items-center gap-3 flex-wrap">
                      <StatusBadge status={log.status} />
                      {log.area && (
                        <span className="text-[10px] font-mono text-slate-600">{log.area}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-center">
                    <div>
                      <div className="text-[10px] font-mono text-slate-600 mb-1">Before</div>
                      <div className="text-lg font-bold text-slate-400">{log.before_score || 0}</div>
                    </div>
                    <div className="text-slate-700">→</div>
                    <div>
                      <div className="text-[10px] font-mono text-slate-600 mb-1">After</div>
                      <div className="text-lg font-bold text-cyan-400">{log.after_score || 0}</div>
                    </div>
                    <div className={`flex items-center gap-0.5 text-sm font-bold ${improved ? 'text-emerald-400' : 'text-red-400'}`}>
                      {improved ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                      {log.improvement_pct || 0}%
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      )}
    </PageWrapper>
  );
}
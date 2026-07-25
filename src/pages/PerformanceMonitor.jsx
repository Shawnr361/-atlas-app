import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Activity, Zap, Clock, Target, TrendingUp, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { getEngineStatus } from '@/lib/cognitive/engine';
import ExitButton from '@/components/atlas/ExitButton';

const METRIC_ICONS = {
  Latency: Clock, Accuracy: Target, Resource: Activity,
  Memory: Zap, 'Tool Success': TrendingUp, Reliability: Activity,
};

export default function PerformanceMonitor() {
  const [metrics, setMetrics] = useState([]);
  const [engineStatus, setEngineStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      base44.entities.PerformanceMetric.list('-created_date', 50)
        .then(m => { setMetrics(m); setLoading(false); })
        .catch(() => setLoading(false));
      setEngineStatus(getEngineStatus());
    };
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  // Group metrics by type
  const byType = metrics.reduce((acc, m) => {
    const t = m.metric_type || 'Other';
    if (!acc[t]) acc[t] = [];
    acc[t].push(m);
    return acc;
  }, {});

  return (
    <div className="min-h-screen pt-8 pb-32 px-6 lg:pl-24">
      <ExitButton />
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="text-3xl font-bold text-cyan-300 glow-text mb-2">Performance Monitor</h1>
          <p className="text-sm text-slate-400">Evidence-based optimization · latency, accuracy, resource usage, tool success</p>
        </motion.div>

        {/* Engine Status Cards */}
        {engineStatus && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
            {[
              { label: 'Total Interactions', value: engineStatus.totalInteractions, icon: Activity },
              { label: 'Avg Latency', value: `${engineStatus.averageLatency}ms`, icon: Clock },
              { label: 'Brains Active', value: engineStatus.brainsUsed?.length || 0, icon: Zap },
              { label: 'Applied Changes', value: engineStatus.appliedChanges, icon: TrendingUp },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="glass-card rounded-xl p-4">
                <Icon className="w-4 h-4 text-cyan-400/60 mb-2" />
                <div className="text-2xl font-bold text-cyan-300 font-mono">{value}</div>
                <div className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Metrics by Type */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
          </div>
        ) : Object.keys(byType).length === 0 ? (
          <div className="glass-card rounded-xl p-8 text-center">
            <Activity className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No metrics recorded yet. Interact with ATLAS to generate performance data.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(byType).map(([type, typeMetrics]) => {
              const Icon = METRIC_ICONS[type] || Activity;
              const avg = typeMetrics.reduce((s, m) => s + (m.value || 0), 0) / typeMetrics.length;
              const recent = typeMetrics.slice(0, 20).reverse();
              const maxVal = Math.max(...recent.map(m => m.value || 0), 1);

              return (
                <div key={type} className="glass-card rounded-xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Icon className="w-5 h-5 text-cyan-400" />
                      <h3 className="text-sm font-bold text-slate-200">{type}</h3>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-bold text-cyan-300 font-mono">{Math.round(avg)}</span>
                      <span className="text-xs text-slate-500 ml-1">{typeMetrics[0]?.unit || ''}</span>
                      <span className="text-[10px] text-slate-600 ml-2">(avg)</span>
                    </div>
                  </div>

                  {/* Bar chart */}
                  <div className="flex items-end gap-1 h-24">
                    {recent.map((m, i) => (
                      <div
                        key={m.id || i}
                        className="flex-1 bg-gradient-to-t from-cyan-500/30 to-cyan-400/60 rounded-t-sm min-w-[3px] transition-all hover:from-cyan-500/50 hover:to-cyan-400/80"
                        style={{ height: `${Math.max(4, ((m.value || 0) / maxVal) * 100)}%` }}
                        title={`${m.value}${m.unit || ''} — ${m.brain || ''}`}
                      />
                    ))}
                  </div>
                  <div className="text-[10px] text-slate-600 mt-2">{typeMetrics.length} data points</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
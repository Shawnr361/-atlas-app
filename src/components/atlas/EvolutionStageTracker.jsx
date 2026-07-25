import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Sparkles } from 'lucide-react';
import { EVOLUTION_STAGES, getEvolutionStatus } from '@/lib/evolutionRule';

export default function EvolutionStageTracker() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getEvolutionStatus()
      .then(s => { setStatus(s); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
      </div>
    );
  }

  if (!status) return null;

  const { stage, nextStage, progress } = status;
  const currentIdx = stage.index;

  return (
    <div className="glass-card rounded-2xl p-5 mb-8 border border-cyan-500/20">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="w-5 h-5 text-cyan-400" />
        <h2 className="text-lg font-bold text-cyan-300">Evolution Stage</h2>
        <span className="text-[10px] font-mono text-slate-500 ml-auto tracking-wider uppercase">Permanent Rule</span>
      </div>

      {/* Stage progression bar */}
      <div className="flex items-center gap-1 sm:gap-2 mb-5">
        {EVOLUTION_STAGES.map((s, i) => {
          const reached = i <= currentIdx;
          const isCurrent = i === currentIdx;
          return (
            <div key={s.name} className="flex items-center flex-1 last:flex-none">
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: isCurrent ? 1.05 : 1 }}
                className={`flex flex-col items-center gap-1 px-2 sm:px-3 py-2 rounded-xl border transition-all ${
                  isCurrent
                    ? 'border-cyan-500/40 bg-cyan-500/10'
                    : reached
                    ? 'border-slate-600/30 bg-slate-800/30'
                    : 'border-slate-700/20 bg-slate-900/20'
                }`}
                style={isCurrent ? { boxShadow: `0 0 20px ${s.color}30` } : {}}
              >
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    background: reached ? s.color : '#334155',
                    boxShadow: isCurrent ? `0 0 12px ${s.color}` : 'none',
                  }}
                />
                <span
                  className={`text-[9px] sm:text-[10px] font-mono tracking-wider uppercase whitespace-nowrap ${
                    isCurrent ? 'text-cyan-300' : reached ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  {s.name}
                </span>
              </motion.div>
              {i < EVOLUTION_STAGES.length - 1 && (
                <div className="flex-1 h-px mx-1" style={{ background: i < currentIdx ? stage.color : '#334155' }} />
              )}
            </div>
          );
        })}
      </div>

      {/* Current stage + next stage progress */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono text-slate-500 tracking-wider uppercase">Current</span>
            <span
              className="text-sm font-bold"
              style={{ color: stage.color }}
            >
              {stage.name}
            </span>
          </div>
          <p className="text-xs text-slate-400">{stage.description}</p>
        </div>

        {nextStage ? (
          <div className="flex-1 sm:border-l sm:border-slate-700/30 sm:pl-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono text-slate-500 tracking-wider uppercase">Next</span>
              <span className="text-sm font-bold" style={{ color: nextStage.color }}>{nextStage.name}</span>
            </div>
            <div className="flex items-center gap-2 mb-1">
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className="h-full rounded-full"
                  style={{ background: nextStage.color }}
                />
              </div>
              <span className="text-[10px] font-mono text-slate-500 tabular-nums">{Math.round(progress)}%</span>
            </div>
            <p className="text-[10px] text-slate-500">
              Requires: {nextStage.minTasks} tasks, {nextStage.minSkills} skills, {nextStage.minOptimizations} optimizations
              {nextStage.minSelfEdits > 0 ? `, ${nextStage.minSelfEdits} self-edits` : ''}
            </p>
          </div>
        ) : (
          <div className="flex-1 sm:border-l sm:border-slate-700/30 sm:pl-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono text-amber-400/70 tracking-wider uppercase">Maximum stage reached</span>
            </div>
            <p className="text-xs text-slate-400">ATLAS has achieved the highest evolution stage. Self-optimization continues indefinitely.</p>
          </div>
        )}
      </div>

      {/* Permanent rule notice */}
      <div className="mt-4 pt-3 border-t border-slate-700/20">
        <p className="text-[9px] font-mono text-slate-600 tracking-wider">
          PERMANENT RULE: Evolution is continuous and one-way. Self-editing code always requires user approval — even in Saint Mode.
        </p>
      </div>
    </div>
  );
}
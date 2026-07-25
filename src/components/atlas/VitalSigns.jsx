import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Activity, Cpu, Brain, TrendingUp, Zap, Gauge } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import VitalCard from '@/components/atlas/VitalCard';

/**
 * Floating holographic vital-signs overlay shown around the orb on hover.
 * Shows system status, pulse, performance, intelligence, learning, processes.
 */
export default function VitalSigns({ status, processing }) {
  const [vitals, setVitals] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [goals, skills, memories, opts] = await Promise.all([
          base44.entities.Goal.list('-created_date', 100),
          base44.entities.Skill.list('-created_date', 100),
          base44.entities.MemoryLog.list('-created_date', 100),
          base44.entities.OptimizationLog.list('-created_date', 50),
        ]);
        if (cancelled) return;

        const completed = goals.filter((g) => g.status === 'Completed');
        const perfScore = completed.length > 0
          ? Math.round(completed.reduce((s, g) => s + (g.accuracy_score || 0), 0) / completed.length)
          : 0;

        // === ATLAS Evolution Stage — global growth tracking ===
        const goalsCompleted = completed.length;
        const skillsActive = skills.filter((s) => s.status === 'Active').length;
        const optApplied = opts.filter((o) => o.status === 'Applied').length;
        const goalsPct = Math.min(100, (goalsCompleted / 5) * 100);
        const skillsPct = Math.min(100, (skillsActive / 5) * 100);
        const optPct = Math.min(100, (optApplied / 2) * 100);
        const evoProgress = Math.round((goalsPct + skillsPct + optPct) / 3);
        let evoStage = 'NOVICE';
        if (goalsCompleted >= 5 && skillsActive >= 5 && optApplied >= 2) evoStage = 'MASTER';
        else if (goalsCompleted >= 3 && skillsActive >= 3 && optApplied >= 1) evoStage = 'SKILLED';
        else if (goalsCompleted >= 1 || skillsActive >= 1) evoStage = 'LEARNER';

        const advancedSkills = skills.filter((s) => ['Skilled', 'God Mode', 'Saint Mode'].includes(s.evolution_stage));
        const topStage = skills.some((s) => s.evolution_stage === 'Saint Mode') ? 'Saint Mode'
          : skills.some((s) => s.evolution_stage === 'God Mode') ? 'God Mode'
          : advancedSkills.length > 0 ? 'Skilled'
          : 'Novice';

        const totalUsage = skills.reduce((s, sk) => s + (sk.usage_count || 0), 0);
        const learnProgress = Math.min(100, Math.round((memories.length / 50) * 100 + totalUsage / 10));

        const activeProcesses = goals.filter((g) => ['Executing', 'In Progress', 'Optimizing'].includes(g.status));

        setVitals({
          perfScore,
          topStage,
          skillCount: skills.length,
          memoryCount: memories.length,
          learnProgress,
          activeProcesses: activeProcesses.map((g) => g.title),
          optCount: opts.length,
          goalsCompleted,
          skillsActive,
          optApplied,
          evoStage,
          evoProgress,
        });
      } catch (e) {
        if (!cancelled) setVitals({ perfScore: 0, topStage: 'Novice', skillCount: 0, memoryCount: 0, learnProgress: 0, activeProcesses: [], optCount: 0, goalsCompleted: 0, skillsActive: 0, optApplied: 0, evoStage: 'NOVICE', evoProgress: 0 });
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const systemStatus = processing ? 'Processing' : status === 'Active' ? 'Active' : status;

  const items = [
    { icon: Activity, label: 'System', value: systemStatus, color: 'text-cyan-400', pos: 'top-0 left-1/2 -translate-x-1/2 -translate-y-2' },
    { icon: Zap, label: 'Pulse', value: '72 bpm', color: 'text-emerald-400', pos: 'top-1/4 right-0 translate-x-2' },
    { icon: Gauge, label: 'Performance', value: vitals ? `${vitals.perfScore}%` : '—', color: 'text-cyan-300', pos: 'bottom-1/4 right-0 translate-x-2' },
    { icon: Cpu, label: 'Intelligence', value: vitals?.topStage || '—', color: 'text-purple-400', pos: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-2' },
    { icon: Brain, label: 'Learning', value: vitals ? `${vitals.learnProgress}%` : '—', color: 'text-blue-400', pos: 'bottom-1/4 left-0 -translate-x-2' },
    { icon: TrendingUp, label: 'Processes', value: vitals ? `${vitals.activeProcesses.length} active` : '—', color: 'text-amber-400', pos: 'top-1/4 left-0 -translate-x-2' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-[6] pointer-events-none flex items-center justify-center"
    >
      {/* Center ring — defines the "around the orb" area */}
      <div className="relative w-[340px] h-[340px] sm:w-[420px] sm:h-[420px]">
        {items.map((item, i) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ delay: i * 0.05, duration: 0.25 }}
            className={`absolute ${item.pos}`}
          >
            <VitalCard
              icon={item.icon}
              label={item.label}
              value={item.value}
              color={item.color}
              delay={i}
            />
          </motion.div>
        ))}

        {/* Active process names — small list floating below intelligence */}
        {vitals && vitals.activeProcesses.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ delay: 0.4 }}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-12 w-48"
          >
            {vitals.activeProcesses.slice(0, 2).map((p, i) => (
              <p key={i} className="text-[9px] font-mono text-slate-500 text-center truncate">↻ {p}</p>
            ))}
          </motion.div>
        )}

        {/* === ATLAS Evolution Stage — holographic growth indicator === */}
        {vitals && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.5, duration: 0.3 }}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-24 w-60"
          >
            <div className="glass-card rounded-xl px-3.5 py-2.5 border border-cyan-500/30">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[8px] font-mono text-cyan-400/60 uppercase tracking-[0.2em]">Evolution Stage</span>
                <span className="text-[10px] font-mono text-cyan-300 font-bold tracking-wider">{vitals.evoStage}</span>
              </div>
              {/* Progress bar toward MASTER */}
              <div className="h-1.5 bg-slate-800/60 rounded-full overflow-hidden mb-2 relative">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${vitals.evoProgress}%` }}
                  transition={{ delay: 0.7, duration: 0.8, ease: 'easeOut' }}
                  className="h-full bg-gradient-to-r from-cyan-500 to-blue-400 rounded-full relative"
                >
                  <div className="absolute inset-0 bg-cyan-400/30 blur-sm" />
                </motion.div>
              </div>
              {/* Sub-metrics — goals, skills, optimization cycles */}
              <div className="flex justify-between text-[8px] font-mono text-slate-500">
                <span className={vitals.goalsCompleted >= 5 ? 'text-cyan-400' : 'text-slate-500'}>
                  {vitals.goalsCompleted}/5 goals
                </span>
                <span className={vitals.skillsActive >= 5 ? 'text-cyan-400' : 'text-slate-500'}>
                  {vitals.skillsActive}/5 skills
                </span>
                <span className={vitals.optApplied >= 2 ? 'text-cyan-400' : 'text-slate-500'}>
                  {vitals.optApplied}/2 opts
                </span>
              </div>
              <div className="text-[7px] font-mono text-cyan-400/40 text-center mt-1.5 tracking-[0.15em] uppercase">
                ⟶ Master
              </div>
            </div>
          </motion.div>
        )}

        {/* Connecting lines — radial feel */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100">
          {items.map((_, i) => {
            const angles = [0, 45, 90, 135, 180, 225];
            const angle = (angles[i] * Math.PI) / 180;
            const x2 = 50 + Math.cos(angle) * 38;
            const y2 = 50 + Math.sin(angle) * 38;
            return (
              <motion.line
                key={i}
                x1="50" y1="50" x2={x2} y2={y2}
                stroke="rgba(6,182,212,0.15)"
                strokeWidth="0.15"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: i * 0.05, duration: 0.3 }}
              />
            );
          })}
        </svg>
      </div>
    </motion.div>
  );
}
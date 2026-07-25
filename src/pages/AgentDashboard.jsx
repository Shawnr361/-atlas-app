import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Brain, Activity, Cpu, Zap, Shield, Code, Calculator, Map, Eye, Mic, Database, Lightbulb, FlaskConical, Briefcase, Wrench } from 'lucide-react';
import { BRAIN_CONFIGS, getSpecialistBrains } from '@/lib/cognitive/brains';
import { getEngineStatus } from '@/lib/cognitive/engine';
import { PERMANENT_RULES } from '@/lib/cognitive/rules';
import { base44 } from '@/api/base44Client';
import ExitButton from '@/components/atlas/ExitButton';

const BRAIN_ICONS = {
  executive: Cpu, reasoning: Brain, coding: Code, mathematics: Calculator,
  planning: Map, vision: Eye, speech: Mic, memory: Database,
  creativity: Lightbulb, scientific: FlaskConical, business: Briefcase,
  security: Shield, mechanics: Wrench,
};

export default function AgentDashboard() {
  const [status, setStatus] = useState(null);
  const [agents, setAgents] = useState([]);

  useEffect(() => {
    setStatus(getEngineStatus());
    base44.entities.AgentRecord.filter({ status: 'Active' }, '-created_date', 20)
      .then(setAgents).catch(() => {});
    const interval = setInterval(() => setStatus(getEngineStatus()), 3000);
    return () => clearInterval(interval);
  }, []);

  const specialists = getSpecialistBrains();
  const executive = BRAIN_CONFIGS.find(b => b.isRouter);

  return (
    <div className="min-h-screen pt-8 pb-32 px-6 lg:pl-24">
      <ExitButton />
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="text-3xl font-bold text-cyan-300 glow-text mb-2">Agent Dashboard</h1>
          <p className="text-sm text-slate-400">43 specialist brains · specialist for everything and anything</p>
        </motion.div>

        {/* Engine Status */}
        {status && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
            {[
              { label: 'Interactions', value: status.totalInteractions, icon: Activity },
              { label: 'Avg Latency', value: `${status.averageLatency}ms`, icon: Zap },
              { label: 'Brains Used', value: status.brainsUsed?.length || 0, icon: Brain },
              { label: 'Active Proposals', value: status.activeProposals, icon: Cpu },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="glass-card rounded-xl p-4">
                <Icon className="w-4 h-4 text-cyan-400/60 mb-2" />
                <div className="text-2xl font-bold text-cyan-300 font-mono">{value}</div>
                <div className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Executive Brain */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-6">
          <div className="glass-card rounded-2xl p-5 border border-cyan-500/30">
            <div className="flex items-center gap-3 mb-3">
              {React.createElement(BRAIN_ICONS[executive.id] || Cpu, { className: 'w-6 h-6 text-cyan-400' })}
              <div>
                <h2 className="text-lg font-bold text-cyan-300">{executive.name}</h2>
                <p className="text-xs text-slate-400">{executive.specialty}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {executive.responsibilities.map(r => (
                <span key={r} className="text-[10px] px-2 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">{r}</span>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Specialist Brains */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {specialists.map((brain, i) => {
            const Icon = BRAIN_ICONS[brain.id] || Brain;
            const usage = status?.brainUsage?.[brain.id] || 0;
            return (
              <motion.div
                key={brain.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i }}
                className="glass-card rounded-xl p-4"
              >
                <div className="flex items-start justify-between mb-3">
                  <Icon className={`w-5 h-5 ${brain.isSecurity ? 'text-purple-400' : 'text-cyan-400'}`} />
                  {usage > 0 && (
                    <span className="text-[9px] font-mono text-cyan-400/60">{usage} uses</span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-200 mb-1">{brain.name}</h3>
                <p className="text-[11px] text-slate-500 mb-3">{brain.specialty}</p>
                <div className="flex flex-wrap gap-1">
                  {brain.responsibilities.map(r => (
                    <span key={r} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800/50 text-slate-400">{r}</span>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Permanent Rules */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-8">
          <h2 className="text-lg font-bold text-cyan-300 mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5" /> Permanent Rules
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {PERMANENT_RULES.map(rule => (
              <div key={rule.id} className="glass-card rounded-lg px-3 py-2 flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${rule.enforcement === 'blocking' ? 'bg-red-400' : rule.enforcement === 'logging' ? 'bg-cyan-400' : 'bg-amber-400'}`} />
                <span className="text-xs text-slate-300">{rule.text}</span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-slate-600 mt-2">These rules are ultimate and permanent. The AI cannot change them.</p>
        </motion.div>
      </div>
    </div>
  );
}
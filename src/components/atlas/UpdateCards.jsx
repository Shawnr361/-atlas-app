import React from 'react';
import { motion } from 'framer-motion';
import {
  Target, TrendingUp, Brain, Gauge, Zap, Lightbulb, BarChart3,
  CheckCircle2, Circle, Clock, AlertCircle,
} from 'lucide-react';

const CATEGORY_CONFIG = {
  Goal: { icon: Target, color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/20' },
  Business: { icon: BarChart3, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  Skill: { icon: Brain, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
  Performance: { icon: Gauge, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
  Memory: { icon: Lightbulb, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
  Optimization: { icon: Zap, color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
};

const STATUS_ICON = {
  Completed: CheckCircle2, Active: Circle, 'In Progress': Clock, Executing: Clock,
  Pending: Clock, Done: CheckCircle2, Validated: CheckCircle2, Applied: CheckCircle2,
};

function statusColor(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('complet') || s.includes('done') || s.includes('applied') || s.includes('validated')) return 'text-emerald-400';
  if (s.includes('progress') || s.includes('executing') || s.includes('active')) return 'text-cyan-400';
  if (s.includes('pending') || s.includes('learning')) return 'text-amber-400';
  if (s.includes('fail') || s.includes('error')) return 'text-red-400';
  return 'text-slate-400';
}

export default function UpdateCards({ cards }) {
  if (!cards || cards.length === 0) {
    return (
      <div className="flex items-center justify-center h-full py-8">
        <p className="text-xs text-slate-500 font-light">No active updates right now.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {cards.map((card, i) => {
        const cfg = CATEGORY_CONFIG[card.category] || CATEGORY_CONFIG.Goal;
        const Icon = cfg.icon;
        const StatusIcon = STATUS_ICON[card.status] || Circle;
        const sColor = statusColor(card.status);

        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.35 }}
            className={`glass-card rounded-xl p-3 border ${cfg.border} ${cfg.bg}`}
          >
            <div className="flex items-start gap-2.5">
              <div className={`shrink-0 w-7 h-7 rounded-lg ${cfg.bg} flex items-center justify-center border ${cfg.border}`}>
                <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <p className="text-[11px] font-medium text-slate-200 truncate">{card.title}</p>
                  {card.status && (
                    <div className={`flex items-center gap-1 shrink-0 ${sColor}`}>
                      <StatusIcon className="w-3 h-3" />
                      <span className="text-[8px] font-mono uppercase tracking-wider">{card.status}</span>
                    </div>
                  )}
                </div>
                {card.detail && (
                  <p className="text-[10px] text-slate-400 leading-relaxed line-clamp-2">{card.detail}</p>
                )}
                {card.progress != null && card.progress > 0 && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1 h-1 rounded-full bg-slate-700/50 overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${cfg.color.replace('text-', 'bg-')}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, card.progress)}%` }}
                        transition={{ delay: i * 0.06 + 0.2, duration: 0.6, ease: 'easeOut' }}
                      />
                    </div>
                    <span className="text-[9px] font-mono text-slate-500 tabular-nums">{Math.round(card.progress)}%</span>
                  </div>
                )}
                {card.metric && (
                  <p className={`text-[10px] font-mono ${cfg.color} mt-1`}>{card.metric}</p>
                )}
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
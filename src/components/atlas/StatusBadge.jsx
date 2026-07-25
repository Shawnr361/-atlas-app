import React from 'react';
import { motion } from 'framer-motion';

const badgeStyles = {
  Active: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Learning: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Proposed: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  Pending: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  'In Progress': 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  Optimizing: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  Completed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Failed: 'bg-red-500/15 text-red-400 border-red-500/30',
  Applied: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Reverted: 'bg-red-500/15 text-red-400 border-red-500/30',
  Testing: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  High: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  Medium: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  Low: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
};

const dotColors = {
  Active: 'bg-emerald-400',
  Learning: 'bg-amber-400',
  Proposed: 'bg-slate-400',
  Pending: 'bg-slate-400',
  'In Progress': 'bg-cyan-400',
  Optimizing: 'bg-purple-400',
  Completed: 'bg-emerald-400',
  Failed: 'bg-red-400',
  Applied: 'bg-emerald-400',
  Reverted: 'bg-red-400',
  Testing: 'bg-amber-400',
  Critical: 'bg-red-400',
  High: 'bg-orange-400',
  Medium: 'bg-cyan-400',
  Low: 'bg-slate-400',
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider border ${
        badgeStyles[status] || badgeStyles.Pending
      }`}
    >
      <motion.span
        className={`w-1.5 h-1.5 rounded-full ${dotColors[status] || dotColors.Pending}`}
        animate={{ opacity: [1, 0.3, 1] }}
        transition={{ duration: 2, repeat: Infinity }}
      />
      {status}
    </span>
  );
}
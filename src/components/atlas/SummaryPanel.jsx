import React from 'react';
import { motion } from 'framer-motion';

export default function SummaryPanel({ title, icon: Icon, accent = 'cyan', children, onMore }) {
  const accents = {
    cyan: 'border-cyan-500/20 text-cyan-400',
    purple: 'border-purple-500/20 text-purple-400',
    emerald: 'border-emerald-500/20 text-emerald-400',
    amber: 'border-amber-500/20 text-amber-400',
  };
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className={`glass-card rounded-xl p-4 ${accents[accent]}`}
    >
      <div className="flex items-center gap-2 mb-3">
        {Icon && <Icon className="w-4 h-4" />}
        <h3 className="text-xs font-mono uppercase tracking-widest text-slate-300">{title}</h3>
        {onMore && (
          <button onClick={onMore} className="ml-auto text-[10px] font-mono text-slate-500 hover:text-cyan-400 transition-colors">
            View →
          </button>
        )}
      </div>
      {children}
    </motion.div>
  );
}
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Cpu, Brain, TrendingUp } from 'lucide-react';

const NODES = [
  { key: 'goals', label: 'Goals', icon: Target, angle: -135 },
  { key: 'skills', label: 'Skills', icon: Cpu, angle: -45 },
  { key: 'memory', label: 'Memory', icon: Brain, angle: 135 },
  { key: 'optimize', label: 'Optimize', icon: TrendingUp, angle: 45 },
];

export default function OrbRadialMenu({ activePanel, onSelect }) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center pointer-events-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Invisible hover zone around orb center */}
      <div
        className="absolute pointer-events-auto rounded-full"
        style={{ width: 280, height: 280 }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      />

      <AnimatePresence>
        {hovered && (
          <>
            {/* Expanding ring */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="absolute rounded-full border border-cyan-500/15 pointer-events-none"
              style={{ width: 220, height: 220 }}
            />

            {NODES.map(({ key, label, icon: Icon, angle }) => {
              const rad = (angle * Math.PI) / 180;
              const radius = 130;
              const x = Math.cos(rad) * radius;
              const y = Math.sin(rad) * radius;
              const isActive = activePanel === key;
              return (
                <motion.button
                  key={key}
                  initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  animate={{ opacity: 1, scale: 1, x, y }}
                  exit={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: 0.05,
                    type: 'spring',
                    stiffness: 200,
                    damping: 18,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(isActive ? null : key);
                  }}
                  whileHover={{ scale: 1.15 }}
                  whileTap={{ scale: 0.9 }}
                  className="absolute pointer-events-auto flex flex-col items-center justify-center gap-1"
                >
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                      isActive
                        ? 'bg-cyan-500/30 border border-cyan-400/50 shadow-[0_0_20px_rgba(6,182,212,0.4)]'
                        : 'bg-slate-900/60 border border-cyan-500/15 backdrop-blur-md'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-cyan-300' : 'text-slate-400'}`} />
                  </div>
                  <span className={`text-[9px] font-mono tracking-wider ${isActive ? 'text-cyan-300' : 'text-slate-600'}`}>
                    {label}
                  </span>
                </motion.button>
              );
            })}
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
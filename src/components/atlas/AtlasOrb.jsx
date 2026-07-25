import React, { useRef, useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

const statusColors = {
  Active: { from: '#06b6d4', to: '#8b5cf6', glow: '#06b6d4' },
  Thinking: { from: '#f59e0b', to: '#ef4444', glow: '#f59e0b' },
  Optimizing: { from: '#10b981', to: '#06b6d4', glow: '#10b981' },
};

export default function AtlasOrb({ status = 'Active' }) {
  const colors = statusColors[status] || statusColors.Active;
  const containerRef = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Mouse-reactive 3D tilt
  useEffect(() => {
    const handle = (e) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (e.clientX - cx) / (rect.width / 2);
      const dy = (e.clientY - cy) / (rect.height / 2);
      setTilt({ x: dy * -12, y: dx * 12 });
    };
    window.addEventListener('mousemove', handle);
    window.addEventListener('touchmove', (e) => e.touches[0] && handle({ clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }));
    return () => {
      window.removeEventListener('mousemove', handle);
    };
  }, []);

  const isThinking = status === 'Thinking' || status === 'Optimizing';

  return (
    <div
      ref={containerRef}
      className="relative flex items-center justify-center"
      style={{ perspective: 800, width: 320, height: 320 }}
    >
      {/* Outer atmospheric glow */}
      <motion.div
        className="absolute rounded-full opacity-30"
        style={{ width: 300, height: 300, background: `radial-gradient(circle, ${colors.glow}40, transparent 70%)` }}
        animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.15, 0.3] }}
        transition={{ duration: isThinking ? 1.5 : 4, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* 3D rotating rings layer */}
      <motion.div
        className="absolute"
        style={{ width: 280, height: 280, transformStyle: 'preserve-3d', rotateX: tilt.x, rotateY: tilt.y }}
        animate={{ rotateY: [0, 360] }}
        transition={{ duration: 25, repeat: Infinity, ease: 'linear' }}
      >
        {/* Ring 1 - horizontal */}
        <div
          className="absolute inset-0 rounded-full border-2"
          style={{
            borderColor: `${colors.from}40`,
            transform: 'rotateX(75deg)',
            boxShadow: `0 0 20px ${colors.from}30`,
          }}
        />
        {/* Ring 2 - tilted */}
        <div
          className="absolute inset-4 rounded-full border"
          style={{
            borderColor: `${colors.to}30`,
            transform: 'rotateX(70deg) rotateY(20deg)',
          }}
        />
        {/* Arc segments */}
        {[0, 90, 180, 270].map((deg) => (
          <div
            key={deg}
            className="absolute inset-0 rounded-full"
            style={{
              transform: `rotateZ(${deg}deg) rotateX(75deg)`,
              background: `conic-gradient(from 0deg, transparent 0deg, ${colors.from}80 20deg, transparent 40deg)`,
              mask: 'radial-gradient(circle, transparent 58%, black 60%, black 62%, transparent 64%)',
              WebkitMask: 'radial-gradient(circle, transparent 58%, black 60%, black 62%, transparent 64%)',
            }}
          />
        ))}
      </motion.div>

      {/* Counter-rotating ring layer */}
      <motion.div
        className="absolute"
        style={{ width: 240, height: 240, transformStyle: 'preserve-3d', rotateX: tilt.x, rotateY: tilt.y }}
        animate={{ rotateY: [360, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
      >
        <div
          className="absolute inset-0 rounded-full border border-dashed"
          style={{ borderColor: `${colors.from}30`, transform: 'rotateX(65deg) rotateZ(30deg)' }}
        />
        <div
          className="absolute inset-6 rounded-full border"
          style={{ borderColor: `${colors.to}25`, transform: 'rotateY(80deg)' }}
        />
      </motion.div>

      {/* Core orb */}
      <motion.div
        className="relative rounded-full"
        style={{
          width: 120,
          height: 120,
          background: `radial-gradient(circle at 35% 30%, ${colors.from}, ${colors.to} 70%, ${colors.to}cc)`,
          boxShadow: `0 0 60px ${colors.glow}80, 0 0 120px ${colors.glow}40, inset 0 0 30px rgba(255,255,255,0.15)`,
          rotateX: tilt.x * 0.5,
          rotateY: tilt.y * 0.5,
        }}
        animate={{
          scale: isThinking ? [1, 1.12, 1] : [1, 1.05, 1],
          boxShadow: isThinking
            ? [`0 0 60px ${colors.glow}80, 0 0 120px ${colors.glow}40`, `0 0 100px ${colors.glow}ff, 0 0 200px ${colors.glow}80`, `0 0 60px ${colors.glow}80, 0 0 120px ${colors.glow}40`]
            : `0 0 60px ${colors.glow}80, 0 0 120px ${colors.glow}40`,
        }}
        transition={{ duration: isThinking ? 0.8 : 3, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Inner light */}
        <div
          className="absolute inset-4 rounded-full opacity-50"
          style={{ background: 'radial-gradient(circle at 40% 40%, white, transparent 60%)' }}
        />
        {/* Core pulse ring */}
        <motion.div
          className="absolute inset-0 rounded-full border-2"
          style={{ borderColor: `${colors.from}80` }}
          animate={{ scale: [1, 1.6], opacity: [0.6, 0] }}
          transition={{ duration: isThinking ? 1 : 2.5, repeat: Infinity, ease: 'easeOut' }}
        />
      </motion.div>

      {/* Status label */}
      <motion.div
        className="absolute -bottom-2 flex items-center gap-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <motion.div
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: colors.from, boxShadow: `0 0 8px ${colors.from}` }}
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: isThinking ? 0.6 : 1.5, repeat: Infinity }}
        />
        <span className="text-sm font-mono tracking-[0.3em] uppercase text-cyan-300/80">
          {status}
        </span>
      </motion.div>
    </div>
  );
}
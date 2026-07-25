import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';

/**
 * A vital-sign card with:
 * - Continuous idle organic drift (figure-8 / circular path, per-card randomized)
 * - Hover (desktop) / touch (mobile) scale-up + glow boost
 * - Transform-only animations for smooth performance
 */
export default function VitalCard({ icon: Icon, label, value, color, delay }) {
  const [hovered, setHovered] = useState(false);
  const driftRef = useRef(null);
  const innerRef = useRef(null);

  // Generate per-card drift params once — independent radius, speed, phase
  const params = useRef({
    radiusX: 3 + Math.random() * 4,   // 3-7px horizontal sway
    radiusY: 3 + Math.random() * 4,   // 3-7px vertical drift
    speed: 0.4 + Math.random() * 0.4,  // 0.4-0.8 rad/s (slow, several seconds/loop)
    phase: Math.random() * Math.PI * 2,
    lissajous: Math.random() > 0.5 ? 1 : 2, // 1=circular, 2=figure-8
  }).current;

  useEffect(() => {
    let raf;
    const animate = () => {
      const t = performance.now() / 1000 * params.speed + params.phase;
      // Parametric path: x = rX*cos(t), y = rY*sin(t*lissajous)
      // lissajous=1 → ellipse, lissajous=2 → figure-8
      const x = params.radiusX * Math.cos(t);
      const y = params.radiusY * Math.sin(t * params.lissajous);
      if (driftRef.current) {
        driftRef.current.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
      }
      raf = requestAnimationFrame(animate);
    };
    animate();
    return () => cancelAnimationFrame(raf);
  }, [params]);

  return (
    <div
      ref={driftRef}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onTouchStart={() => setHovered(true)}
      onTouchEnd={() => setHovered(false)}
      style={{ pointerEvents: 'auto', willChange: 'transform' }}
    >
      <motion.div
        ref={innerRef}
        animate={{
          scale: hovered ? 1.05 : 1,
          boxShadow: hovered
            ? '0 0 24px rgba(6,182,212,0.35), 0 0 48px rgba(6,182,212,0.12)'
            : '0 0 12px rgba(6,182,212,0.08)',
          borderColor: hovered ? 'rgba(6,182,212,0.45)' : 'rgba(6,182,212,0.2)',
        }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="glass-card rounded-xl px-3 py-2 border flex items-center gap-2 min-w-[110px] cursor-pointer"
        style={{ borderColor: 'rgba(6,182,212,0.2)' }}
      >
        <Icon className={`w-3.5 h-3.5 ${color} flex-shrink-0`} />
        <div>
          <p className="text-[8px] font-mono text-slate-500 uppercase tracking-wider">{label}</p>
          <p className={`text-[11px] font-mono ${color}`}>{value}</p>
        </div>
      </motion.div>
    </div>
  );
}
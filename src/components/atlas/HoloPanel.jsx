import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ArrowUpRight, Volume2, X } from 'lucide-react';

/**
 * HoloPanel — a holographic information panel that emerges from the orb center
 * and floats to its corner position. Hidden by default; appears when `summoned`.
 */
export default function HoloPanel({ corner, title, icon: Icon, onMore, count, children, narrationText, summoned, onDismiss }) {
  const [hovered, setHovered] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  // Corner position mapping — panels float near corners with some offset
  const cornerClasses = {
    'top-left': 'top-24 left-28',
    'top-right': 'top-24 right-8',
    'bottom-left': 'bottom-8 left-28',
    'bottom-right': 'bottom-8 right-8',
  };

  const handleMouseMove = useCallback((e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 10, ry: x * 10 });
  }, []);

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
    setHovered(false);
  };

  const stopSpeaking = () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const narrate = useCallback(() => {
    if (!narrationText || !('speechSynthesis' in window)) return;
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(narrationText);
    u.rate = 1.0; u.pitch = 0.8;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }, [narrationText]);

  // Auto-narrate when summoned
  React.useEffect(() => {
    if (summoned && narrationText) {
      const timer = setTimeout(() => narrate(), 600);
      return () => clearTimeout(timer);
    } else {
      stopSpeaking();
    }
  }, [summoned, narrationText]);

  return (
    <AnimatePresence>
      {summoned && (
        <motion.div
          initial={{ opacity: 0, scale: 0, x: 0, y: 0, filter: 'blur(10px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0, filter: 'blur(10px)' }}
          transition={{
            duration: 0.5,
            type: 'spring',
            stiffness: 180,
            damping: 20,
          }}
          className={`fixed ${cornerClasses[corner]} w-64 z-30`}
          style={{ perspective: 1000 }}
        >
          {/* Holographic beam from orb to panel */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.15 }}
            exit={{ opacity: 0 }}
            className="absolute -inset-4 rounded-2xl pointer-events-none"
            style={{
              background: 'radial-gradient(ellipse at center, rgba(6,182,212,0.08), transparent 70%)',
            }}
          />

          <motion.div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={handleMouseLeave}
            animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="glass-card rounded-xl overflow-hidden border border-cyan-500/20 relative"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Scanline shimmer effect */}
            <motion.div
              initial={{ y: '-100%' }}
              animate={{ y: '200%' }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear', delay: 0.5 }}
              className="absolute inset-x-0 h-8 pointer-events-none"
              style={{
                background: 'linear-gradient(180deg, transparent, rgba(6,182,212,0.08), transparent)',
              }}
            />

            {/* Header */}
            <div className="flex items-center gap-2 px-3 py-2.5 relative" style={{ transform: 'translateZ(30px)' }}>
              <Icon className="w-4 h-4 text-cyan-400 flex-shrink-0" />
              <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-300">{title}</h2>
              {count > 0 && <span className="text-[9px] font-mono text-cyan-500/60">{count}</span>}
              {speaking && (
                <motion.div animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 0.6, repeat: Infinity }}>
                  <Volume2 className="w-3 h-3 text-cyan-400" />
                </motion.div>
              )}
              <div className="ml-auto flex items-center gap-1.5">
                {onMore && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); stopSpeaking(); onMore(); }}
                    className="text-cyan-500/60 hover:text-cyan-400 transition-colors"
                  >
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); stopSpeaking(); onDismiss(); }}
                  className="text-slate-500 hover:text-slate-300 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div
              className="px-2 pb-2 space-y-1.5 max-h-[35vh] overflow-y-auto scrollbar-thin"
              style={{ transform: 'translateZ(15px)' }}
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
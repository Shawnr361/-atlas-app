import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ArrowUpRight, Volume2 } from 'lucide-react';

export default function CornerCard({ pos, title, icon: Icon, onMore, count, children, narrationText, defaultOpen = false }) {
  const [hovered, setHovered] = useState(false);
  const [open, setOpen] = useState(defaultOpen);
  const [speaking, setSpeaking] = useState(false);
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  // Respond to external open requests (e.g. voice commands)
  useEffect(() => {
    if (defaultOpen && !open) {
      setOpen(true);
      setTimeout(() => narrate(), 300);
    }
  }, [defaultOpen]);

  const handleMouseMove = useCallback((e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 14, ry: x * 14 });
  }, []);

  const handleMouseEnter = () => setHovered(true);

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
    setHovered(false);
  };

  const stopSpeaking = () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const narrate = useCallback(() => {
    if (!narrationText) return;
    if (!('speechSynthesis' in window)) return;
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(narrationText);
    u.rate = 1.0; u.pitch = 0.8;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }, [narrationText]);

  const handleClick = () => {
    const newState = !open;
    setOpen(newState);
    if (newState) {
      // Slight delay so the expand animation starts before narration
      setTimeout(() => narrate(), 300);
    } else {
      stopSpeaking();
    }
  };

  const cls = pos ? `fixed ${pos} w-64 z-20` : 'z-20';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className={cls}
      style={{ perspective: 1000 }}
    >
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="glass-card rounded-xl overflow-hidden border border-cyan-500/15 cursor-pointer relative"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Glow border on hover */}
        {hovered && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 rounded-xl pointer-events-none"
            style={{ boxShadow: '0 0 30px rgba(6, 182, 212, 0.2), inset 0 0 20px rgba(6, 182, 212, 0.05)' }}
          />
        )}

        {/* Header — elevated in 3D space */}
        <div
          className="flex items-center gap-2 px-3 py-2.5 relative"
          style={{ transform: 'translateZ(40px)' }}
        >
          <div className="relative">
            <Icon className="w-4 h-4 text-cyan-400 flex-shrink-0" />
            {hovered && (
              <motion.div
                layoutId={`icon-glow-${title}`}
                className="absolute inset-0 rounded-full bg-cyan-400/20 blur-md"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            )}
          </div>
          <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-300">{title}</h2>
          {count > 0 && <span className="text-[9px] font-mono text-cyan-500/60">{count}</span>}
          {speaking && (
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 0.8, repeat: Infinity }}
            >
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
            <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </motion.div>
          </div>
        </div>

        {/* Hover preview — shows first items when hovered but not clicked */}
        <AnimatePresence>
          {hovered && !open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 0.75 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <div className="px-2 pb-2 space-y-1 max-h-[100px] overflow-y-auto scrollbar-thin pointer-events-none">
                {children}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Full expand — on click, with narration */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div
                className="px-2 pb-2 space-y-1.5 max-h-[40vh] overflow-y-auto scrollbar-thin"
                style={{ transform: 'translateZ(20px)' }}
              >
                {children}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hint text */}
        {!open && !hovered && (
          <div className="px-3 pb-1.5">
            <p className="text-[8px] font-mono text-slate-600 tracking-wider">Hover to preview · Click to narrate</p>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
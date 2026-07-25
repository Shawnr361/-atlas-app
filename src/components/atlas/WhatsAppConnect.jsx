import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, Check, GripVertical } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function WhatsAppConnect() {
  const [showPanel, setShowPanel] = useState(false);
  const [visible, setVisible] = useState(true);
  const [manuallyHidden, setManuallyHidden] = useState(false);
  const [position, setPosition] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const connectUrl = base44.agents.getWhatsAppConnectURL('atlas');

  // Initial position — top-left corner, well away from the chat bar at the bottom
  useEffect(() => {
    setPosition({ x: 16, y: 80 });
    setInitialized(true);
  }, []);

  // Auto-hide after 6 seconds of inactivity; reappear after 12s
  // Only runs if the user hasn't manually hidden the button
  useEffect(() => {
    if (manuallyHidden) return;
    if (!visible) {
      const showTimer = setTimeout(() => setVisible(true), 12000);
      return () => clearTimeout(showTimer);
    }
    const hideTimer = setTimeout(() => setVisible(false), 6000);
    return () => clearTimeout(hideTimer);
  }, [visible, showPanel, manuallyHidden]);

  // Reappear on mouse movement or touch — only if not manually hidden
  useEffect(() => {
    if (manuallyHidden) return;
    const handleActivity = () => setVisible(true);
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('touchstart', handleActivity);
    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
    };
  }, [manuallyHidden]);

  if (!initialized || !position) return null;

  return (
    <>
      <AnimatePresence>
        {visible && !showPanel && !manuallyHidden && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.3 }}
            drag
            dragMomentum={false}
            dragElastic={0}
            onDragEnd={(_, info) => {
              setPosition(prev => ({
                x: Math.max(8, Math.min(window.innerWidth - 56, prev.x + info.offset.x)),
                y: Math.max(72, Math.min(window.innerHeight - 72, prev.y + info.offset.y)),
              }));
            }}
            style={{
              position: 'fixed',
              left: position.x,
              top: position.y,
              zIndex: 55,
              touchAction: 'none',
            }}
            className="relative w-12 h-12"
          >
            {/* Hide button — tiny X on top-right of the green button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setManuallyHidden(true);
                setVisible(false);
              }}
              className="absolute -top-1.5 -right-1.5 z-10 w-4 h-4 rounded-full bg-slate-900 border border-cyan-500/40 flex items-center justify-center hover:bg-slate-800 transition-colors"
              aria-label="Hide WhatsApp button"
            >
              <X className="w-2.5 h-2.5 text-cyan-400" />
            </button>

            {/* Main WhatsApp button */}
            <button
              onClick={() => setShowPanel(true)}
              className="w-12 h-12 rounded-full bg-[#25D366] flex items-center justify-center shadow-lg cursor-grab active:cursor-grabbing"
              style={{ boxShadow: '0 4px 20px rgba(37, 211, 102, 0.4)' }}
              aria-label="Connect ATLAS to WhatsApp"
            >
              <MessageCircle className="w-5 h-5 text-white" />
            </button>

            {/* Drag hint icon */}
            <GripVertical className="absolute -bottom-1 -right-1 w-3 h-3 text-slate-600 pointer-events-none" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPanel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setShowPanel(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="glass-card rounded-2xl border border-cyan-500/20 max-w-sm w-full p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#25D366]/20 flex items-center justify-center">
                    <MessageCircle className="w-4 h-4 text-[#25D366]" />
                  </div>
                  <span className="text-sm font-mono text-cyan-400 tracking-wider uppercase">WhatsApp</span>
                </div>
                <button
                  onClick={() => setShowPanel(false)}
                  className="text-slate-500 hover:text-slate-300 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <h3 className="text-lg text-slate-100 font-light mb-2">
                Take ATLAS everywhere.
              </h3>
              <p className="text-sm text-slate-400 font-light leading-relaxed mb-5">
                Connect your WhatsApp and ATLAS will live right where you already chat. Ask her anything, anytime — she'll text you back with the same personality, memory, and brain she has here.
              </p>

              <div className="space-y-2 mb-5">
                {[
                  'Same ATLAS — memory, personality, humor',
                  'Text her naturally on WhatsApp',
                  'She remembers what you tell her',
                ].map((feature) => (
                  <div key={feature} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
                    <span className="text-xs text-slate-400 font-light">{feature}</span>
                  </div>
                ))}
              </div>

              <a
                href={connectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#25D366] text-white text-sm font-medium hover:bg-[#1ebe57] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Connect WhatsApp
              </a>
              <p className="text-[10px] font-mono text-slate-600 text-center mt-3 tracking-wider">
                Opens WhatsApp · Follow the prompts
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
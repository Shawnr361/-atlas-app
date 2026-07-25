import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';

export default function ErrorBanner({ error, onDismiss }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-[90%] sm:max-w-lg pointer-events-auto"
        >
          <div className="glass-card rounded-xl px-4 py-3 border border-red-500/40 bg-red-950/50 backdrop-blur-xl">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-mono text-red-400/70 tracking-[0.2em] uppercase mb-1">Pipeline Error</p>
                <p className="text-xs text-red-200 font-mono break-words leading-relaxed">{error}</p>
              </div>
              {onDismiss && (
                <button onClick={onDismiss} className="text-red-400/50 hover:text-red-300 flex-shrink-0 transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
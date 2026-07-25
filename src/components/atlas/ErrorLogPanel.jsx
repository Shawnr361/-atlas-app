import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle, Trash2, ScrollText } from 'lucide-react';
import { getErrorLog, clearErrorLog } from '@/lib/errorLog';

export default function ErrorLogPanel({ show, onClose }) {
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    if (show) setErrors(getErrorLog());
  }, [show]);

  const handleClear = () => {
    clearErrorLog();
    setErrors([]);
  };

  const formatTime = (ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm pointer-events-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card rounded-2xl border border-cyan-500/20 max-w-lg w-[90%] max-h-[70vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-cyan-500/10">
              <div className="flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-mono text-cyan-400 tracking-[0.2em] uppercase">Error Log</h3>
              </div>
              <div className="flex items-center gap-2">
                {errors.length > 0 && (
                  <button onClick={handleClear} className="text-slate-500 hover:text-red-400 transition-colors" aria-label="Clear log">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors" aria-label="Close">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin px-5 py-3">
              {errors.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <AlertTriangle className="w-8 h-8 text-cyan-400/30 mb-3" />
                  <p className="text-xs text-slate-500 font-mono">No errors recorded</p>
                  <p className="text-[10px] text-slate-600 mt-1">All systems nominal</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {errors.map((err) => (
                    <div key={err.id} className="rounded-lg bg-slate-950/40 border border-red-500/10 px-3 py-2">
                      <span className="text-[9px] font-mono text-cyan-400/40 tabular-nums block mb-1">{formatTime(err.timestamp)}</span>
                      <p className="text-xs text-red-200/80 font-mono break-words leading-relaxed">{err.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessagesSquare, X } from 'lucide-react';

// Reads the live session transcript ATLAS keeps on the phone (localStorage,
// written by rememberTurn in atlasBrain). Shape: [{ u, a, at }], newest last.
function readLog() {
  try {
    const hist = JSON.parse(localStorage.getItem('atlas_chat_history') || '[]');
    return Array.isArray(hist) ? hist : [];
  } catch {
    return [];
  }
}

/**
 * A small collapsible box on the main screen that lists the current session's
 * chat. Tap the tab to open, tap again to close. It is NOT a full-screen
 * pop-up — it sits in the top-left corner and scrolls on its own.
 */
export default function SessionChatBox() {
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState([]);
  const scrollRef = useRef(null);

  // Only read (and keep refreshing) while the box is open — no cost when closed.
  useEffect(() => {
    if (!open) return;
    setLog(readLog());
    const id = setInterval(() => setLog(readLog()), 1500);
    return () => clearInterval(id);
  }, [open]);

  // Keep the newest turn in view.
  useEffect(() => {
    if (open && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [log, open]);

  return (
    <div className="fixed top-20 left-3 z-30 pointer-events-none">
      <button
        onClick={() => setOpen((o) => !o)}
        className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full glass-card border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 transition-colors shadow-lg"
        aria-label={open ? 'Close session chat' : 'Open session chat'}
      >
        {open ? <X className="w-4 h-4" /> : <MessagesSquare className="w-4 h-4" />}
        <span className="text-[10px] font-mono uppercase tracking-wider">Chat</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto mt-2 w-[78vw] max-w-sm rounded-2xl glass-card border border-cyan-500/20 p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">This session</span>
              <span className="text-[10px] font-mono text-slate-500">
                {log.length} {log.length === 1 ? 'turn' : 'turns'}
              </span>
            </div>
            <div ref={scrollRef} className="max-h-[50vh] overflow-y-auto scrollbar-thin space-y-2 pr-1">
              {log.length === 0 ? (
                <p className="text-[11px] text-slate-500 py-6 text-center">
                  No messages in this session yet. Talk to ATLAS and they'll show up here.
                </p>
              ) : (
                log.map((t, i) => (
                  <div key={t.at || i} className="space-y-1">
                    {t.u && (
                      <div className="ml-6 rounded-lg bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1.5 text-[11px] text-cyan-100">
                        <p className="whitespace-pre-wrap leading-relaxed">{t.u}</p>
                      </div>
                    )}
                    {t.a && (
                      <div className="mr-6 rounded-lg bg-slate-900/80 border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300">
                        <p className="whitespace-pre-wrap leading-relaxed">{t.a}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

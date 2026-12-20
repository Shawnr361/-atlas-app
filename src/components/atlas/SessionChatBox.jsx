import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessagesSquare, X, Network } from 'lucide-react';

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
  const [showDiagram, setShowDiagram] = useState(false);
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
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowDiagram(d => !d)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 hover:bg-cyan-500/30 transition-colors"
                  title="View ATLAS Architecture Diagram"
                >
                  <Network className="w-3 h-3" />
                  <span>{showDiagram ? 'Chat' : 'Diagram'}</span>
                </button>
                <span className="text-[10px] font-mono text-slate-500">
                  {log.length} {log.length === 1 ? 'turn' : 'turns'}
                </span>
              </div>
            </div>
            <div ref={scrollRef} className="max-h-[50vh] overflow-y-auto scrollbar-thin space-y-2 pr-1">
              {showDiagram ? (
                <div className="space-y-3 py-2 text-[11px] text-slate-300">
                  <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-200">
                    <div className="font-mono font-bold text-cyan-300 mb-1">1. Input & Context</div>
                    <p className="text-[10px] text-slate-400">Voice / Text input combined with memory logs from previous turns.</p>
                  </div>
                  <div className="text-center text-cyan-500/50 font-mono text-[10px]">↓</div>
                  <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-200">
                    <div className="font-mono font-bold text-slate-300 mb-1">2. ATLAS Brain & Verification</div>
                    <p className="text-[10px] text-slate-400">Step-by-step reasoning, fact checking, and OpenRouter LLM call.</p>
                  </div>
                  <div className="text-center text-cyan-500/50 font-mono text-[10px]">↓</div>
                  <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-200">
                    <div className="font-mono font-bold text-emerald-300 mb-1">3. Response & Learning</div>
                    <p className="text-[10px] text-emerald-400/80">Friendly companion reply (Pidgin/English) + adaptive memory update.</p>
                  </div>
                </div>
              ) : log.length === 0 ? (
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

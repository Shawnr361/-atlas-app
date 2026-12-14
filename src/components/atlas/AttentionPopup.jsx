import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogIn, ShieldCheck, HelpCircle, AlertCircle, X, ExternalLink } from 'lucide-react';

const ICONS = { 'sign-in': LogIn, permission: ShieldCheck, choice: HelpCircle, alert: AlertCircle };

// One pop-up at a time; others wait their turn.
export default function AttentionPopup() {
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    const onAsk = (e) => setQueue((q) => [...q, e.detail]);
    window.addEventListener('atlas-attention', onAsk);
    return () => window.removeEventListener('atlas-attention', onAsk);
  }, []);

  const current = queue[0];
  const close = (value) => {
    if (!current) return;
    current.resolve(value);
    setQueue((q) => q.slice(1));
  };

  const press = async (a) => {
    if (a.href) window.open(a.href, '_blank', 'noopener,noreferrer');
    let value = a.value ?? a.label;
    if (a.run) {
      try { value = (await a.run()) ?? value; } catch { /* keep the button's value */ }
    }
    close(value);
  };

  const Icon = current ? ICONS[current.icon] || AlertCircle : null;

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          key={current.id}
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="atlas-attention-title"
        >
          <motion.div
            className="w-full max-w-sm rounded-2xl border border-cyan-500/30 bg-slate-950/95 p-5 shadow-[0_0_40px_rgba(34,211,238,0.15)]"
            initial={{ y: 40, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
          >
            <div className="flex items-start gap-3">
              <div className="shrink-0 rounded-full bg-cyan-500/10 p-2">
                <Icon className="h-5 w-5 text-cyan-300" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-mono uppercase tracking-widest text-cyan-400/70">ATLAS needs you</p>
                <h2 id="atlas-attention-title" className="mt-1 text-base font-semibold text-slate-100">{current.title}</h2>
                {current.body && <p className="mt-2 text-sm leading-relaxed text-slate-300 whitespace-pre-line">{current.body}</p>}
              </div>
              <button onClick={() => close('dismissed')} className="shrink-0 p-1 text-slate-500 hover:text-slate-300" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-2">
              {(current.actions.length ? current.actions : [{ label: 'OK', value: 'ok', primary: true }]).map((a, i) => (
                <button
                  key={i}
                  onClick={() => press(a)}
                  className={a.primary
                    ? 'flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400'
                    : 'rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:border-slate-500'}
                >
                  {a.label}
                  {a.href && <ExternalLink className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
            {queue.length > 1 && <p className="mt-3 text-center text-[11px] text-slate-500">{queue.length - 1} more waiting</p>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

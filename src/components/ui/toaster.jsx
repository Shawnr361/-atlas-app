import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

// Small notices at the top of the screen. Each one has a one-tap X, can be swiped away
// sideways, and goes away by itself after a few seconds. The strip is narrow and only the
// notices themselves catch taps, so nothing behind them is blocked.
const AUTO_HIDE_MS = 5000;

function Notice({ t, onDismiss }) {
  const [dx, setDx] = useState(0);
  const start = useRef(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (t.open === false) return;
    const timer = setTimeout(() => dismissRef.current(), t.duration || AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [t.open, t.duration]);

  if (t.open === false) return null;

  const onPointerDown = (e) => { start.current = e.clientX; };
  const onPointerMove = (e) => { if (start.current != null) setDx(e.clientX - start.current); };
  const onPointerUp = () => {
    if (Math.abs(dx) > 70) onDismiss();
    else setDx(0);
    start.current = null;
  };

  return (
    <div
      role="status"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ transform: `translateX(${dx}px)`, opacity: 1 - Math.min(Math.abs(dx) / 200, 0.7), touchAction: "pan-y" }}
      className={`pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2 shadow-lg backdrop-blur-md transition-[opacity] ${
        t.variant === "destructive" ? "border-rose-500/40 bg-rose-950/80 text-rose-100" : "border-cyan-500/25 bg-slate-900/85 text-slate-100"
      }`}
    >
      <div className="min-w-0 flex-1 text-[12px] leading-snug">
        {t.title && <p className="font-semibold">{t.title}</p>}
        {t.description && <p className="opacity-80">{t.description}</p>}
      </div>
      {t.action}
      <button
        onClick={onDismiss}
        onPointerDown={(e) => e.stopPropagation()}
        aria-label="Dismiss"
        className="-mr-1 -mt-0.5 shrink-0 rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-2 z-[100] mx-auto flex w-[min(92vw,360px)] flex-col gap-2">
      {toasts.map((t) => (
        <Notice key={t.id} t={t} onDismiss={() => dismiss(t.id)} />
      ))}
    </div>
  );
}

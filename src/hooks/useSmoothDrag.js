import { useRef, useCallback, useEffect, useState } from 'react';

/**
 * Smooth, low-latency drag hook optimized for touch and mouse.
 *
 * Uses pointer events + translate3d (GPU-accelerated) for buttery
 * 60fps dragging with zero momentum lag. Replaces Framer Motion's
 * built-in drag which feels sluggish on touch devices.
 *
 * @param {object} opts - { initialX, initialY }
 * @returns {{ pos, dragHandlers, dragRef, isDragging }}
 */
export function useSmoothDrag(opts = {}) {
  const { initialX = 0, initialY = 0, storageKey } = opts;

  // Keep at least part of the panel (its top bar) on screen, so it can always be dragged back.
  const clamp = (p) => {
    if (typeof window === 'undefined') return p;
    const W = window.innerWidth, H = window.innerHeight;
    return { x: Math.min(Math.max(p.x, -(W - 80)), W - 80), y: Math.min(Math.max(p.y, 0), H - 60) };
  };
  const start = (() => {
    try {
      const saved = storageKey && JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return clamp(saved);
    } catch {}
    return clamp({ x: initialX, y: initialY });
  })();

  const [pos, setPos] = useState(start);
  const posRef = useRef(start);
  const draggingRef = useRef(false);
  const startPointerRef = useRef(null);
  const startPosRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  // Keep posRef in sync
  posRef.current = pos;

  const onPointerDown = useCallback((e) => {
    // Only start drag on primary button or touch
    if (e.button !== undefined && e.button !== 0) return;

    draggingRef.current = true;
    setIsDragging(true);
    startPointerRef.current = { x: e.clientX, y: e.clientY };
    startPosRef.current = { ...posRef.current };

    // Capture pointer on the element where the handler is attached —
    // using currentTarget instead of target avoids capturing on a child
    // SVG/icon which can swallow subsequent pointer events.
    if (e.currentTarget.setPointerCapture && e.pointerId !== undefined) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    }

    e.stopPropagation();
    // Don't preventDefault — let scroll still work on inner content
  }, []);

  useEffect(() => {
    const handleMove = (e) => {
      if (!draggingRef.current || !startPointerRef.current) return;
      const dx = e.clientX - startPointerRef.current.x;
      const dy = e.clientY - startPointerRef.current.y;
      const next = clamp({ x: startPosRef.current.x + dx, y: startPosRef.current.y + dy });
      posRef.current = next;
      setPos(next);
      if (e.cancelable) e.preventDefault();
    };
    const handleUp = (e) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setIsDragging(false);
      if (storageKey) { try { localStorage.setItem(storageKey, JSON.stringify(posRef.current)); } catch {} }
      if (e?.target?.releasePointerCapture && e.pointerId !== undefined) {
        try { e.target.releasePointerCapture(e.pointerId); } catch {}
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, []);

  const dragHandlers = {
    onPointerDown,
  };

  return { pos, dragHandlers, isDragging };
}
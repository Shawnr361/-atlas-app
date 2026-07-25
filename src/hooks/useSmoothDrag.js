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
  const { initialX = 0, initialY = 0 } = opts;

  const [pos, setPos] = useState({ x: initialX, y: initialY });
  const posRef = useRef({ x: initialX, y: initialY });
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
      const newX = startPosRef.current.x + dx;
      const newY = startPosRef.current.y + dy;
      posRef.current = { x: newX, y: newY };
      setPos({ x: newX, y: newY });
    };
    const handleUp = (e) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setIsDragging(false);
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
import { useState, useRef, useCallback, useEffect } from 'react';
import { usePinchResize } from '@/hooks/usePinchResize';

/**
 * Reusable resizable panel hook with localStorage persistence.
 *
 * Provides size state, mouse/touch drag-resize via corner/edge handles,
 * pinch-to-resize, and automatic persistence across page resets and relogins.
 *
 * @param {string} storageKey - localStorage key for persisting size
 * @param {{ w: number, h: number }} defaultSize - fallback size
 * @param {object} opts - { minW, minH }
 * @returns {{ size, setSize, startResize, pinchHandlers }}
 */
export function useResizablePanel(storageKey, defaultSize, opts = {}) {
  const { minW = 260, minH = 200 } = opts;
  // Never wider or taller than the screen it opens on.
  const fit = (s) => (typeof window === 'undefined' ? s : {
    w: Math.min(s.w, Math.max(minW, window.innerWidth - 16)),
    h: Math.min(s.h, Math.max(minH, window.innerHeight - 96)),
  });

  const [size, setSize] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        return fit({
          w: Math.max(minW, parsed.w || defaultSize.w),
          h: Math.max(minH, parsed.h || defaultSize.h),
        });
      }
    } catch {}
    return fit(defaultSize);
  });

  // Persist to localStorage on every size change
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ w: size.w, h: size.h }));
    } catch {}
  }, [size, storageKey]);

  // === Programmatic resize — lets a voice/text command ("expand this",
  // "make it bigger", "shrink it") actually resize the open panel. The panel
  // listens for a global 'atlas-panel-resize' event; a matching (or keyless)
  // event grows, shrinks, maximises or restores it. This is what makes
  // "expand the pop-up" work instead of doing nothing.
  useEffect(() => {
    const onCmd = (e) => {
      const d = e.detail || {};
      if (d.key && d.key !== storageKey) return;
      setSize((prev) => {
        if (d.mode === 'max') return fit({ w: window.innerWidth - 16, h: window.innerHeight - 96 });
        if (d.mode === 'min') return fit({ w: defaultSize.w, h: defaultSize.h });
        const factor = d.factor || 1.3;
        return fit({ w: prev.w * factor, h: prev.h * factor });
      });
    };
    window.addEventListener('atlas-panel-resize', onCmd);
    return () => window.removeEventListener('atlas-panel-resize', onCmd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // === Drag-resize via edge/corner handles ===
  const resizingRef = useRef(null);
  const startPosRef = useRef(null);
  const startSizeRef = useRef(null);

  const startResize = useCallback((e, dir) => {
    e.stopPropagation();
    e.preventDefault();
    const p = e.touches?.[0] || e.changedTouches?.[0] || e;
    resizingRef.current = dir;
    startPosRef.current = { x: p.clientX, y: p.clientY };
    startSizeRef.current = { ...size };
    document.body.style.userSelect = 'none';
  }, [size]);

  useEffect(() => {
    const handleMove = (e) => {
      const dir = resizingRef.current;
      if (!dir) return;
      const p = e.touches?.[0] || e.changedTouches?.[0] || e;
      const dx = p.clientX - startPosRef.current.x;
      const dy = p.clientY - startPosRef.current.y;
      let w = startSizeRef.current.w;
      let h = startSizeRef.current.h;
      if (dir.includes('e')) w = Math.max(minW, Math.min(window.innerWidth - 24, w + dx));
      if (dir.includes('s')) h = Math.max(minH, Math.min(window.innerHeight - 80, h + dy));
      setSize({ w, h });
    };
    const handleUp = () => {
      resizingRef.current = null;
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [minW, minH]);

  const pinchHandlers = usePinchResize(
    () => ({ w: size.w, h: size.h }),
    ({ w, h }) => setSize({ w, h }),
    { minW, minH }
  );

  return { size, setSize, startResize, pinchHandlers };
}
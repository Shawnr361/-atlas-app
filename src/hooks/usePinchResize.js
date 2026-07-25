import { useRef, useCallback, useEffect } from 'react';

/**
 * Reusable pinch-to-resize hook for any resizable floating panel.
 *
 * Returns touch handlers to spread onto the panel's root element.
 * Two-finger pinch scales both width and height proportionally.
 *
 * @param {function} getSize - () => ({ w, h }) current size
 * @param {function} setSize - ({ w, h }) => void setter
 * @param {object} opts - { minW, minH, maxW, maxH }
 */
export function usePinchResize(getSize, setSize, opts = {}) {
  const { minW = 260, minH = 200, maxW, maxH } = opts;
  const pinchRef = useRef(null);
  const getSizeRef = useRef(getSize);
  getSizeRef.current = getSize;

  const onTouchStart = useCallback((e) => {
    if (e.touches.length !== 2) return;
    // Don't intercept pinch if the user is interacting with a button/link/input
    const tag = e.target.tagName;
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'A' || tag === 'TEXTAREA') return;
    e.preventDefault();
    e.stopPropagation();
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchRef.current = {
      dist: Math.sqrt(dx * dx + dy * dy),
      size: { ...getSizeRef.current() },
    };
  }, []);

  const onTouchMove = useCallback((e) => {
    if (!pinchRef.current || e.touches.length !== 2) return;
    e.preventDefault();
    e.stopPropagation();
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const scale = dist / pinchRef.current.dist;
    const mw = maxW || window.innerWidth - 24;
    const mh = maxH || window.innerHeight - 80;
    const w = Math.max(minW, Math.min(mw, pinchRef.current.size.w * scale));
    const h = Math.max(minH, Math.min(mh, pinchRef.current.size.h * scale));
    setSize({ w, h });
  }, [minW, minH, maxW, maxH, setSize]);

  const onTouchEnd = useCallback((e) => {
    if (e.touches.length < 2) pinchRef.current = null;
  }, []);

  return { onTouchStart, onTouchMove, onTouchEnd };
}
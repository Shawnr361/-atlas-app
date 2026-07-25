import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

/**
 * ImageZoom — reusable image viewer with zoom in/out, pan, and reset.
 * Supports mouse wheel zoom, drag-to-pan when zoomed in, and pinch-to-zoom.
 */
export default function ImageZoom({ src, alt, className, imgClassName }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const containerRef = useRef(null);
  const pinchRef = useRef({ active: false, initialDist: 0, initialZoom: 1 });
  const zoomRef = useRef(1);
  zoomRef.current = zoom;

  const handleZoomIn = useCallback(() => {
    setZoom(z => Math.min(z + 0.25, 5));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(z => {
      const next = Math.max(z - 0.25, 1);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.15 : 0.15;
    setZoom(z => {
      const next = Math.max(1, Math.min(z + delta, 5));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleMouseDown = useCallback((e) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  }, [zoom, pan]);

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // === Pinch-to-zoom for touch devices ===
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const getDist = (touches) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    };

    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        pinchRef.current = {
          active: true,
          initialDist: getDist(e.touches),
          initialZoom: zoomRef.current,
        };
        e.preventDefault();
      }
    };

    const onTouchMove = (e) => {
      if (e.touches.length === 2 && pinchRef.current.active) {
        e.preventDefault();
        const dist = getDist(e.touches);
        if (pinchRef.current.initialDist > 0) {
          const ratio = dist / pinchRef.current.initialDist;
          const newZoom = Math.max(1, Math.min(pinchRef.current.initialZoom * ratio, 5));
          setZoom(newZoom);
          if (newZoom === 1) setPan({ x: 0, y: 0 });
        }
      }
    };

    const onTouchEnd = (e) => {
      if (e.touches.length < 2) {
        pinchRef.current.active = false;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  return (
    <div className={`relative overflow-hidden group ${className || ''}`}>
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`w-full h-full ${zoom > 1 ? 'cursor-grab' : ''} ${isDragging ? 'cursor-grabbing' : ''}`}
        style={{ overflow: 'hidden', touchAction: 'none' }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className={imgClassName || ''}
          style={{
            transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
            transformOrigin: 'center',
            transition: isDragging ? 'none' : 'transform 0.15s ease-out',
            willChange: 'transform',
          }}
        />
      </div>

      {/* Zoom controls — always visible, intensify on hover */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-full bg-slate-950/80 backdrop-blur-sm border border-cyan-500/20 px-1 py-0.5 opacity-70 group-hover:opacity-100 transition-opacity pointer-events-auto">
        <button
          onClick={handleZoomOut}
          disabled={zoom <= 1}
          className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 disabled:opacity-30 transition-colors"
          aria-label="Zoom out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[9px] font-mono text-cyan-400/50 tabular-nums min-w-[32px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={handleZoomIn}
          disabled={zoom >= 5}
          className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 disabled:opacity-30 transition-colors"
          aria-label="Zoom in"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleReset}
          disabled={zoom === 1}
          className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 disabled:opacity-30 transition-colors"
          aria-label="Reset zoom"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
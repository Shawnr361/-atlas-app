import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2, Download, X, ImageOff } from 'lucide-react';

/**
 * DraggableImageCard — a single image in the multi-image gallery.
 * - Independently draggable to any position on screen
 * - Independent zoom (buttons + mouse wheel + pinch-to-zoom)
 * - Labeled "Image N"
 * - Per-image exit button
 * - Expand to full-screen modal
 */
export default function DraggableImageCard({ image, index, position, onExpand, onClose }) {
  const [zoom, setZoom] = useState(1);
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const imageContainerRef = useRef(null);
  const pinchRef = useRef({ active: false, initialDist: 0, initialZoom: 1 });
  const zoomRef = useRef(1);
  zoomRef.current = zoom;

  const handleZoomIn = useCallback(() => {
    setZoom(z => Math.min(z + 0.25, 5));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(z => Math.max(z - 0.25, 1));
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
  }, []);

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = e.deltaY > 0 ? -0.2 : 0.2;
    setZoom(z => Math.max(1, Math.min(z + delta, 5)));
  }, []);

  // === Pinch-to-zoom via manual touch listeners (non-passive so we can
  // preventDefault to stop framer-motion drag during pinch) ===
  useEffect(() => {
    const el = imageContainerRef.current;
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
        e.stopPropagation();
      }
    };

    const onTouchMove = (e) => {
      if (e.touches.length === 2 && pinchRef.current.active) {
        e.preventDefault();
        e.stopPropagation();
        const dist = getDist(e.touches);
        if (pinchRef.current.initialDist > 0) {
          const ratio = dist / pinchRef.current.initialDist;
          const newZoom = Math.max(1, Math.min(pinchRef.current.initialZoom * ratio, 5));
          setZoom(newZoom);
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

  const handleDownload = (e) => {
    e.stopPropagation();
    const a = document.createElement('a');
    a.href = image.url;
    a.target = '_blank';
    a.download = (image.caption || `atlas-image-${index + 1}`).replace(/\s+/g, '-').toLowerCase();
    a.click();
  };

  const handleClose = (e) => {
    e.stopPropagation();
    if (onClose) onClose(index);
  };

  return (
    <motion.div
      drag
      dragMomentum={false}
      dragElastic={0}
      initial={{ opacity: 0, scale: 0.3, y: 60 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.3, y: 60 }}
      transition={{ duration: 0.5, delay: position.delay || 0, ease: 'easeOut' }}
      className="absolute pointer-events-auto cursor-grab active:cursor-grabbing"
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        touchAction: 'none',
        zIndex: 10,
      }}
    >
      <div className="relative group" style={{ touchAction: 'none' }}>
        {/* Image container — resizes with zoom so the full image stays visible */}
        <div
          ref={imageContainerRef}
          onWheel={handleWheel}
          className="relative overflow-hidden rounded-xl border-2 border-cyan-500/30 shadow-[0_8px_32px_rgba(6,182,212,0.15)] bg-slate-950/60"
          style={{
            width: `${192 * zoom}px`,
            height: `${192 * zoom}px`,
            maxWidth: '90vw',
            maxHeight: '80vh',
            touchAction: 'none',
            transition: 'width 0.2s ease-out, height 0.2s ease-out',
          }}
        >
          {/* Loading spinner */}
          {!imgLoaded && !imgError && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
            </div>
          )}

          {/* Error placeholder — shown when the image URL fails to load */}
          {imgError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4">
              <ImageOff className="w-8 h-8 text-cyan-400/30" />
              <span className="text-[9px] font-mono text-slate-500 text-center leading-relaxed">
                Image failed to load
              </span>
              <span className="text-[8px] font-mono text-slate-600 text-center truncate max-w-full">
                {image.caption || `Image ${index + 1}`}
              </span>
            </div>
          ) : (
            <img
              src={image.url}
              alt={image.caption || `Image ${index + 1}`}
              draggable={false}
              onLoad={() => setImgLoaded(true)}
              onError={() => { setImgError(true); setImgLoaded(true); }}
              className="w-full h-full object-contain select-none pointer-events-none"
              style={{ opacity: imgLoaded ? 1 : 0, transition: 'opacity 0.3s' }}
            />
          )}

          {/* Image number label */}
          <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-slate-950/80 border border-cyan-500/20 pointer-events-none">
            <span className="text-[9px] font-mono text-cyan-400 tracking-wider">IMAGE {index + 1}</span>
          </div>
        </div>

        {/* Zoom level indicator */}
        {zoom > 1 && (
          <div className="absolute top-1 right-10 px-1.5 py-0.5 rounded-md bg-slate-950/80 border border-cyan-500/20 pointer-events-none">
            <span className="text-[9px] font-mono text-cyan-400/80 tabular-nums">{Math.round(zoom * 100)}%</span>
          </div>
        )}

        {/* Per-image exit button — always visible */}
        <button
          onClick={handleClose}
          className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/80 border border-cyan-500/20 text-slate-400 hover:text-red-400 transition-colors"
          aria-label="Close this image"
        >
          <X className="w-3 h-3" />
        </button>

        {/* Control bar — zoom in/out/reset + expand + download */}
        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-full bg-slate-950/80 backdrop-blur-sm border border-cyan-500/20 px-1 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => { e.stopPropagation(); handleZoomOut(); }}
            disabled={zoom <= 1}
            className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 disabled:opacity-30 transition-colors"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleZoomIn(); }}
            disabled={zoom >= 5}
            className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 disabled:opacity-30 transition-colors"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleReset(); }}
            disabled={zoom === 1}
            className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 disabled:opacity-30 transition-colors"
            aria-label="Reset zoom"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
          <div className="w-px h-3 bg-cyan-500/20 mx-0.5" />
          <button
            onClick={(e) => { e.stopPropagation(); onExpand(index); }}
            className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 transition-colors"
            aria-label="Expand full screen"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
          <button
            onClick={handleDownload}
            className="p-1 rounded-full text-cyan-400/70 hover:text-cyan-400 transition-colors"
            aria-label="Download image"
          >
            <Download className="w-3 h-3" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import ImageZoom from '@/components/atlas/ImageZoom';
import DraggableImageCard from '@/components/atlas/DraggableImageCard';

/**
 * ImageGallery — multi-image display with independent drag + zoom per image.
 *
 * Props:
 *  - images: [{ url, caption }]
 *  - onClose: () => void
 *  - command: { targetIndex, action, value } | null — voice/text command
 *    action: 'zoom_in' | 'zoom_out' | 'reset' | 'expand' | 'close'
 *    targetIndex: 1-based image number from voice command
 */
export default function ImageGallery({ images, onClose, command, onCloseImage }) {
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [closedIndices, setClosedIndices] = useState(new Set());
  const commandNonceRef = useRef(0);

  const visibleImages = (images || []).filter((_, i) => !closedIndices.has(i));

  const handleCloseImage = useCallback((originalIndex) => {
    setClosedIndices(prev => {
      const next = new Set(prev);
      next.add(originalIndex);
      return next;
    });
    // If all images are closed, call onClose to clear the gallery
    if (visibleImages.length <= 1) {
      onClose();
    }
  }, [visibleImages.length, onClose]);

  const positions = useMemo(
    () =>
      (images || []).map((_, i) => {
        const cols = Math.min(images?.length || 1, 3);
        const rows = Math.ceil((images?.length || 1) / cols);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cellW = 75 / cols;
        const cellH = 65 / rows;
        return {
          x: 3 + col * cellW + Math.random() * 3,
          y: 8 + row * cellH + Math.random() * 5,
          delay: i * 0.1,
        };
      }),
    [images]
  );

  // Handle voice/text commands targeting specific images
  useEffect(() => {
    if (!command || !images?.length) return;
    const nonce = ++commandNonceRef.current;
    // Small delay so the effect runs after render
    const timer = setTimeout(() => {
      if (nonce !== commandNonceRef.current) return;
      const idx = command.targetIndex - 1; // convert 1-based to 0-based
      if (idx < 0 || idx >= images.length) return;

      switch (command.action) {
        case 'expand':
          setExpandedIndex(idx);
          break;
        case 'close':
          onClose();
          break;
        // zoom actions are handled by dispatching a custom event
        // that DraggableImageCard listens for — but since each card
        // manages its own zoom state, we use a simpler approach:
        // expand the image and let the modal ImageZoom handle it
        case 'zoom_in':
        case 'zoom_out':
        case 'reset':
          setExpandedIndex(idx);
          break;
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [command, images, onClose]);

  return (
    <AnimatePresence>
      {images && images.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[45] pointer-events-none"
        >
          {images.map((img, i) => (
            closedIndices.has(i) ? null : (
              <DraggableImageCard
                key={i}
                image={img}
                index={i}
                position={positions[i] || { x: 10, y: 10, delay: 0 }}
                onExpand={(idx) => setExpandedIndex(idx)}
                onClose={handleCloseImage}
              />
            )
          ))}

          {/* Close all button — only show when more than 1 image visible */}
          {visibleImages.length > 1 && (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed top-4 right-4 z-50 pointer-events-auto p-2.5 rounded-full glass-card border border-cyan-500/30 text-cyan-400 hover:text-cyan-300 transition-colors"
              aria-label="Close gallery"
            >
              <X className="w-5 h-5" />
            </motion.button>
          )}

          {/* Hint */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
          >
            <p className="text-[9px] font-mono text-cyan-400/50 tracking-[0.2em] uppercase text-center">
              Drag to reposition · Hover to zoom · Voice: "zoom in on image 3"
            </p>
          </motion.div>
        </motion.div>
      )}

      {/* Full-screen zoom viewer — when an image is expanded */}
      <AnimatePresence>
        {expandedIndex !== null && images?.[expandedIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 pointer-events-auto"
            onClick={() => setExpandedIndex(null)}
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="relative max-w-5xl w-full max-h-[90vh] glass-card rounded-2xl border border-cyan-500/30 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-cyan-500/10">
                <span className="text-[10px] font-mono text-cyan-400/70 tracking-[0.25em] uppercase">
                  Image {expandedIndex + 1} of {images.length}
                  {images[expandedIndex].caption ? ` — ${images[expandedIndex].caption}` : ''}
                </span>
                <button
                  onClick={() => setExpandedIndex(null)}
                  className="text-slate-400 hover:text-cyan-400 transition-colors"
                  aria-label="Close zoom view"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-center bg-slate-950/50" style={{ minHeight: '400px', maxHeight: '80vh' }}>
                <ImageZoom
                  src={images[expandedIndex].url}
                  alt={images[expandedIndex].caption || `Image ${expandedIndex + 1}`}
                  className="w-full h-full"
                  imgClassName="max-w-full max-h-[80vh] object-contain"
                />
              </div>
              {/* Navigation arrows for multi-image galleries */}
              {images.length > 1 && (
                <div className="flex items-center justify-center gap-4 py-2 border-t border-cyan-500/10">
                  <button
                    onClick={() => setExpandedIndex(Math.max(0, expandedIndex - 1))}
                    disabled={expandedIndex === 0}
                    className="text-[10px] font-mono text-cyan-400/60 hover:text-cyan-400 disabled:opacity-30 tracking-wider uppercase transition-colors"
                  >
                    ← Prev
                  </button>
                  <span className="text-[10px] font-mono text-cyan-400/40">
                    {expandedIndex + 1} / {images.length}
                  </span>
                  <button
                    onClick={() => setExpandedIndex(Math.min(images.length - 1, expandedIndex + 1))}
                    disabled={expandedIndex === images.length - 1}
                    className="text-[10px] font-mono text-cyan-400/60 hover:text-cyan-400 disabled:opacity-30 tracking-wider uppercase transition-colors"
                  >
                    Next →
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AnimatePresence>
  );
}
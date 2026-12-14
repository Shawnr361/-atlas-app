import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Check, Loader2, GripVertical } from 'lucide-react';
import { useResizablePanel } from '@/hooks/useResizablePanel';
import { useSmoothDrag } from '@/hooks/useSmoothDrag';

export default function ThinkingScreen({ steps, active }) {
  const { size, startResize, pinchHandlers } = useResizablePanel(
    'atlas_panel_thinking',
    { w: 288, h: 320 },
    { minW: 240, minH: 200 }
  );

  const { pos, dragHandlers, isDragging } = useSmoothDrag({ storageKey: 'atlas_pos_thinking',  initialX: 16, initialY: 64 });

  return (
    <AnimatePresence>
      {active && steps.length > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed z-30 pointer-events-auto cursor-grab active:cursor-grabbing"
          style={{
            touchAction: 'none',
            width: size.w,
            maxHeight: size.h,
            left: 0, top: 0, x: pos.x, y: pos.y,
            zIndex: isDragging ? 60 : 30,
            willChange: 'transform',
          }}
          {...dragHandlers}
          {...pinchHandlers}
        >
          <div className="flex justify-center py-1">
            <GripVertical className="w-3.5 h-3.5 text-cyan-400/30" />
          </div>
          <div className="ghost-panel rounded-2xl p-4 border border-cyan-500/15 flex flex-col" style={{ height: size.h - 12 }}>
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-cyan-500/10 shrink-0">
              <Brain className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-[9px] font-mono text-cyan-400/70 tracking-[0.25em] uppercase">
                Cognitive Process
              </span>
            </div>
            <div className="space-y-2 overflow-y-auto scrollbar-thin flex-1">
              <AnimatePresence>
                {steps.map((step, i) => {
                  const isLast = i === steps.length - 1;
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-start gap-2"
                    >
                      {isLast ? (
                        <Loader2 className="w-3 h-3 text-cyan-400 animate-spin mt-0.5 shrink-0" />
                      ) : (
                        <Check className="w-3 h-3 text-cyan-400/50 mt-0.5 shrink-0" />
                      )}
                      <span
                        className={`text-[11px] leading-relaxed font-light ${
                          isLast ? 'text-cyan-100' : 'text-slate-400/50'
                        }`}
                      >
                        {step}
                      </span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>

          {/* Resize handle — bottom-right corner */}
          <div
            onMouseDown={(e) => startResize(e, 'se')}
            onTouchStart={(e) => startResize(e, 'se')}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-0 right-0 w-9 h-9 z-20 cursor-nwse-resize pointer-events-auto touch-none"
            style={{
              background: 'linear-gradient(135deg, transparent 50%, rgba(6,182,212,0.4) 50%)',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
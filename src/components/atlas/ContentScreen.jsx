import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Download, Image as ImageIcon, FileText, Code2, GripVertical, LayoutGrid, PlayCircle, FileDown, Atom } from 'lucide-react';
import ImageZoom from '@/components/atlas/ImageZoom';
import UpdateCards from '@/components/atlas/UpdateCards';
import QuantumResult from '@/components/atlas/QuantumResult';
import { useResizablePanel } from '@/hooks/useResizablePanel';
import { useSmoothDrag } from '@/hooks/useSmoothDrag';

export default function ContentScreen({ content, onClose }) {
  const [copied, setCopied] = useState(false);
  const { size, startResize, pinchHandlers } = useResizablePanel(
    'atlas_panel_content',
    { w: 384, h: 420 },
    { minW: 260, minH: 280 }
  );

  const { pos, dragHandlers, isDragging } = useSmoothDrag({ storageKey: 'atlas_pos_content',  initialX: window.innerWidth - 400, initialY: 64 });

  if (!content) return null;
  // Plain conversational/text answers belong in the reply box only — never in
  // a second "Text Output" panel that overlaps it. Code, images, galleries,
  // video and system cards still get their own panel.
  if (content.type === 'text') return null;

  const handleCopy = () => {
    if (content.type === 'cards') return;
    const text = content.type === 'code' ? content.code : content.content;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (content.type === 'image') {
      const a = document.createElement('a');
      a.href = content.url;
      a.download = (content.caption || 'atlas-image').replace(/\s+/g, '-').toLowerCase();
      a.target = '_blank';
      a.click();
    }
  };

  const handleDownloadFile = () => {
    const fileText = content.type === 'code' ? content.code : content.content;
    if (!fileText) return;
    const filename = (content.caption || 'atlas-file').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'atlas-file';
    const extMap = { javascript: 'js', python: 'py', typescript: 'ts', html: 'html', css: 'css', json: 'json', bash: 'sh', shell: 'sh', sql: 'sql' };
    const ext = content.type === 'code' ? (extMap[content.language?.toLowerCase()] || content.language || 'txt') : 'txt';
    const blob = new Blob([fileText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      {content && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed pointer-events-auto cursor-grab active:cursor-grabbing"
          style={{
            touchAction: 'none',
            width: `${size.w}px`,
            maxHeight: `${size.h}px`,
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
          <div className="ghost-panel rounded-2xl overflow-hidden border border-cyan-500/20 flex flex-col" style={{ height: `${size.h}px` }}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-cyan-500/10 shrink-0">
              <div className="flex items-center gap-2">
                {content.type === 'image' && <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />}
                {content.type === 'code' && <Code2 className="w-3.5 h-3.5 text-cyan-400" />}
                {content.type === 'text' && <FileText className="w-3.5 h-3.5 text-cyan-400" />}
                {content.type === 'cards' && <LayoutGrid className="w-3.5 h-3.5 text-cyan-400" />}
                {content.type === 'quantum' && <Atom className="w-3.5 h-3.5 text-violet-300" />}
                {content.type === 'video' && <PlayCircle className="w-3.5 h-3.5 text-cyan-400" />}
                <span className="text-[9px] font-mono text-cyan-400/70 tracking-[0.25em] uppercase">
                  {content.type === 'image' ? 'Image Output' : content.type === 'code' ? 'Code Output' : content.type === 'cards' ? 'System Updates' : content.type === 'video' ? 'Video Player' : content.type === 'quantum' ? 'Quantum Simulator' : 'Text Output'}
                </span>
              </div>
              <button
                onClick={onClose}
                className="text-slate-500 hover:text-slate-300 transition-colors"
                aria-label="Close content screen"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Content body */}
            <div className="overflow-y-auto scrollbar-thin flex-1 p-3">
              {content.type === 'image' && (
                <div>
                  <ImageZoom
                    src={content.url}
                    alt={content.caption || 'ATLAS image'}
                    className="rounded-lg border border-cyan-500/10 min-h-[200px] sm:min-h-[300px]"
                    imgClassName="w-full h-auto max-w-full object-contain rounded-lg"
                  />
                  {content.caption && (
                    <p className="text-xs text-slate-400 text-center mt-2 font-light">
                      {content.caption}
                    </p>
                  )}
                </div>
              )}

              {content.type === 'code' && (
                <div>
                  {content.caption && (
                    <p className="text-[9px] font-mono text-cyan-400/50 mb-2 tracking-wider uppercase">
                      {content.caption}
                    </p>
                  )}
                  {content.language && content.language !== 'text' && (
                    <p className="text-[9px] font-mono text-purple-400/50 mb-1.5 tracking-wider">
                      {content.language}
                    </p>
                  )}
                  <pre className="text-[11px] text-slate-300 font-mono bg-slate-950/50 rounded-lg p-3 overflow-x-auto scrollbar-thin leading-relaxed border border-cyan-500/5">
                    <code>{content.code}</code>
                  </pre>
                </div>
              )}

              {content.type === 'text' && (
                <div>
                  {content.caption && (
                    <p className="text-[9px] font-mono text-cyan-400/50 mb-2 tracking-wider uppercase">
                      {content.caption}
                    </p>
                  )}
                  <pre className="text-[11px] text-slate-300 font-light whitespace-pre-wrap break-words leading-relaxed">
                    {content.content}
                  </pre>
                </div>
              )}

              {content.type === 'video' && (
                <div>
                  {content.caption && (
                    <p className="text-[9px] font-mono text-cyan-400/50 mb-2 tracking-wider uppercase">
                      {content.caption}
                    </p>
                  )}
                  <div className="relative w-full overflow-hidden rounded-lg border border-cyan-500/10" style={{ paddingBottom: '56.25%' }}>
                    <iframe
                      src={content.url}
                      className="absolute inset-0 w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title="ATLAS video player"
                    />
                  </div>
                </div>
              )}

              {content.type === 'cards' && (
                <UpdateCards cards={content.cards} />
              )}

              {content.type === 'quantum' && (
                <QuantumResult circuit={content.circuit} result={content.result} drawing={content.drawing} about={content.about} />
              )}
            </div>

            {/* Footer — action buttons */}
            {content.type !== 'cards' && content.type !== 'video' && (
              <div className="flex items-center gap-3 px-4 py-2.5 border-t border-cyan-500/10 shrink-0">
                {content.type === 'image' ? (
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-1.5 text-[9px] font-mono text-cyan-400/70 hover:text-cyan-400 tracking-wider uppercase transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    Open
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1.5 text-[9px] font-mono text-cyan-400/70 hover:text-cyan-400 tracking-wider uppercase transition-colors"
                    >
                      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    {(content.type === 'code' || content.type === 'text') && (
                      <button
                        onClick={handleDownloadFile}
                        className="flex items-center gap-1.5 text-[9px] font-mono text-cyan-400/70 hover:text-cyan-400 tracking-wider uppercase transition-colors"
                      >
                        <FileDown className="w-3 h-3" />
                        Save
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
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
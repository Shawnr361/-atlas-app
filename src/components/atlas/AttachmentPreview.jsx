import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, Image as ImageIcon, FileCode, FileSpreadsheet, Music, File, Play, Eye, ArrowLeft } from 'lucide-react';

function getFileCategory(file) {
  const type = file.type || '';
  const name = (file.name || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('audio/')) return 'audio';
  if (type.startsWith('video/')) return 'video';
  if (/\.(csv|xlsx?|ods)$/.test(name) || type.includes('spreadsheet') || type.includes('csv')) return 'spreadsheet';
  if (/\.(json|xml|yaml|yml|html|css|js|ts|jsx|tsx|py|java|c|cpp|go|rs|rb|php|sh|sql)$/.test(name) || type.includes('code') || type.includes('json') || type.includes('xml')) return 'code';
  if (/\.(txt|md|rtf|log|pdf|docx?|odt|pages)$/.test(name) || type.includes('text') || type.includes('pdf') || type.includes('document') || type.includes('msword')) return 'document';
  return 'file';
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const CATEGORY_CONFIG = {
  image: { icon: ImageIcon, color: 'text-cyan-400', label: 'Image' },
  audio: { icon: Music, color: 'text-purple-400', label: 'Audio' },
  video: { icon: Play, color: 'text-pink-400', label: 'Video' },
  spreadsheet: { icon: FileSpreadsheet, color: 'text-emerald-400', label: 'Spreadsheet' },
  code: { icon: FileCode, color: 'text-amber-400', label: 'Code' },
  document: { icon: FileText, color: 'text-blue-400', label: 'Document' },
  file: { icon: File, color: 'text-slate-400', label: 'File' },
};

/**
 * AttachmentPreview — sits above the input bar. Shows a thumbnail for
 * images/videos, or an icon for other files. Tapping an image or video
 * opens a full-screen viewer. Remove button to detach before sending.
 */
export default function AttachmentPreview({ file, onRemove }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [showViewer, setShowViewer] = useState(false);
  const category = getFileCategory(file);
  const config = CATEGORY_CONFIG[category];
  const Icon = config.icon;
  const canPreview = category === 'image' || category === 'video';

  useEffect(() => {
    if (canPreview && file && typeof file === 'object' && typeof file.name === 'string') {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [file, canPreview]);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2 }}
        className="flex items-center gap-2 px-2 py-1.5 mb-1 rounded-xl border border-cyan-500/15 bg-slate-950/50"
      >
        {/* Thumbnail / icon — tap to view if image/video */}
        <button
          onClick={() => canPreview && setShowViewer(true)}
          disabled={!canPreview}
          className="relative shrink-0 w-10 h-10 rounded-lg overflow-hidden border border-cyan-500/20 bg-slate-950/60 flex items-center justify-center group"
        >
          {previewUrl ? (
            <>
              {category === 'video' ? (
                <video src={previewUrl} className="w-full h-full object-cover" muted />
              ) : (
                <img src={previewUrl} alt={file.name} className="w-full h-full object-cover" />
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                <Eye className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </>
          ) : (
            <Icon className={`w-4 h-4 ${config.color}`} />
          )}
        </button>

        {/* Name + meta */}
        <div className="flex-1 min-w-0">
          <p className="text-[10px] text-cyan-300 truncate font-mono leading-tight">{file.name}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[8px] font-mono text-slate-500 uppercase tracking-wider">{config.label}</span>
            <span className="text-[8px] text-slate-600">·</span>
            <span className="text-[8px] font-mono text-slate-500">{formatSize(file.size)}</span>
          </div>
        </div>

        {/* Remove */}
        <button
          onClick={onRemove}
          className="shrink-0 p-1 rounded-full text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
          aria-label="Remove attachment"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </motion.div>

      {/* Full-screen viewer */}
      <AnimatePresence>
        {showViewer && previewUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowViewer(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm"
          >
            <button
              onClick={() => setShowViewer(false)}
              className="absolute top-6 right-6 p-2.5 rounded-full glass-card text-slate-300 hover:text-white border border-slate-700/30 transition-colors z-10"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Prominent "Back to thumbnail" button at bottom */}
            <button
              onClick={() => setShowViewer(false)}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 px-5 py-2.5 rounded-full glass-card text-cyan-300 hover:text-cyan-100 border border-cyan-500/30 hover:border-cyan-500/50 transition-colors z-10 text-xs font-mono tracking-wider uppercase"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to thumbnail
            </button>
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-[90vw] max-h-[85vh]"
            >
              {category === 'video' ? (
                <video
                  src={previewUrl}
                  controls
                  autoPlay
                  className="max-w-[90vw] max-h-[85vh] rounded-lg"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt={file.name}
                  className="max-w-[90vw] max-h-[85vh] object-contain rounded-lg"
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, FileText, Image as ImageIcon, FileCode, FileSpreadsheet, Music, File } from 'lucide-react';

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
  video: { icon: File, color: 'text-pink-400', label: 'Video' },
  spreadsheet: { icon: FileSpreadsheet, color: 'text-emerald-400', label: 'Spreadsheet' },
  code: { icon: FileCode, color: 'text-amber-400', label: 'Code' },
  document: { icon: FileText, color: 'text-blue-400', label: 'Document' },
  file: { icon: File, color: 'text-slate-400', label: 'File' },
};

export default function FilePreview({ file, onRemove }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const category = getFileCategory(file);
  const config = CATEGORY_CONFIG[category];
  const Icon = config.icon;

  useEffect(() => {
    if (category === 'image' && file instanceof File) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [file, category]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.2 }}
      className="flex-1 flex items-center gap-2 px-1 min-w-0"
    >
      {/* Thumbnail / icon */}
      <div className="shrink-0 w-9 h-9 rounded-lg overflow-hidden border border-cyan-500/20 bg-slate-950/60 flex items-center justify-center">
        {previewUrl ? (
          <img src={previewUrl} alt={file.name} className="w-full h-full object-cover" />
        ) : (
          <Icon className={`w-4 h-4 ${config.color}`} />
        )}
      </div>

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
        className="shrink-0 text-slate-500 hover:text-red-400 transition-colors p-0.5"
        aria-label="Remove file"
      >
        <X className="w-3 h-3" />
      </button>
    </motion.div>
  );
}
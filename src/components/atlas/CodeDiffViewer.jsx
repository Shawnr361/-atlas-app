import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FileCode, ChevronDown, ChevronUp } from 'lucide-react';

export default function CodeDiffViewer({ existingCode, proposedCode, targetFile }) {
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState('diff'); // 'diff' | 'before' | 'after'

  if (!existingCode && !proposedCode) return null;

  const beforeLines = (existingCode || '').split('\n');
  const afterLines = (proposedCode || '').split('\n');

  const renderLine = (text, lineNum, type) => {
    const isAdded = type === 'added';
    const isRemoved = type === 'removed';
    return (
      <div
        key={lineNum}
        className={`flex items-start gap-3 px-3 py-0.5 font-mono text-[11px] leading-relaxed ${
          isAdded ? 'bg-green-500/10' : isRemoved ? 'bg-red-500/10' : ''
        }`}
      >
        <span className="text-slate-600 w-8 text-right shrink-0 select-none">{lineNum}</span>
        <span className={`shrink-0 w-3 select-none ${isAdded ? 'text-green-400' : isRemoved ? 'text-red-400' : 'text-slate-700'}`}>
          {isAdded ? '+' : isRemoved ? '-' : ' '}
        </span>
        <span className={`whitespace-pre-wrap break-all ${isAdded ? 'text-green-300' : isRemoved ? 'text-red-300' : 'text-slate-400'}`}>
          {text || ' '}
        </span>
      </div>
    );
  };

  const renderDiff = () => {
    const maxLines = Math.max(beforeLines.length, afterLines.length);
    const rows = [];
    let beforeIdx = 0;
    let afterIdx = 0;

    for (let i = 0; i < maxLines; i++) {
      const beforeLine = beforeIdx < beforeLines.length ? beforeLines[beforeIdx] : null;
      const afterLine = afterIdx < afterLines.length ? afterLines[afterIdx] : null;

      if (beforeLine === afterLine) {
        rows.push(renderLine(beforeLine || '', i + 1, 'same'));
        beforeIdx++;
        afterIdx++;
      } else {
        if (beforeLine !== null) {
          rows.push(renderLine(beforeLine, beforeIdx + 1, 'removed'));
          beforeIdx++;
        }
        if (afterLine !== null) {
          rows.push(renderLine(afterLine, afterIdx + 1, 'added'));
          afterIdx++;
        }
      }
    }
    return rows;
  };

  return (
    <div className="mt-3 rounded-lg border border-slate-700/40 overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-slate-900/60 hover:bg-slate-900/80 transition-colors"
      >
        <FileCode className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
        <span className="text-[11px] font-mono text-cyan-300 truncate">{targetFile || 'unknown file'}</span>
        <span className="text-[9px] text-slate-500 ml-auto shrink-0">
          {beforeLines.length} → {afterLines.length} lines
        </span>
        {expanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
      </button>

      {expanded && (
        <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }}>
          {/* Tabs */}
          <div className="flex border-b border-slate-700/40 bg-slate-950/40">
            {['diff', 'before', 'after'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider transition-colors ${
                  activeTab === tab
                    ? 'text-cyan-400 border-b border-cyan-400 bg-cyan-500/5'
                    : 'text-slate-500 hover:text-slate-400'
                }`}
              >
                {tab === 'diff' ? 'Diff' : tab === 'before' ? 'Before' : 'After'}
              </button>
            ))}
          </div>

          {/* Code */}
          <div className="max-h-80 overflow-y-auto scrollbar-thin bg-slate-950/60">
            {activeTab === 'diff' && renderDiff()}
            {activeTab === 'before' &&
              beforeLines.map((line, i) => renderLine(line, i + 1, 'removed'))}
            {activeTab === 'after' &&
              afterLines.map((line, i) => renderLine(line, i + 1, 'added'))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
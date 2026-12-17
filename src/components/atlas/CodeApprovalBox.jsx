import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileCode, Check, X, Loader2, ChevronDown, ChevronUp, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function CodeApprovalBox({ proposal, onApprove, onDeny, applying }) {
  const [showDiff, setShowDiff] = useState(true);
  const [activeTab, setActiveTab] = useState('diff');

  if (!proposal) return null;
  console.log('CodeApprovalBox rendering proposal:', proposal);

  const beforeLines = (proposal.existing_code || '').split('\n');
  const afterLines = (proposal.proposed_code || '').split('\n');

  const renderLine = (text, lineNum, type) => {
    const isAdded = type === 'added';
    const isRemoved = type === 'removed';
    return (
      <div
        key={lineNum}
        className={`flex items-start gap-2 px-2 py-0.5 font-mono text-[10px] leading-relaxed ${
          isAdded ? 'bg-green-500/10' : isRemoved ? 'bg-red-500/10' : ''
        }`}
      >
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
    <AnimatePresence>
      {proposal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm px-3 py-4"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="glass-card rounded-2xl border border-cyan-500/30 max-w-lg w-full flex flex-col pointer-events-auto"
            style={{ maxHeight: '92vh' }}
          >
            {/* Header — fixed at top */}
            <div className="flex items-center gap-3 p-4 border-b border-cyan-500/15 shrink-0">
              <div className="w-9 h-9 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4.5 h-4.5 text-amber-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-mono text-amber-400 tracking-wide uppercase">
                  {proposal.source === 'code_edit' || proposal.source === 'pending_proposal' ? 'Code Change Proposal' : 'Self-Edit Request'}
                </p>
                <p className="text-[10px] text-slate-400">
                  {proposal.source === 'code_edit'
                    ? 'ATLAS analyzed the request and wants to modify her code'
                    : proposal.source === 'pending_proposal'
                    ? 'Pending action pulled up for your review'
                    : 'ATLAS hit a limitation and wants to fix her own code'}
                </p>
              </div>
              <button
                onClick={onDeny}
                disabled={applying}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800/50 transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body — scrollable middle section */}
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
              {/* Limitation */}
              <div>
                <p className="text-[9px] font-mono text-amber-400/60 tracking-wider uppercase mb-1.5">
                  {proposal.source === 'code_edit' || proposal.source === 'pending_proposal' ? 'The Request' : 'The Limitation'}
                </p>
                <p className="text-xs text-slate-300 font-light leading-relaxed bg-slate-950/40 rounded-lg p-3 border border-amber-500/10">
                  {proposal.limitation}
                </p>
              </div>

              {/* Proposed fix title */}
              <div>
                <p className="text-[9px] font-mono text-cyan-400/60 tracking-wider uppercase mb-1.5">Proposed Fix</p>
                <p className="text-sm text-cyan-200 font-medium">{proposal.title || proposal.description}</p>
                {proposal.description && proposal.description !== proposal.title && (
                  <p className="text-xs text-slate-400 mt-1 font-light leading-relaxed">{proposal.description}</p>
                )}
              </div>

              {/* Target file */}
              <div className="flex items-center gap-2 bg-slate-950/50 rounded-lg px-3 py-2 border border-cyan-500/10">
                <FileCode className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="text-[11px] font-mono text-cyan-300 truncate flex-1">{proposal.target_file}</span>
                {proposal.real_source && (
                  <span className="flex items-center gap-1 text-[8px] font-mono text-green-400 bg-green-500/10 px-1.5 py-0.5 rounded border border-green-500/20 shrink-0">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    REAL SOURCE
                  </span>
                )}
              </div>

              {/* Source file info */}
              {proposal.real_source && proposal.file_line_count && (
                <p className="text-[9px] font-mono text-green-400/50 tracking-wider">
                  ✓ Read {proposal.file_line_count} lines of actual source code
                </p>
              )}

              {/* Expected benefit */}
              {proposal.expected_benefit && (
                <div>
                  <p className="text-[9px] font-mono text-green-400/60 tracking-wider uppercase mb-1">After This Fix</p>
                  <p className="text-xs text-green-300/80 font-light leading-relaxed">{proposal.expected_benefit}</p>
                </div>
              )}

              {/* Risk */}
              {proposal.risk_assessment && (
                <div>
                  <p className="text-[9px] font-mono text-amber-400/60 tracking-wider uppercase mb-1">Risk</p>
                  <p className="text-xs text-amber-300/70 font-light">{proposal.risk_assessment}</p>
                </div>
              )}

              {/* Code diff or fallback info if no code provided */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <button
                    onClick={() => setShowDiff(!showDiff)}
                    className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-400/70 hover:text-cyan-400 tracking-wider uppercase transition-colors"
                  >
                    {showDiff ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {showDiff ? 'Hide' : 'Show'} Code Diff
                  </button>
                  {(!proposal.proposed_code || proposal.proposed_code.trim() === '') && (
                    <span className="text-[9px] font-mono text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      No code payload attached to this proposal
                    </span>
                  )}
                </div>

                {showDiff && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-lg border border-slate-700/30 overflow-hidden">
                      {(!proposal.proposed_code || proposal.proposed_code.trim() === '') ? (
                        <div className="p-6 text-center bg-slate-950/60">
                          <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto mb-2 opacity-80" />
                          <p className="text-xs font-mono text-slate-300 mb-1">No Code Changes Included</p>
                          <p className="text-[11px] text-slate-400 font-light max-w-sm mx-auto">
                            This action or proposal did not include any source code diff or modification payload. You can still approve or deny the action description above.
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Tabs */}
                          <div className="flex border-b border-slate-700/40 bg-slate-950/40 shrink-0">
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
                          {/* Code — internal scroll */}
                          <div className="max-h-[280px] overflow-y-auto scrollbar-thin bg-slate-950/60">
                            {activeTab === 'diff' && renderDiff()}
                            {activeTab === 'before' &&
                              beforeLines.map((line, i) => renderLine(line, i + 1, 'removed'))}
                            {activeTab === 'after' &&
                              afterLines.map((line, i) => renderLine(line, i + 1, 'added'))}
                          </div>
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>
            </div>

            {/* Actions — fixed at bottom, always visible */}
            <div className="flex gap-3 p-4 border-t border-cyan-500/15 shrink-0">
              <button
                onClick={onDeny}
                disabled={applying}
                className="flex-1 py-2.5 rounded-xl text-xs font-mono tracking-wider uppercase text-slate-400 border border-slate-600/40 hover:bg-slate-800/50 transition-colors disabled:opacity-50"
              >
                Deny
              </button>
              <button
                onClick={onApprove}
                disabled={applying}
                className="flex-1 py-2.5 rounded-xl text-xs font-mono tracking-wider uppercase text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-70"
              >
                {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                {applying ? 'Applying...' : 'Approve & Execute'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
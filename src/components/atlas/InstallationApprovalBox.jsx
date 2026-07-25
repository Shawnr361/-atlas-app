import React, { useState } from 'react';
import { motion, AnimatePresence, useDragControls } from 'framer-motion';
import { X, Package, Check, Loader2, AlertTriangle, GripVertical, Code2, Globe, Zap, FileCode } from 'lucide-react';

export default function InstallationApprovalBox({ proposal, onApprove, onDeny, installing }) {
  const dragControls = useDragControls();
  const [view, setView] = useState('code'); // 'code' | 'details' | 'sources'
  if (!proposal) return null;
  const mod = proposal.module || proposal;

  // Parse web sources
  let webSources = [];
  try { webSources = JSON.parse(mod.web_sources || '[]'); } catch {}

  return (
    <AnimatePresence>
      {proposal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[58] flex items-center justify-center pointer-events-auto"
          style={{ background: 'rgba(2, 6, 23, 0.88)', backdropFilter: 'blur(8px)' }}
        >
          <motion.div
            drag
            dragControls={dragControls}
            dragListener={false}
            dragMomentum={false}
            dragElastic={0}
            whileDrag={{ scale: 1.01, zIndex: 60 }}
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="glass-card rounded-2xl border border-amber-500/30 w-[92%] max-w-lg max-h-[82vh] flex flex-col"
            style={{ touchAction: 'none' }}
          >
            {/* Drag handle */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="flex justify-center py-1.5 cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripVertical className="w-3.5 h-3.5 text-amber-400/30" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-amber-500/15 shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-mono text-amber-400 tracking-[0.2em] uppercase">
                  Module Architect Proposal
                </span>
              </div>
              <button onClick={onDeny} className="text-slate-500 hover:text-slate-300 transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Module title */}
            <div className="flex items-center gap-2 px-4 py-2 border-b border-cyan-500/10 shrink-0">
              <Package className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="text-sm font-mono text-cyan-300 truncate flex-1">{mod.name}</h3>
              <span className="text-[8px] font-mono text-purple-400/60 px-1.5 py-0.5 bg-purple-500/10 rounded uppercase shrink-0">
                {mod.type || 'Module'}
              </span>
              {mod.target_file && (
                <span className="flex items-center gap-0.5 text-[7px] font-mono text-cyan-400/50 shrink-0">
                  <FileCode className="w-2.5 h-2.5" />
                  {mod.target_file.split('/').pop()}
                </span>
              )}
            </div>

            {/* Tab switcher */}
            <div className="flex items-center gap-0.5 px-3 py-1.5 border-b border-cyan-500/10 shrink-0">
              <TabButton active={view === 'code'} onClick={() => setView('code')} icon={Code2} label="Code" />
              <TabButton active={view === 'details'} onClick={() => setView('details')} icon={Package} label="Details" />
              {webSources.length > 0 && (
                <TabButton active={view === 'sources'} onClick={() => setView('sources')} icon={Globe} label={`Sources (${webSources.length})`} />
              )}
            </div>

            {/* Content — scrollable */}
            <div className="overflow-y-auto scrollbar-thin flex-1 px-4 py-3">
              {view === 'code' && mod.source_code ? (
                <div>
                  <p className="text-[9px] font-mono text-cyan-400/60 uppercase tracking-wider mb-1.5">
                    Source Code — {mod.source_code.split('\n').length} lines
                  </p>
                  <pre className="text-[10px] font-mono text-slate-300 bg-slate-950/60 rounded-lg p-3 overflow-x-auto border border-cyan-500/10 leading-relaxed">
                    <code>{mod.source_code}</code>
                  </pre>
                </div>
              ) : view === 'details' ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-[9px] font-mono text-cyan-400/60 uppercase tracking-wider mb-1">Description</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{mod.description}</p>
                  </div>
                  {mod.capability_gap && (
                    <div>
                      <p className="text-[9px] font-mono text-amber-400/60 uppercase tracking-wider mb-1">Capability Gap</p>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{mod.capability_gap}</p>
                    </div>
                  )}
                  {mod.integration_plan && (
                    <div>
                      <p className="text-[9px] font-mono text-emerald-400/60 uppercase tracking-wider mb-1">Integration Plan</p>
                      <p className="text-[11px] text-slate-500 leading-relaxed whitespace-pre-wrap">{mod.integration_plan}</p>
                    </div>
                  )}
                  {mod.required_resources && (
                    <div>
                      <p className="text-[9px] font-mono text-purple-400/60 uppercase tracking-wider mb-1">Resources Needed</p>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{mod.required_resources}</p>
                    </div>
                  )}
                  {mod.target_file && (
                    <div>
                      <p className="text-[9px] font-mono text-cyan-400/60 uppercase tracking-wider mb-1">Target File</p>
                      <p className="text-[11px] font-mono text-cyan-400/80">{mod.target_file}</p>
                    </div>
                  )}
                </div>
              ) : view === 'sources' ? (
                <div>
                  <p className="text-[9px] font-mono text-cyan-400/60 uppercase tracking-wider mb-1.5">Web Research Sources</p>
                  <div className="space-y-1.5">
                    {webSources.map((url, i) => (
                      <a
                        key={i}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-1.5 text-[10px] text-cyan-400/70 hover:text-cyan-300 transition-colors break-all"
                      >
                        <Globe className="w-2.5 h-2.5 mt-0.5 shrink-0" />
                        <span className="leading-relaxed">{url}</span>
                      </a>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8">
                  <Code2 className="w-6 h-6 text-slate-700 mb-2" />
                  <p className="text-[10px] font-mono text-slate-600">No source code generated</p>
                </div>
              )}
            </div>

            {/* Auto-proposed badge */}
            {mod.auto_proposed && (
              <div className="px-4 pb-1 shrink-0">
                <p className="text-[9px] font-mono text-amber-400/40 text-center">
                  ⟶ Researched & designed by ATLAS Module Architect
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 px-4 py-3 border-t border-cyan-500/10 shrink-0">
              <button
                onClick={onApprove}
                disabled={installing}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-all text-[10px] font-mono tracking-wider uppercase disabled:opacity-40"
              >
                {installing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                {installing ? 'Installing...' : 'Approve & Install'}
              </button>
              <button
                onClick={onDeny}
                disabled={installing}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800/50 text-slate-500 border border-slate-700/30 hover:bg-slate-800/80 transition-all text-[10px] font-mono tracking-wider uppercase disabled:opacity-40"
              >
                <X className="w-3 h-3" />
                Decline
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function TabButton({ active, onClick, icon: Icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-mono tracking-wider uppercase transition-all shrink-0 ${
        active
          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
          : 'text-slate-500 hover:text-slate-300 border border-transparent'
      }`}
    >
      <Icon className="w-2.5 h-2.5" />
      {label}
    </button>
  );
}
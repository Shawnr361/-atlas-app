import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Database, Brain, Clock, Network, FileText, HardDrive, FolderGit2, Layers, MessageSquare } from 'lucide-react';
import { MEMORY_SYSTEMS, getConversationHistory, getMemoryStats } from '@/lib/cognitive/memory';
import { getEngineStatus } from '@/lib/cognitive/engine';
import ExitButton from '@/components/atlas/ExitButton';

const SYSTEM_ICONS = {
  working: Brain, conversation: MessageSquare, longTerm: Database,
  semantic: Network, episodic: Clock, procedural: Layers,
  knowledge: Network, file: FileText, device: HardDrive, project: FolderGit2,
};

export default function MemoryExplorer() {
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({});
  const [engineStatus, setEngineStatus] = useState(null);

  useEffect(() => {
    setHistory(getConversationHistory());
    setStats(getMemoryStats());
    setEngineStatus(getEngineStatus());
  }, []);

  return (
    <div className="min-h-screen pt-8 pb-32 px-6 lg:pl-24">
      <ExitButton />
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="text-3xl font-bold text-cyan-300 glow-text mb-2">Memory Explorer</h1>
          <p className="text-sm text-slate-400">10 coexisting memory systems · unified knowledge representation</p>
        </motion.div>

        {/* Memory Stats */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          <div className="glass-card rounded-xl p-4">
            <Database className="w-4 h-4 text-cyan-400/60 mb-2" />
            <div className="text-xl font-bold text-cyan-300 font-mono">{stats.working || 0}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Working Items</div>
          </div>
          <div className="glass-card rounded-xl p-4">
            <MessageSquare className="w-4 h-4 text-cyan-400/60 mb-2" />
            <div className="text-xl font-bold text-cyan-300 font-mono">{stats.conversation || 0}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Conversation Items</div>
          </div>
          <div className="glass-card rounded-xl p-4">
            <Network className="w-4 h-4 text-cyan-400/60 mb-2" />
            <div className="text-xl font-bold text-cyan-300 font-mono">{engineStatus?.memoryRoutesUsed?.length || 0}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Routes Active</div>
          </div>
        </div>

        {/* Memory Systems Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {MEMORY_SYSTEMS.map((sys, i) => {
            const Icon = SYSTEM_ICONS[sys.id] || Database;
            const usage = engineStatus?.memoryUsage?.[sys.id] || 0;
            return (
              <motion.div
                key={sys.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i }}
                className="glass-card rounded-xl p-4"
              >
                <div className="flex items-start justify-between mb-2">
                  <Icon className={`w-5 h-5 ${sys.type === 'ephemeral' ? 'text-amber-400' : 'text-cyan-400'}`} />
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] px-2 py-0.5 rounded-full ${sys.type === 'ephemeral' ? 'bg-amber-500/10 text-amber-400' : 'bg-cyan-500/10 text-cyan-400'}`}>
                      {sys.type}
                    </span>
                    {usage > 0 && <span className="text-[9px] font-mono text-slate-500">{usage}x</span>}
                  </div>
                </div>
                <h3 className="text-sm font-bold text-slate-200 mb-1">{sys.name}</h3>
                <p className="text-[11px] text-slate-500">{sys.description}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Conversation History */}
        <div>
          <h2 className="text-lg font-bold text-cyan-300 mb-4 flex items-center gap-2">
            <MessageSquare className="w-5 h-5" /> Recent Conversation
          </h2>
          {history.length === 0 ? (
            <div className="glass-card rounded-xl p-8 text-center">
              <p className="text-sm text-slate-500">No conversation history yet. Start talking to ATLAS.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {history.map((item, i) => (
                <div key={i} className="glass-card rounded-lg p-3">
                  <div className="text-xs text-cyan-400 mb-1">User: <span className="text-slate-300">{item.input?.substring(0, 150)}</span></div>
                  <div className="text-xs text-purple-400">ATLAS: <span className="text-slate-400">{item.response?.substring(0, 150)}</span></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
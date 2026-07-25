import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Network, Plus, Loader2, CheckCircle, Share2 } from 'lucide-react';
import { getAllNodes, addConcept, connectConcepts, buildGraphData } from '@/lib/cognitive/knowledge';
import ExitButton from '@/components/atlas/ExitButton';

export default function KnowledgeGraph() {
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ concept: '', description: '', domain: '' });

  const load = () => {
    setLoading(true);
    getAllNodes().then(n => { setNodes(n); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!formData.concept.trim()) return;
    await addConcept(formData.concept, formData.description, formData.domain || 'General', []);
    setFormData({ concept: '', description: '', domain: '' });
    setShowForm(false);
    load();
  };

  const graph = buildGraphData(nodes);

  // Simple radial layout for visualization
  const positionedNodes = graph.nodes.map((n, i) => {
    const angle = (i / graph.nodes.length) * Math.PI * 2;
    const radius = 35;
    return { ...n, x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius };
  });

  const DOMAIN_COLORS = {
    Business: '#06b6d4', Research: '#8b5cf6', Operations: '#10b981',
    Test: '#f59e0b', General: '#64748b',
  };

  return (
    <div className="min-h-screen pt-8 pb-32 px-6 lg:pl-24">
      <ExitButton />
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-cyan-300 glow-text mb-2">Knowledge Graph</h1>
            <p className="text-sm text-slate-400">Connected concepts · better retrieval and reasoning across projects</p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-xs font-mono uppercase tracking-wider">Add</span>
          </button>
        </motion.div>

        {/* Add Form */}
        {showForm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="glass-card rounded-2xl p-5 mb-6 border border-cyan-500/20">
            <h3 className="text-sm font-bold text-cyan-300 mb-4">Add Concept</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input value={formData.concept} onChange={e => setFormData({ ...formData, concept: e.target.value })} placeholder="Concept" className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40" />
              <input value={formData.domain} onChange={e => setFormData({ ...formData, domain: e.target.value })} placeholder="Domain" className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40" />
              <input value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} placeholder="Description" className="bg-slate-950/60 border border-cyan-500/20 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500/40" />
            </div>
            <button onClick={handleAdd} className="mt-3 flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 transition-colors">
              <CheckCircle className="w-4 h-4" /><span className="text-xs">Add Concept</span>
            </button>
          </motion.div>
        )}

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
          </div>
        ) : nodes.length === 0 ? (
          <div className="glass-card rounded-xl p-8 text-center">
            <Network className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No knowledge nodes yet. Add concepts to build your knowledge graph.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Graph Visualization */}
            <div className="glass-card rounded-xl p-4">
              <h3 className="text-sm font-bold text-cyan-300 mb-3">Graph View</h3>
              <div className="relative aspect-square">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  {/* Edges */}
                  {graph.edges.map((e, i) => {
                    const source = positionedNodes.find(n => n.id === e.source);
                    const target = positionedNodes.find(n => n.id === e.target);
                    if (!source || !target) return null;
                    return (
                      <line key={i} x1={source.x} y1={source.y} x2={target.x} y2={target.y}
                        stroke="rgba(6,182,212,0.2)" strokeWidth="0.3" />
                    );
                  })}
                  {/* Nodes */}
                  {positionedNodes.map(n => (
                    <g key={n.id}>
                      <circle cx={n.x} cy={n.y} r="2.5" fill={DOMAIN_COLORS[n.domain] || '#64748b'} opacity="0.8" />
                      <text x={n.x} y={n.y - 4} fontSize="2" fill="rgba(203,213,225,0.6)" textAnchor="middle">
                        {n.label.substring(0, 12)}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>

            {/* Node List */}
            <div>
              <h3 className="text-sm font-bold text-cyan-300 mb-3 flex items-center gap-2">
                <Share2 className="w-4 h-4" /> Concepts ({nodes.length})
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto scrollbar-thin">
                {nodes.map((n, i) => (
                  <motion.div key={n.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }} className="glass-card rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-2 h-2 rounded-full" style={{ background: DOMAIN_COLORS[n.domain] || '#64748b' }} />
                      <span className="text-sm font-bold text-slate-200">{n.concept}</span>
                      {n.verified && <CheckCircle className="w-3 h-3 text-green-400" />}
                    </div>
                    {n.description && <p className="text-[11px] text-slate-500">{n.description}</p>}
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] text-slate-600">{n.domain || 'General'}</span>
                      <span className="text-[9px] text-cyan-400/40">{Math.round((n.confidence || 0.5) * 100)}% confidence</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GitBranch, CheckCircle, XCircle, RotateCcw, Play, Sparkles, Shield, Loader2, Wand2, FileCode, Copy, Check, X, MessageSquare, History, Trash2, Calendar } from 'lucide-react';
import { getProposals, approveProposal, rejectProposal, applyProposal, revertProposal, generateCodeProposal } from '@/lib/cognitive/evolution';
import { runEvaluation } from '@/lib/cognitive/evaluation';
import CodeDiffViewer from '@/components/atlas/CodeDiffViewer';
import EvolutionStageTracker from '@/components/atlas/EvolutionStageTracker';

const STATUS_COLORS = {
  Proposed: 'text-amber-400 border-amber-500/30 bg-amber-500/5',
  Testing: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/5',
  Approved: 'text-green-400 border-green-500/30 bg-green-500/5',
  Rejected: 'text-red-400 border-red-500/30 bg-red-500/5',
  Applied: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  Reverted: 'text-slate-400 border-slate-500/30 bg-slate-500/5',
};

export default function EvolutionCenter() {
  const navigate = useNavigate();
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [evalResults, setEvalResults] = useState(null);
  const [runningEval, setRunningEval] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [focusArea, setFocusArea] = useState('');
  const [applyResult, setApplyResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);

  const load = () => {
    setLoading(true);
    getProposals().then(p => { setProposals(p); setLoading(false); }).catch(() => setLoading(false));
    try {
      const storedHistory = JSON.parse(localStorage.getItem('atlas_chat_history_archive') || '[]');
      setChatHistory(storedHistory);
    } catch (e) {
      setChatHistory([]);
    }
  };

  useEffect(() => { load(); }, []);

  const clearHistoryArchive = () => {
    localStorage.removeItem('atlas_chat_history_archive');
    setChatHistory([]);
    setSelectedChat(null);
  };

  const handleAction = async (id, action) => {
    if (action === 'approve') await approveProposal(id);
    else if (action === 'reject') await rejectProposal(id, 'User rejected');
    else if (action === 'apply') {
      const result = await applyProposal(id);
      setApplyResult(result);
    }
    else if (action === 'revert') await revertProposal(id);
    load();
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setApplyResult(null);
    await generateCodeProposal(
      'Reviewing ATLAS codebase for improvement opportunities',
      focusArea
    );
    setGenerating(false);
    setFocusArea('');
    load();
  };

  const runEval = async () => {
    setRunningEval(true);
    try {
      const results = await runEvaluation();
      setEvalResults(results);
    } catch (e) {
      setEvalResults({ success: false, summary: e.message, tests: [], passed: 0, failed: 0, skipped: 0 });
    }
    setRunningEval(false);
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen pt-8 pb-32 px-6 lg:pl-24">
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-cyan-300 glow-text mb-2">Evolution Center</h1>
            <p className="text-sm text-slate-300">Self-editing engine · ATLAS proposes code changes, you review and approve</p>
            <button onClick={() => navigate('/changelog')} className="mt-3 inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-cyan-200 border border-cyan-500/30 rounded-lg px-3 py-1.5 hover:bg-cyan-500/10">
              <GitBranch className="w-3.5 h-3.5" /> Changelog of live changes
            </button>
          </div>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg glass-card border border-cyan-500/20 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/40 transition-colors shrink-0"
            aria-label="Exit Evolution Center"
          >
            <X className="w-4 h-4" />
            <span className="text-xs font-mono uppercase tracking-wider">Exit</span>
          </button>
        </motion.div>

        {/* Evolution Stage Tracker — permanent rule */}
        <EvolutionStageTracker />

        {/* Chat History Archive Module */}
        <div className="glass-card rounded-2xl p-5 mb-8 border border-cyan-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-cyan-400" />
              <h2 className="text-lg font-bold text-cyan-300">Chat History Archive</h2>
              <span className="text-xs text-slate-500 font-mono">({chatHistory.length} sessions)</span>
            </div>
            {chatHistory.length > 0 && (
              <button
                onClick={clearHistoryArchive}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 text-xs font-mono uppercase tracking-wider transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Archive
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Review past conversations, search through historical prompts and answers, and inspect previous interaction logs with ATLAS.
          </p>

          {chatHistory.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-6 text-center">
              <MessageSquare className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs text-slate-400 font-medium mb-1">No Archived Chats Found</p>
              <p className="text-[11px] text-slate-500">As you converse with ATLAS in the main terminal, your chat history sessions will be securely archived here for quick review.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1 space-y-2 max-h-80 overflow-y-auto pr-1 scrollbar-thin">
                {chatHistory.map((session, idx) => (
                  <div
                    key={session.id || idx}
                    onClick={() => setSelectedChat(session)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      selectedChat?.id === session.id
                        ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200'
                        : 'border-slate-800/80 bg-slate-950/40 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono text-cyan-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {session.date || new Date().toLocaleDateString()}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{session.messages?.length || 0} msgs</span>
                    </div>
                    <p className="text-xs font-medium truncate text-slate-200">
                      {session.title || session.messages?.[0]?.content || 'Conversation session'}
                    </p>
                  </div>
                ))}
              </div>

              <div className="md:col-span-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4 max-h-80 overflow-y-auto scrollbar-thin">
                {selectedChat ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <span className="text-xs font-mono text-cyan-300 font-bold">
                        Session Archive: {selectedChat.title || 'Conversation Detail'}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">{selectedChat.date}</span>
                    </div>
                    {selectedChat.messages?.map((msg, mIdx) => (
                      <div key={mIdx} className={`p-2.5 rounded-lg text-xs ${msg.role === 'user' ? 'bg-cyan-500/10 border border-cyan-500/20 text-cyan-100 ml-4' : 'bg-slate-900/80 border border-slate-800 text-slate-300 mr-4'}`}>
                        <div className="flex items-center gap-1 mb-1">
                          <span className="font-bold font-mono text-[10px] uppercase text-slate-400">{msg.role}</span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12">
                    <MessageSquare className="w-8 h-8 text-slate-700 mb-2" />
                    <p className="text-xs text-slate-500">Select a chat session from the left list to inspect full transcripts.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Generate Proposal */}
        <div className="glass-card rounded-2xl p-5 mb-8 border border-cyan-500/20">
          <div className="flex items-center gap-2 mb-4">
            <Wand2 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-bold text-cyan-300">Generate Code Proposal</h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            ATLAS will analyze her own codebase and propose a real, specific code improvement. You review the before/after diff, then approve and apply.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              placeholder="Optional: focus area (e.g. 'improve response speed', 'fix memory recall')"
              className="flex-1 bg-slate-950/60 text-xs text-slate-200 placeholder-slate-600 rounded-lg border border-slate-700/40 px-3 py-2 outline-none focus:border-cyan-500/40 font-light"
            />
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span className="text-xs font-mono uppercase tracking-wider">{generating ? 'Generating...' : 'Propose Change'}</span>
            </button>
          </div>
        </div>

        {/* Apply Result Banner */}
        {applyResult && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`glass-card rounded-xl p-4 mb-6 border ${applyResult.success ? 'border-green-500/30 bg-green-500/5' : 'border-red-500/30 bg-red-500/5'}`}
          >
            <div className="flex items-start gap-3">
              {applyResult.success ? <CheckCircle className="w-5 h-5 text-green-400 shrink-0" /> : <XCircle className="w-5 h-5 text-red-400 shrink-0" />}
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-200 mb-1">{applyResult.message || applyResult.error}</p>
                {applyResult.success && applyResult.applied_code && (
                  <div className="mt-2">
                    <div className="flex items-center gap-2 mb-1">
                      <FileCode className="w-3 h-3 text-cyan-400" />
                      <span className="text-[10px] font-mono text-cyan-300">{applyResult.target_file}</span>
                      <button
                        onClick={() => copyCode(applyResult.applied_code)}
                        className="ml-auto text-[10px] text-slate-500 hover:text-cyan-400 flex items-center gap-1"
                      >
                        {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copied ? 'Copied' : 'Copy code'}
                      </button>
                    </div>
                    <pre className="bg-slate-950/60 rounded-lg p-2 max-h-40 overflow-y-auto scrollbar-thin text-[10px] font-mono text-slate-400 border border-slate-700/30">
                      {applyResult.applied_code}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Evaluation Protocol */}
        <div className="glass-card rounded-2xl p-5 mb-8 border border-cyan-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-cyan-400" />
              <h2 className="text-lg font-bold text-cyan-300">Evaluation Protocol</h2>
            </div>
            <button
              onClick={runEval}
              disabled={runningEval}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 transition-colors disabled:opacity-50"
            >
              {runningEval ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span className="text-xs font-mono uppercase tracking-wider">{runningEval ? 'Running...' : 'Run Tests'}</span>
            </button>
          </div>

          {evalResults && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {evalResults.success ? (
                  <CheckCircle className="w-5 h-5 text-green-400" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-400" />
                )}
                <span className="text-sm text-slate-300">{evalResults.summary}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto scrollbar-thin">
                {evalResults.tests?.map((t, i) => (
                  <div key={i} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${
                    t.status === 'passed' ? 'border-green-500/20 bg-green-500/5' :
                    t.status === 'failed' ? 'border-red-500/20 bg-red-500/5' :
                    'border-slate-500/20 bg-slate-500/5'
                  }`}>
                    {t.status === 'passed' ? <CheckCircle className="w-3 h-3 text-green-400" /> :
                     t.status === 'failed' ? <XCircle className="w-3 h-3 text-red-400" /> :
                     <div className="w-3 h-3 rounded-full bg-slate-500" />}
                    <span className="text-[11px] text-slate-400">{t.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Evolution Proposals */}
        <div className="mb-4 flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-cyan-300">Code Proposals</h2>
          <span className="text-xs text-slate-500">({proposals.length})</span>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
          </div>
        ) : proposals.length === 0 ? (
          <div className="glass-card rounded-xl p-8 text-center">
            <Sparkles className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No code proposals yet. Click "Propose Change" above and ATLAS will generate a real code improvement for your review.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {proposals.map((p, i) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i }}
                className="glass-card rounded-xl p-4"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-200">{p.title}</h3>
                      <span className={`text-[9px] px-2 py-0.5 rounded-full border ${STATUS_COLORS[p.status] || STATUS_COLORS.Proposed}`}>{p.status}</span>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-800/50 text-slate-400">{p.category}</span>
                    </div>
                    <p className="text-xs text-slate-500 mb-2">{p.description}</p>
                    {p.expected_benefit && (
                      <p className="text-[11px] text-cyan-400/70 mb-1">Expected: {p.expected_benefit}</p>
                    )}
                    {p.risk_assessment && (
                      <p className="text-[11px] text-amber-400/70 mb-2">Risk: {p.risk_assessment}</p>
                    )}
                  </div>
                </div>

                {/* Code Diff Viewer */}
                {(p.existing_implementation || p.proposed_implementation) && (
                  <CodeDiffViewer
                    existingCode={p.existing_implementation}
                    proposedCode={p.proposed_implementation}
                    targetFile={p.benchmark_before}
                  />
                )}

                {/* Approval workflow */}
                <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-slate-700/30">
                  {p.status === 'Proposed' && (
                    <>
                      <button onClick={() => handleAction(p.id, 'approve')} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-colors text-[11px]">
                        <CheckCircle className="w-3 h-3" /> Approve Code
                      </button>
                      <button onClick={() => handleAction(p.id, 'reject')} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 transition-colors text-[11px]">
                        <XCircle className="w-3 h-3" /> Reject
                      </button>
                    </>
                  )}
                  {p.status === 'Approved' && (
                    <button onClick={() => handleAction(p.id, 'apply')} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 transition-colors text-[11px]">
                      <Play className="w-3 h-3" /> Apply Change
                    </button>
                  )}
                  {p.status === 'Applied' && p.rollback_available && (
                    <button onClick={() => handleAction(p.id, 'revert')} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-500/10 text-slate-400 border border-slate-500/30 hover:bg-slate-500/20 transition-colors text-[11px]">
                      <RotateCcw className="w-3 h-3" /> Rollback
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
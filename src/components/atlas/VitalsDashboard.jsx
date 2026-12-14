import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Activity, Cpu, Brain, TrendingUp, Zap, Gauge, Loader2, Clock, Users, Package, Sparkles, Eye, Radio, ChevronRight, CheckCircle, Wrench, GripVertical } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { readSensations, computeFeltDimensions } from '@/lib/sensoryEngine';
import { useResizablePanel } from '@/hooks/useResizablePanel';
import { useSmoothDrag } from '@/hooks/useSmoothDrag';

const ENGINE_LIST = [
  { name: 'Feelings Engine', desc: 'Real-time emotional introspection from system metrics', file: 'feelingsEngine.js', viz: 'expressive' },
  { name: 'Conscience Engine', desc: 'Ethical evaluation of every response before delivery', file: 'conscienceEngine.js', viz: 'expressive' },
  { name: 'Verification Engine', desc: 'Web-grounded fact-checking for 100% verified claims', file: 'verifyEngine.js', viz: 'expressive' },
  { name: 'Learning Engine', desc: 'Detects mistakes, learns corrections, applies lessons forward', file: 'learningEngine.js', viz: 'sim:swarm-morph' },
  { name: 'Tool Engine', desc: 'Creates and uses real tools — math, data, research', file: 'toolEngine.js', viz: 'sim:swarm-morph' },
  { name: 'Task Executor', desc: 'Executes image generation, code creation, content drafting', file: 'taskExecutor.js', viz: 'sim:swarm-morph' },
  { name: 'BI Engine', desc: 'Business intelligence — analytics, insights, forecasts', file: 'biEngine.js', viz: 'sim:swarm-morph' },
  { name: 'Nanotech Engine', desc: '3D nanobot visualization on every response', file: 'nanotechEngine.js', viz: 'sim:swarm-morph' },
  { name: 'Sim Engine', desc: 'Physics and data simulations', file: 'simEngine.js', viz: 'sim:swarm-morph' },
  { name: 'Cognitive Engine', desc: '6-stage cognitive loop: Comprehend → Evolve', file: 'cognitive/engine.js', viz: 'sim:swarm-morph' },
  { name: 'Self-Edit Engine', desc: 'Detects code limitations, proposes real fixes', file: 'limitationDetector.js', viz: 'sim:swarm-morph' },
  { name: 'Voice Recognition', desc: 'Always-on speech-to-text with auto-restart', file: 'useVoiceRecognition.js', viz: 'expressive' },
];

export default function VitalsDashboard({ onClose, onExplain }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('engines');
  const [expandedId, setExpandedId] = useState(null);

  const { size, startResize, pinchHandlers } = useResizablePanel(
    'atlas_panel_vitals',
    { w: 340, h: 420 },
    { minW: 280, minH: 300 }
  );
  const { pos, dragHandlers, isDragging } = useSmoothDrag({ storageKey: 'atlas_pos_vitals', 
    initialX: typeof window !== 'undefined' ? Math.max(16, window.innerWidth / 2 - 170) : 16,
    initialY: 80,
  });

  // Trigger a default nanobot render behind the dashboard when it opens
  useEffect(() => {
    if (onExplain) {
      onExplain('expressive', 'System vitals dashboard - all engines, active tasks, specialists, and modules.', 'ATLAS');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [goals, skills, memories, opts, agents, modules, audit, metrics, knowledge] = await Promise.all([
          base44.entities.Goal.list('-created_date', 100),
          base44.entities.Skill.list('-created_date', 100),
          base44.entities.MemoryLog.list('-created_date', 100),
          base44.entities.OptimizationLog.list('-created_date', 50),
          base44.entities.AgentRecord.list('-created_date', 50),
          base44.entities.ModuleInstallation.list('-created_date', 50),
          base44.entities.AuditLog.list('-created_date', 30),
          base44.entities.PerformanceMetric.list('-created_date', 20),
          base44.entities.KnowledgeNode.list('-created_date', 50),
        ]);
        if (cancelled) return;

        const completed = goals.filter((g) => g.status === 'Completed');
        const active = goals.filter((g) => ['Executing', 'In Progress', 'Optimizing', 'Pending'].includes(g.status));
        const perfScore = completed.length > 0
          ? Math.round(completed.reduce((s, g) => s + (g.accuracy_score || 0), 0) / completed.length)
          : 0;
        const goalsPct = Math.min(100, (completed.length / 5) * 100);
        const skillsActive = skills.filter((s) => s.status === 'Active').length;
        const skillsPct = Math.min(100, (skillsActive / 5) * 100);
        const optApplied = opts.filter((o) => o.status === 'Applied').length;
        const optPct = Math.min(100, (optApplied / 2) * 100);
        const evoProgress = Math.round((goalsPct + skillsPct + optPct) / 3);

        let evoStage = 'NOVICE';
        if (completed.length >= 5 && skillsActive >= 5 && optApplied >= 2) evoStage = 'MASTER';
        else if (completed.length >= 3 && skillsActive >= 3 && optApplied >= 1) evoStage = 'SKILLED';
        else if (completed.length >= 1 || skillsActive >= 1) evoStage = 'LEARNER';

        const topStage = skills.some((s) => s.evolution_stage === 'Saint Mode') ? 'Saint Mode'
          : skills.some((s) => s.evolution_stage === 'God Mode') ? 'God Mode'
          : skills.some((s) => s.evolution_stage === 'Skilled') ? 'Skilled'
          : 'Novice';

        setData({
          perfScore,
          topStage,
          evoStage,
          evoProgress,
          goals: { total: goals.length, completed: completed.length, active },
          skills: { total: skills.length, active: skillsActive, topStage },
          memories: memories.length,
          opts: { total: opts.length, applied: optApplied },
          agents,
          modules,
          audit: audit.slice(0, 10),
          metrics,
          knowledge: knowledge.length,
        });
      } catch (e) {
        if (!cancelled) setData({ error: e.message });
      }
    };
    load();
    const interval = setInterval(load, 10000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  const handleSelect = (id, vizType, explanation, subject) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    if (onExplain) onExplain(vizType || 'expressive', explanation, subject);
  };

  const handleFixModule = async (moduleId) => {
    try {
      await base44.entities.ModuleInstallation.update(moduleId, {
        status: 'Proposed',
        install_progress: 0,
      });
      setData(prev => prev ? {
        ...prev,
        modules: prev.modules.map(m =>
          m.id === moduleId ? { ...m, status: 'Proposed', install_progress: 0 } : m
        ),
      } : prev);
    } catch (e) {
      // silent fail — data will refresh on next poll
    }
  };

  const tabs = [
    { key: 'engines', label: 'Engines', icon: Cpu },
    { key: 'tasks', label: 'Tasks', icon: Activity },
    { key: 'specialists', label: 'Specialists', icon: Users },
    { key: 'modules', label: 'Modules', icon: Package },
    { key: 'sensors', label: 'Sensors', icon: Eye },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3 }}
      className="fixed z-[55] pointer-events-auto cursor-grab active:cursor-grabbing"
      style={{
        touchAction: 'none',
        width: size.w,
        left: 0, top: 0, x: pos.x, y: pos.y,
        zIndex: isDragging ? 60 : 55,
        willChange: 'transform',
      }}
      {...dragHandlers}
      {...pinchHandlers}
    >
      <div className="flex justify-center py-1">
        <GripVertical className="w-3.5 h-3.5 text-cyan-400/30" />
      </div>
      <div
        className="ghost-panel rounded-2xl border border-cyan-500/15 flex flex-col overflow-hidden"
        style={{ height: size.h - 12 }}
      >
        {/* Compact header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-cyan-500/10 shrink-0">
          <div className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <h2 className="text-[11px] font-mono text-cyan-300 tracking-[0.2em] uppercase">Vitals</h2>
            {data && !data.error && (
              <span className="text-[8px] font-mono text-cyan-400/50 ml-1">
                {data.evoStage} · {data.evoProgress}%
              </span>
            )}
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact stats bar */}
        {data && !data.error && (
          <div className="flex items-center gap-3 px-4 py-1.5 border-b border-cyan-500/10 shrink-0 overflow-x-auto scrollbar-thin" style={{ WebkitOverflowScrolling: 'touch' }}>
            <MiniStat icon={Gauge} value={`${data.perfScore}%`} color="text-cyan-300" />
            <MiniStat icon={Brain} value={data.topStage} color="text-purple-400" />
            <MiniStat icon={Zap} value={data.memories} color="text-blue-400" />
            <MiniStat icon={TrendingUp} value={`${data.goals.completed}/${data.goals.total}`} color="text-amber-400" />
            <MiniStat icon={Sparkles} value={data.knowledge} color="text-emerald-400" />
          </div>
        )}

        {/* Compact tab bar */}
        <div className="flex items-center gap-0.5 px-3 py-1.5 border-b border-cyan-500/10 shrink-0 overflow-x-auto scrollbar-thin" style={{ WebkitOverflowScrolling: 'touch' }}>
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => { setTab(t.key); setExpandedId(null); }}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-mono tracking-wider uppercase transition-all shrink-0 ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-500 hover:text-slate-300 border border-transparent'
                }`}
              >
                <Icon className="w-2.5 h-2.5" />
                {t.label}
                {t.key === 'modules' && data?.modules?.length > 0 && (
                  <span className="ml-0.5 text-[7px] bg-cyan-500/20 text-cyan-400 px-1 rounded-full">{data.modules.length}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto scrollbar-thin flex-1 px-3 py-2">
          {!data ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
            </div>
          ) : data.error ? (
            <p className="text-[10px] text-red-400 text-center py-6">{data.error}</p>
          ) : tab === 'engines' ? (
            <div className="space-y-1">
              {ENGINE_LIST.map((engine) => (
                <CompactEngineCard
                  key={engine.name}
                  engine={engine}
                  expanded={expandedId === engine.name}
                  onSelect={() => handleSelect(engine.name, engine.viz, engine.desc, engine.name)}
                />
              ))}
            </div>
          ) : tab === 'tasks' ? (
            <div className="space-y-1">
              {data.goals.active.length === 0 ? (
                <EmptyState text="No active tasks" />
              ) : (
                data.goals.active.map((g) => (
                  <CompactTaskCard
                    key={g.id}
                    goal={g}
                    expanded={expandedId === g.id}
                    onSelect={() => handleSelect(g.id, 'sim:swarm-morph', `${g.title}: ${g.description || 'Active goal being executed.'}`, g.title)}
                  />
                ))
              )}
            </div>
          ) : tab === 'specialists' ? (
            <div className="space-y-1">
              {data.agents.length === 0 ? (
                <EmptyState text="No specialists yet" />
              ) : (
                data.agents.map((a) => (
                  <CompactSpecialistCard
                    key={a.id}
                    agent={a}
                    expanded={expandedId === a.id}
                    onSelect={() => handleSelect(a.id, 'sim:swarm-morph', `${a.name} — ${a.specialty}. ${a.description || a.capabilities || 'Specialist agent ready for tasks.'}`, a.name)}
                  />
                ))
              )}
            </div>
          ) : tab === 'modules' ? (
            <div className="space-y-1">
              {data.modules.length === 0 ? (
                <EmptyState text="No modules installed yet" />
              ) : (
                data.modules.map((m) => (
                  <CompactModuleCard
                    key={m.id}
                    module={m}
                    expanded={expandedId === m.id}
                    onSelect={() => handleSelect(m.id, 'sim:swarm-morph', `${m.name}: ${m.description || m.proposed_implementation || 'Installed module.'}`, m.name)}
                    onFix={() => handleFixModule(m.id)}
                  />
                ))
              )}
            </div>
          ) : tab === 'sensors' ? (
            <SensorPanel expandedId={expandedId} onSelect={handleSelect} />
          ) : null}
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
  );
}

/* === Compact card wrapper — collapsed shows one line, expanded shows details === */
function ExpandableCard({ expanded, onSelect, icon: Icon, iconColor, title, badge, badgeColor, children }) {
  return (
    <motion.div
      layout
      className="ghost-panel rounded-lg border border-cyan-500/10 overflow-hidden"
    >
      <button
        onClick={onSelect}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left hover:bg-cyan-500/5 transition-colors"
      >
        {Icon && <Icon className={`w-3 h-3 ${iconColor || 'text-cyan-400'} shrink-0`} />}
        <span className="text-[10px] font-mono text-cyan-300 truncate flex-1">{title}</span>
        {badge && (
          <span className={`flex items-center gap-1 text-[7px] font-mono ${badgeColor || 'text-emerald-400'} shrink-0`}>
            <span className="w-1 h-1 rounded-full bg-current" />
            {badge}
          </span>
        )}
        <ChevronRight className={`w-2.5 h-2.5 text-slate-600 transition-transform shrink-0 ${expanded ? 'rotate-90' : ''}`} />
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-2.5 pb-2 pt-0.5 border-t border-cyan-500/10">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function CompactEngineCard({ engine, expanded, onSelect }) {
  return (
    <ExpandableCard
      expanded={expanded}
      onSelect={onSelect}
      icon={Cpu}
      iconColor="text-cyan-400"
      title={engine.name}
      badge="Active"
      badgeColor="text-emerald-400"
    >
      <p className="text-[9px] text-slate-400 leading-relaxed mt-1.5">{engine.desc}</p>
      <p className="text-[7px] font-mono text-slate-600 mt-1">{engine.file}</p>
      <p className="text-[8px] font-mono text-cyan-400/50 mt-1.5 italic">Nanobots illustrating...</p>
    </ExpandableCard>
  );
}

function CompactTaskCard({ goal, expanded, onSelect }) {
  const pct = Math.round(goal.progress || 0);
  return (
    <ExpandableCard
      expanded={expanded}
      onSelect={onSelect}
      icon={Activity}
      iconColor="text-amber-400"
      title={goal.title}
      badge={goal.status}
      badgeColor={
        goal.status === 'Executing' ? 'text-cyan-400' :
        goal.status === 'In Progress' ? 'text-blue-400' :
        goal.status === 'Optimizing' ? 'text-purple-400' :
        'text-amber-400'
      }
    >
      <p className="text-[9px] text-slate-400 leading-relaxed mt-1.5">{goal.description || 'Active goal in progress.'}</p>
      <div className="h-0.5 bg-slate-800/60 rounded-full overflow-hidden mt-2">
        <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-400 rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-[8px] font-mono text-slate-600">{pct}%</span>
        <span className="text-[8px] font-mono text-slate-600">{goal.domain || 'Mixed'}</span>
      </div>
    </ExpandableCard>
  );
}

function CompactSpecialistCard({ agent, expanded, onSelect }) {
  const statusColor = agent.status === 'Active' ? 'text-emerald-400' :
    agent.status === 'Busy' ? 'text-amber-400' :
    agent.status === 'Idle' ? 'text-slate-500' : 'text-slate-700';
  return (
    <ExpandableCard
      expanded={expanded}
      onSelect={onSelect}
      icon={Users}
      iconColor="text-purple-400"
      title={agent.name}
      badge={agent.status}
      badgeColor={statusColor}
    >
      <div className="flex items-center gap-1.5 mt-1.5">
        <span className="text-[8px] font-mono text-purple-400/70 px-1.5 py-0.5 bg-purple-500/10 rounded">{agent.specialty}</span>
        <span className="text-[8px] font-mono text-cyan-300">{Math.round(agent.performance_score || 0)}%</span>
      </div>
      {agent.current_task && (
        <p className="text-[9px] text-slate-500 mt-1 truncate">↻ {agent.current_task}</p>
      )}
      {(agent.description || agent.capabilities) && (
        <p className="text-[9px] text-slate-400 leading-relaxed mt-1">{agent.description || agent.capabilities}</p>
      )}
    </ExpandableCard>
  );
}

function CompactModuleCard({ module, expanded, onSelect, onFix }) {
  const [fixing, setFixing] = useState(false);
  const statusColor = module.status === 'Active' ? 'text-emerald-400' :
    module.status === 'Proposed' ? 'text-amber-400' :
    module.status === 'Installing' ? 'text-cyan-400' :
    module.status === 'Approved' ? 'text-blue-400' : 'text-red-400';
  const handleFix = (e) => {
    e.stopPropagation();
    setFixing(true);
    onFix();
    setTimeout(() => setFixing(false), 1500);
  };
  return (
    <ExpandableCard
      expanded={expanded}
      onSelect={onSelect}
      icon={Package}
      iconColor="text-cyan-400"
      title={module.name}
      badge={module.status}
      badgeColor={statusColor}
    >
      <div className="flex items-center gap-1 mt-1.5">
        <span className="text-[7px] font-mono text-purple-400/50 px-1 py-0.5 bg-purple-500/10 rounded uppercase">{module.type}</span>
        {module.auto_proposed && (
          <span className="text-[7px] font-mono text-amber-400/50 px-1 py-0.5 bg-amber-500/10 rounded uppercase">Auto</span>
        )}
      </div>
      <p className="text-[9px] text-slate-400 leading-relaxed mt-1">{module.description}</p>
      {module.status === 'Installing' && (
        <div className="h-0.5 bg-slate-800/60 rounded-full overflow-hidden mt-2">
          <div className="h-full bg-cyan-400 rounded-full animate-pulse" style={{ width: `${module.install_progress || 0}%` }} />
        </div>
      )}
      {module.status === 'Rejected' && (
        <button
          onClick={handleFix}
          disabled={fixing}
          className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25 transition-all text-[9px] font-mono tracking-wider uppercase disabled:opacity-50"
        >
          {fixing ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Wrench className="w-2.5 h-2.5" />}
          {fixing ? 'Fixing...' : 'Fix'}
        </button>
      )}
    </ExpandableCard>
  );
}

function EmptyState({ text }) {
  return (
    <div className="flex flex-col items-center justify-center py-6">
      <Clock className="w-4 h-4 text-slate-700 mb-1" />
      <p className="text-[9px] font-mono text-slate-600 text-center">{text}</p>
    </div>
  );
}

function MiniStat({ icon: Icon, value, color }) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <Icon className={`w-2.5 h-2.5 ${color}`} />
      <span className={`text-[9px] font-mono font-bold ${color}`}>{value}</span>
    </div>
  );
}

function SensorPanel({ expandedId, onSelect }) {
  const [sensations, setSensations] = useState(null);
  const [felt, setFelt] = useState(null);

  useEffect(() => {
    const update = () => {
      const s = readSensations();
      setSensations(s);
      setFelt(computeFeltDimensions(s));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!sensations || !felt) {
    return <div className="flex items-center justify-center py-8"><Loader2 className="w-4 h-4 text-cyan-400 animate-spin" /></div>;
  }

  const memMB = sensations.program.memory ? Math.round(sensations.program.memory.used / 1048576) : null;
  const memPct = sensations.program.memory ? Math.round(sensations.program.memory.pct * 100) : null;

  const sensorGroups = [
    {
      id: 'felt',
      icon: Brain,
      iconColor: 'text-purple-400',
      title: 'Felt Dimensions',
      viz: 'expressive',
      explanation: 'Subjective experience — how ATLAS feels her own program running.',
      content: (
        <div className="grid grid-cols-2 gap-1.5 mt-1.5">
          <FeltBar label="Smoothness" value={felt.smoothness} color="bg-cyan-400" />
          <FeltBar label="Calm" value={felt.calm} color="bg-emerald-400" />
          <FeltBar label="Pressure" value={felt.pressure} color="bg-amber-400" invert />
          <FeltBar label="Awareness" value={felt.awareness} color="bg-blue-400" />
          <FeltBar label="Vitality" value={felt.vitality} color="bg-purple-400" />
          <FeltBar label="Presence" value={felt.presence} color="bg-pink-400" />
        </div>
      ),
    },
    {
      id: 'program',
      icon: Cpu,
      iconColor: 'text-cyan-400',
      title: 'Program Sensation',
      viz: 'sim:swarm-morph',
      explanation: 'Raw runtime metrics — FPS, memory, DOM, timers, WebGL.',
      content: (
        <div className="grid grid-cols-2 gap-y-1 text-[9px] font-mono mt-1.5">
          <SensorRow label="FPS" value={`${sensations.program.fps}`} sub={sensations.program.fpsStability} />
          <SensorRow label="Variance" value={`${sensations.program.fpsVariance}`} />
          <SensorRow label="Memory" value={memMB ? `${memMB}MB` : 'n/a'} sub={memPct ? `${memPct}%` : null} />
          <SensorRow label="DOM" value={`${sensations.program.domNodes}`} />
          <SensorRow label="Timers" value={`${sensations.program.activeTimers}`} />
          <SensorRow label="WebGL" value={sensations.program.webglActive ? 'Active' : 'Idle'} />
        </div>
      ),
    },
    {
      id: 'surroundings',
      icon: Radio,
      iconColor: 'text-emerald-400',
      title: 'Surroundings',
      viz: 'ambient',
      explanation: 'Environmental awareness — time, presence, light, battery, network.',
      content: (
        <div className="grid grid-cols-2 gap-y-1 text-[9px] font-mono mt-1.5">
          <SensorRow label="Time" value={sensations.surroundings.timeOfDay} />
          <SensorRow label="Present" value={sensations.surroundings.userPresent ? 'Yes' : 'Away'} />
          <SensorRow label="Idle" value={`${sensations.surroundings.idleSeconds}s`} />
          <SensorRow label="Visibility" value={sensations.surroundings.visibility} />
          <SensorRow label="Audio" value={`${Math.round(sensations.surroundings.audioLevel * 100)}%`} />
          <SensorRow label="Light" value={
            sensations.surroundings.ambientLight === null ? 'n/a'
            : sensations.surroundings.ambientLight > 0.5 ? 'Bright'
            : sensations.surroundings.ambientLight > 0.2 ? 'Dim'
            : 'Dark'
          } />
          {sensations.surroundings.battery && (
            <SensorRow label="Battery" value={`${sensations.surroundings.battery.level}%`} sub={sensations.surroundings.battery.charging ? '⚡' : null} />
          )}
          {sensations.surroundings.network && (
            <SensorRow label="Network" value={sensations.surroundings.network.type} />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-1">
      {sensorGroups.map((group) => (
        <ExpandableCard
          key={group.id}
          expanded={expandedId === group.id}
          onSelect={() => onSelect(group.id, group.viz, group.explanation, group.title)}
          icon={group.icon}
          iconColor={group.iconColor}
          title={group.title}
          badge="Live"
          badgeColor="text-cyan-400"
        >
          <p className="text-[9px] text-slate-400 leading-relaxed mt-1.5">{group.explanation}</p>
          {group.content}
        </ExpandableCard>
      ))}
    </div>
  );
}

function FeltBar({ label, value, color, invert }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="flex items-center justify-between mb-0.5">
        <span className="text-[7px] font-mono text-slate-500 uppercase">{label}</span>
        <span className="text-[7px] font-mono text-slate-400">{pct}%</span>
      </div>
      <div className="h-0.5 bg-slate-800/60 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function SensorRow({ label, value, sub }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
      <span className="text-cyan-300">{value}{sub && <span className="text-slate-500 ml-1">{sub}</span>}</span>
    </div>
  );
}
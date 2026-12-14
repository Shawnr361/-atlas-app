import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Hexagon,
  Target,
  Cpu,
  Brain,
  TrendingUp,
  Mic,
  Menu,
  X,
  Users,
  GitBranch,
  Package,
  Activity,
  Network,
  Database,
  FlaskConical,
  Wrench,
  MoreHorizontal,
  Plug,
  History,
  Settings,
  Atom,
} from 'lucide-react';

const navItems = [
  { path: '/', label: 'Command', icon: Hexagon },
  { path: '/agents', label: 'Agents', icon: Users },
  { path: '/goals', label: 'Goals', icon: Target },
  { path: '/capabilities', label: 'Caps', icon: Package },
  { path: '/skills', label: 'Skills', icon: Cpu },
  { path: '/memory', label: 'Memory', icon: Brain },
  { path: '/cognitive-memory', label: 'MemX', icon: Database },
  { path: '/research', label: 'Lab', icon: FlaskConical },
  { path: '/knowledge', label: 'Graph', icon: Network },
  { path: '/evolution', label: 'Evolution', icon: GitBranch },
  { path: '/changelog', label: 'Changelog', icon: History },
  { path: '/quantum', label: 'Quantum', icon: Atom },
  { path: '/optimization', label: 'Optimize', icon: TrendingUp },
  { path: '/performance', label: 'Perf', icon: Activity },
  { path: '/voice', label: 'Voice', icon: Mic },
  { path: '/tools', label: 'Tools', icon: Wrench },
  { path: '/connections', label: 'Connect', icon: Plug },
  { path: '/settings', label: 'Settings', icon: Settings },
];

const TAB_PATHS = ['/', '/goals', '/skills', '/memory'];
const tabItems = TAB_PATHS.map((p) => navItems.find((n) => n.path === p));
const moreItems = navItems.filter((n) => !TAB_PATHS.includes(n.path));

export default function NavBar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const moreActive = moreItems.some((n) => n.path === location.pathname);

  return (
    <>
      {/* Desktop sidebar */}
      <nav className="hidden lg:flex fixed left-0 top-0 bottom-0 w-20 flex-col items-center py-8 z-50 glass-card border-r border-cyan-500/10">
        <motion.div
          className="mb-10"
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
        >
          <Hexagon className="w-8 h-8 text-cyan-400" />
        </motion.div>

        <div className="flex flex-col gap-2 flex-1 overflow-y-auto scrollbar-thin">
          {navItems.map(({ path, label, icon: Icon }) => {
            const isActive = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className="relative group flex flex-col items-center gap-1 p-3 rounded-xl transition-all"
              >
                {isActive && (
                  <motion.div
                    layoutId="nav-active"
                    className="absolute inset-0 bg-cyan-500/10 rounded-xl border border-cyan-500/20"
                  />
                )}
                <Icon
                  className={`w-5 h-5 relative z-10 transition-colors ${
                    isActive ? 'text-cyan-400' : 'text-slate-500 group-hover:text-slate-300'
                  }`}
                />
                <span
                  className={`text-[10px] relative z-10 transition-colors ${
                    isActive ? 'text-cyan-300' : 'text-slate-600 group-hover:text-slate-400'
                  }`}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Mobile bottom tab bar: Command, Goals, Skills, Memory, More */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-[55]" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="absolute left-3 right-3 bottom-[76px] glass-card rounded-2xl border border-cyan-500/15 p-3 grid grid-cols-4 gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {moreItems.map(({ path, label, icon: Icon }) => {
              const isActive = location.pathname === path;
              return (
                <Link
                  key={path}
                  to={path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex flex-col items-center gap-1 py-3 rounded-xl transition-all ${
                    isActive ? 'bg-cyan-500/10 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-mono tracking-wider uppercase">{label}</span>
                </Link>
              );
            })}
          </motion.div>
        </div>
      )}

      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-[56] border-t border-cyan-500/10 bg-[#070b14]/95 backdrop-blur"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 h-16">
          {tabItems.map(({ path, label, icon: Icon }) => {
            const isActive = location.pathname === path && !mobileOpen;
            return (
              <Link
                key={path}
                to={path}
                onClick={() => setMobileOpen(false)}
                className="relative flex flex-col items-center justify-center gap-1"
              >
                {isActive && <span className="absolute top-0 h-0.5 w-10 rounded-full bg-cyan-400" />}
                <Icon className={`w-5 h-5 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
                <span className={`text-[10px] font-mono tracking-wider uppercase ${isActive ? 'text-cyan-300' : 'text-slate-500'}`}>
                  {label}
                </span>
              </Link>
            );
          })}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="relative flex flex-col items-center justify-center gap-1"
            aria-label="More pages"
          >
            {(mobileOpen || moreActive) && <span className="absolute top-0 h-0.5 w-10 rounded-full bg-cyan-400" />}
            <MoreHorizontal className={`w-5 h-5 ${mobileOpen || moreActive ? 'text-cyan-400' : 'text-slate-500'}`} />
            <span className={`text-[10px] font-mono tracking-wider uppercase ${mobileOpen || moreActive ? 'text-cyan-300' : 'text-slate-500'}`}>
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
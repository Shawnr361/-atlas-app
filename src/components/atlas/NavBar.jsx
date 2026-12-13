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
  { path: '/evolution', label: 'Evolve', icon: GitBranch },
  { path: '/optimization', label: 'Optimize', icon: TrendingUp },
  { path: '/performance', label: 'Perf', icon: Activity },
  { path: '/voice', label: 'Voice', icon: Mic },
  { path: '/tools', label: 'Tools', icon: Wrench },
];

export default function NavBar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);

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

      {/* Mobile top bar */}
      <nav className="lg:hidden fixed top-0 left-0 right-0 z-50 glass-card border-b border-cyan-500/10">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Hexagon className="w-5 h-5 text-cyan-400" />
            <span className="font-bold text-cyan-300 text-sm tracking-wider">ATLAS</span>
          </div>
          <button onClick={() => setMobileOpen(!mobileOpen)} className="text-slate-400">
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-cyan-500/10 px-4 pb-4"
          >
            {navItems.map(({ path, label, icon: Icon }) => {
              const isActive = location.pathname === path;
              return (
                <Link
                  key={path}
                  to={path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                    isActive
                      ? 'bg-cyan-500/10 text-cyan-300'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm">{label}</span>
                </Link>
              );
            })}
          </motion.div>
        )}
      </nav>
    </>
  );
}
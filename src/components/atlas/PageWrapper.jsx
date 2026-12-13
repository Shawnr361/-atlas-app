import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';

export default function PageWrapper({ title, subtitle, children }) {
  const navigate = useNavigate();

  const handleExit = () => {
    navigate('/');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen lg:pl-20 pt-4 pb-20 lg:pt-0 lg:pb-0 relative"
    >
      {/* Exit button — top right corner of every page */}
      <button
        onClick={handleExit}
        className="fixed top-4 right-4 lg:top-6 lg:right-6 z-50 flex items-center justify-center w-9 h-9 rounded-full glass-card border border-cyan-500/20 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/40 transition-colors"
        aria-label="Exit to home"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {title && (
          <div className="mb-8 pr-10">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight glow-text text-cyan-50">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-slate-500 mt-1 font-mono">{subtitle}</p>
            )}
          </div>
        )}
        {children}
      </div>
    </motion.div>
  );
}
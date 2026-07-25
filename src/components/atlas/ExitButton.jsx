import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';

export default function ExitButton() {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate('/')}
      className="fixed top-4 right-4 lg:top-6 lg:right-6 z-50 flex items-center justify-center w-9 h-9 rounded-full glass-card border border-cyan-500/20 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/40 transition-colors"
      aria-label="Exit to home"
    >
      <X className="w-4 h-4" />
    </button>
  );
}
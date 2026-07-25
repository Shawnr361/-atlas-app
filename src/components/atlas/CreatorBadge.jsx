import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown } from 'lucide-react';
import { useCreatorMode } from '@/lib/CreatorModeContext';

export default function CreatorBadge() {
  const { creatorMode, deactivate } = useCreatorMode();

  return (
    <AnimatePresence>
      {creatorMode && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="fixed top-16 lg:top-4 right-4 z-40"
        >
          <button
            onClick={deactivate}
            className="flex items-center gap-2 px-3 py-2 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-mono hover:bg-amber-500/25 transition-colors"
          >
            <Crown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Commander: Taiwo Adeeyo</span>
            <span className="sm:hidden">Creator</span>
            <span className="text-amber-500/60">·</span>
            <span className="text-amber-400">Full Access</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
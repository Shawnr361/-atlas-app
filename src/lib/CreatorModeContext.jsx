import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const CreatorModeContext = createContext(null);

export function CreatorModeProvider({ children }) {
  const [creatorMode, setCreatorMode] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);

  const activate = useCallback(() => {
    setCreatorMode(true);
    setShowOverlay(true);
    document.documentElement.classList.add('creator-mode');
    const t = setTimeout(() => setShowOverlay(false), 2800);
    return () => clearTimeout(t);
  }, []);

  const deactivate = useCallback(() => {
    setCreatorMode(false);
    document.documentElement.classList.remove('creator-mode');
  }, []);

  useEffect(() => () => document.documentElement.classList.remove('creator-mode'), []);

  return (
    <CreatorModeContext.Provider value={{ creatorMode, activate, deactivate }}>
      {children}
      <AnimatePresence>
        {showOverlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none"
          >
            <div className="absolute inset-0 bg-amber-500/10 backdrop-blur-sm" />
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.15, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 200 }}
              className="relative text-center px-6"
            >
              <motion.h2
                className="text-3xl sm:text-5xl font-bold tracking-[0.2em] text-amber-400"
                style={{ textShadow: '0 0 30px rgba(251, 191, 36, 0.7)' }}
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ duration: 1, repeat: 2 }}
              >
                CREATOR MODE ACTIVATED
              </motion.h2>
              <motion.p
                className="mt-5 text-sm font-mono text-amber-300/90 tracking-widest"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                Commander: Taiwo Adeeyo — Full Access Granted
              </motion.p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </CreatorModeContext.Provider>
  );
}

export function useCreatorMode() {
  return useContext(CreatorModeContext);
}
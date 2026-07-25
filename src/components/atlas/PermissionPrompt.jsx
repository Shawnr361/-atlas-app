import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe, ShieldCheck, Mic, Camera, Maximize, X, Printer,
  ArrowLeft, ArrowRight, ScrollText, MapPin, Monitor, Wifi,
} from 'lucide-react';

const ACTION_ICONS = {
  request_mic: Mic,
  request_camera: Camera,
  request_location: MapPin,
  request_net_access: Wifi,
  fullscreen: Maximize,
  exit_fullscreen: Maximize,
  close_tab: X,
  new_tab: Globe,
  go_back: ArrowLeft,
  go_forward: ArrowRight,
  print: Printer,
  scroll: ScrollText,
};

export default function PermissionPrompt({ request, onApprove, onDeny }) {
  if (!request) return null;

  const Icon = ACTION_ICONS[request.action] || Globe;
  const isDevicePermission = request.action?.startsWith('request_') && request.action !== 'request_net_access';
  const isNetAccess = request.action === 'request_net_access';

  return (
    <AnimatePresence>
      {request && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm px-4"
        >
          <motion.div
            initial={{ scale: 0.85, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.85, y: 20 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="glass-card rounded-2xl p-5 sm:p-6 border border-cyan-500/30 max-w-sm w-full pointer-events-auto"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-cyan-500/15 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-cyan-400" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-mono text-cyan-400 tracking-wide uppercase">Permission Request</p>
                <p className="text-[10px] text-slate-400">
                  {isNetAccess ? 'ATLAS needs internet access' : isDevicePermission ? 'ATLAS needs device access' : request.action ? 'ATLAS wants to control your browser' : 'ATLAS wants to take an action'}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-200 font-light mb-4 leading-relaxed">
              {request.description || `ATLAS wants to ${request.label || 'use your browser'}.`}
            </p>

            {request.url && (
              <p className="text-[10px] font-mono text-cyan-400/60 mb-5 break-all bg-slate-950/50 rounded-lg px-3 py-2 border border-cyan-500/10">
                {request.url}
              </p>
            )}

            <div className="flex gap-3">
              <button
                onClick={onDeny}
                className="flex-1 py-2.5 rounded-xl text-xs font-mono tracking-wider uppercase text-slate-400 border border-slate-600/40 hover:bg-slate-800/50 transition-colors active:scale-95"
              >
                Dismiss
              </button>
              <button
                onClick={onApprove}
                className="flex-1 py-2.5 rounded-xl text-xs font-mono tracking-wider uppercase text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors flex items-center justify-center gap-1.5 active:scale-95"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Allow
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { X, Check, Key } from 'lucide-react';
import { useAtlasSettings } from '@/lib/AtlasSettingsContext';
import { getVoiceDescription, hasNigerianVoice } from '@/lib/nigerianVoice';

const SETTING_OPTIONS = [
  { key: 'voiceType', label: 'Voice', values: ['female', 'male'], displayValues: ['FEMALE', 'MALE'] },
  { key: 'responseSpeed', label: 'Speed', values: ['slow', 'normal', 'fast'], displayValues: ['SLOW', 'NORMAL', 'FAST'] },
];

export default function SettingsPanel({ onClose, onConfirm }) {
  const mountRef = useRef(null);
  const { settings, updateSetting } = useAtlasSettings();
  const [pulseKey, setPulseKey] = useState(null);
  const [openRouterKey, setOpenRouterKey] = useState('');
  const [keySaved, setKeySaved] = useState(false);

  // Load existing key on mount
  useEffect(() => {
    const saved = localStorage.getItem('atlas_openrouter_key');
    if (saved) setOpenRouterKey(saved);
  }, []);

  // === Three.js particle background — particles converge into panel formation ===
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
    camera.position.set(0, 0, 5);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    // Particles — start scattered, converge into grid panel
    const COUNT = 600;
    const startPositions = new Float32Array(COUNT * 3);
    const targetPositions = new Float32Array(COUNT * 3);
    const currentPositions = new Float32Array(COUNT * 3);
    const colors = new Float32Array(COUNT * 3);

    const COLS = 30;
    const ROWS = Math.ceil(COUNT / COLS);

    for (let i = 0; i < COUNT; i++) {
      // Scattered start
      const sr = 3 + Math.random() * 4;
      const stheta = Math.random() * Math.PI * 2;
      const sphi = Math.acos(2 * Math.random() - 1);
      startPositions[i * 3]     = sr * Math.sin(sphi) * Math.cos(stheta);
      startPositions[i * 3 + 1] = sr * Math.sin(sphi) * Math.sin(stheta);
      startPositions[i * 3 + 2] = sr * Math.cos(sphi);

      // Grid target
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      targetPositions[i * 3]     = (col - COLS / 2) * 0.13;
      targetPositions[i * 3 + 1] = (row - ROWS / 2) * 0.13;
      targetPositions[i * 3 + 2] = 0;

      // Cyan/purple color mix
      const isPurple = Math.random() > 0.65;
      colors[i * 3]     = isPurple ? 0.55 : 0.02;
      colors[i * 3 + 1] = isPurple ? 0.36 : 0.71;
      colors[i * 3 + 2] = isPurple ? 0.96 : 0.83;

      // Init current = start
      currentPositions[i * 3]     = startPositions[i * 3];
      currentPositions[i * 3 + 1] = startPositions[i * 3 + 1];
      currentPositions[i * 3 + 2] = startPositions[i * 3 + 2];
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(currentPositions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.035,
      transparent: true,
      opacity: 0.55,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geo, mat);
    scene.add(points);

    // Ambient glow rings
    const ringGeo = new THREE.RingGeometry(1.8, 1.82, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.12, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    scene.add(ring);

    // Mouse reactivity
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMouseMove = (e) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 0.3;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 0.3;
    };
    window.addEventListener('mousemove', onMouseMove);

    const onResize = () => {
      const nw = mount.clientWidth || window.innerWidth;
      const nh = mount.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let rafId;
    const posAttr = geo.attributes.position;

    const animate = () => {
      const t = clock.getElapsedTime();
      const converge = Math.min(1, t / 1.5);
      const ease = 1 - Math.pow(1 - converge, 3);

      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      for (let i = 0; i < COUNT; i++) {
        const i3 = i * 3;
        const sx = startPositions[i3];
        const sy = startPositions[i3 + 1];
        const sz = startPositions[i3 + 2];
        const tx = targetPositions[i3];
        const ty = targetPositions[i3 + 1];
        const floatX = Math.sin(t * 0.5 + i * 0.1) * 0.02 * converge;
        const floatY = Math.cos(t * 0.4 + i * 0.1) * 0.02 * converge;

        posAttr.array[i3]     = sx + (tx + floatX - sx) * ease;
        posAttr.array[i3 + 1] = sy + (ty + floatY - sy) * ease;
        posAttr.array[i3 + 2] = sz + (0 - sz) * ease;
      }
      posAttr.needsUpdate = true;

      points.rotation.y = mouse.x * 0.5;
      points.rotation.x = mouse.y * 0.3;
      ring.rotation.z = t * 0.1;
      ring.rotation.x = Math.PI / 2 + Math.sin(t * 0.3) * 0.1;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      geo.dispose();
      mat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleOptionClick = (option) => {
    const currentIdx = option.values.indexOf(settings[option.key]);
    const nextIdx = (currentIdx + 1) % option.values.length;
    const nextValue = option.values[nextIdx];
    updateSetting(option.key, nextValue);
    setPulseKey(option.key);
    const valueStr = typeof nextValue === 'boolean'
      ? (nextValue ? 'ON' : 'OFF')
      : String(nextValue).toUpperCase();
    onConfirm(`${option.label} set to ${valueStr}.`);
    setTimeout(() => setPulseKey(null), 700);
  };

  const handleSaveKey = () => {
    if (openRouterKey.trim()) {
      localStorage.setItem('atlas_openrouter_key', openRouterKey.trim());
      setKeySaved(true);
      onConfirm('OpenRouter key saved. ATLAS is now powered by your own fuel.');
      setTimeout(() => setKeySaved(false), 2000);
    }
  };

  const getDisplayValue = (option) => {
    const val = settings[option.key];
    if (typeof val === 'boolean') return val ? 'ON' : 'OFF';
    if (option.displayValues) {
      const idx = option.values.indexOf(val);
      return option.displayValues[idx] || String(val).toUpperCase();
    }
    return String(val).toUpperCase();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center pointer-events-auto"
      style={{ background: 'rgba(15, 23, 42, 0.9)', backdropFilter: 'blur(8px)' }}
    >
      {/* 3D particle background — particles converging into panel */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Close button — absolute top right, z-50 to be above everything */}
      <button
        onClick={onClose}
        className="fixed top-4 right-4 z-50 p-3 rounded-full glass-card text-slate-300 hover:text-white border border-cyan-500/30 hover:border-cyan-400/50 transition-all hover:scale-110 shadow-lg"
        aria-label="Close settings"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Title */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="z-10 mb-6 text-center"
      >
        <h2 className="text-lg font-mono text-cyan-400 tracking-[0.3em] uppercase glow-text">ATLAS</h2>
        <p className="text-[10px] font-mono text-cyan-400/50 tracking-[0.3em] uppercase mt-1">Settings · Tap or speak to change</p>
      </motion.div>

      {/* Option cards — Voice and Speed */}
      <div className="z-10 flex gap-4 max-w-md w-[85%] mb-6">
        {SETTING_OPTIONS.map((option, i) => (
          <motion.button
            key={option.key}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{
              opacity: 1,
              scale: pulseKey === option.key ? [1, 1.08, 1] : 1,
            }}
            transition={{ delay: 0.3 + i * 0.1, duration: pulseKey === option.key ? 0.4 : 0.3 }}
            onClick={() => handleOptionClick(option)}
            className={`glass-card rounded-2xl px-5 py-4 border transition-all text-center cursor-pointer flex-1 ${
              pulseKey === option.key
                ? 'border-cyan-400/60 shadow-[0_0_30px_rgba(6,182,212,0.3)]'
                : 'border-cyan-500/20 hover:border-cyan-500/40'
            }`}
          >
            <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-2">{option.label}</p>
            <p className="text-sm font-mono text-cyan-300 font-bold tracking-wider">{getDisplayValue(option)}</p>
            <div className="flex items-center justify-center gap-1 mt-2">
              {pulseKey === option.key && <Check className="w-3 h-3 text-cyan-400" />}
              <span className="text-[7px] font-mono text-slate-600 uppercase tracking-wider">Tap to cycle</span>
            </div>
          </motion.button>
        ))}
      </div>

      {/* API Keys section — NEW */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="z-10 mb-6 glass-card rounded-2xl px-5 py-4 border border-cyan-500/20 max-w-md w-[85%]"
      >
        <div className="flex items-center gap-2 mb-3">
          <Key className="w-4 h-4 text-cyan-400" />
          <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wider">API Keys</p>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-mono text-slate-400 block mb-1.5">OpenRouter Key</label>
            <div className="flex gap-2">
              <input
                type="password"
                value={openRouterKey}
                onChange={(e) => setOpenRouterKey(e.target.value)}
                placeholder="sk-or-..."
                className="flex-1 bg-slate-800/60 border border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none font-mono"
              />
              <button
                onClick={handleSaveKey}
                className="px-3 py-2 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-lg text-xs font-mono hover:bg-cyan-500/30 transition-colors"
              >
                Save
              </button>
            </div>
            {keySaved && (
              <p className="text-[9px] font-mono text-emerald-400 mt-1 flex items-center gap-1">
                <Check className="w-3 h-3" /> Key saved successfully
              </p>
            )}
          </div>
        </div>
      </motion.div>

      {/* About section — app info */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="z-10 glass-card rounded-2xl px-6 py-5 border border-cyan-500/15 max-w-md w-[85%]"
      >
        <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-3 text-center">About</p>
        <div className="space-y-2 text-center">
          <p className="text-base font-mono text-cyan-300 font-bold tracking-[0.2em]">ATLAS</p>
          <p className="text-[10px] font-mono text-slate-400 tracking-wider">Version 1.0.0</p>
          <p className="text-xs text-slate-400 font-light leading-relaxed max-w-xs mx-auto mt-2">
            An adaptive AI companion that learns, grows, and evolves with you — your sharp companion for insight, action, and discovery.
          </p>
          <div className="mt-3 pt-3 border-t border-slate-700/30">
            <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-1">Voice Engine</p>
            <p className="text-[10px] font-mono text-cyan-300/80">{getVoiceDescription()}</p>
            <p className="text-[9px] text-slate-600 mt-1">
              {hasNigerianVoice()
                ? 'Native Nigerian voice active'
                : 'Best available voice — Nigerian voice loads when browser provides one'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Voice command hint */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.4 }}
        transition={{ delay: 0.8 }}
        className="z-10 mt-6 text-[9px] font-mono text-slate-500 text-center max-w-sm"
      >
        Voice: "select female voice" · "switch to male" · "close settings"
      </motion.p>
    </motion.div>
  );
}

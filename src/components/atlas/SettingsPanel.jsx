import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { X, Check, Key, AlertTriangle, Activity } from 'lucide-react';
import { useAtlasSettings } from '@/lib/AtlasSettingsContext';
import { getVoiceDescription, hasNigerianVoice } from '@/lib/nigerianVoice';
import { pingConnection } from '@/lib/atlasBrain';

const SETTING_OPTIONS = [
  { key: 'voiceType', label: 'Voice', values: ['female', 'male'], displayValues: ['FEMALE', 'MALE'] },
  { key: 'responseSpeed', label: 'Speed', values: ['slow', 'normal', 'fast'], displayValues: ['SLOW', 'NORMAL', 'FAST'] },
];
const KEY_KEY = 'atlas_openrouter_key';
const MODEL_KEY = 'atlas_openrouter_model';
const clean = (v) => String(v ?? '').replace(/[^\x20-\x7E]/g, '').trim();

export default function SettingsPanel({ onClose, onConfirm }) {
  const mountRef = useRef(null);
  const { settings, updateSetting } = useAtlasSettings();
  const [pulseKey, setPulseKey] = useState(null);
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [test, setTest] = useState({ state: 'idle' }); // idle | testing | done

  useEffect(() => {
    setApiKey(localStorage.getItem(KEY_KEY) || '');
    setModel(localStorage.getItem(MODEL_KEY) || '');
  }, []);

  const hasKey = apiKey.trim().length > 0;
  const hiddenChars = clean(apiKey) !== apiKey.trim();
  const live = test.state === 'done' && test.ok;

  const runTest = async () => {
    setTest({ state: 'testing' });
    try {
      const r = await pingConnection();
      setTest({ state: 'done', ok: r.ok, model: r.model, detail: r.detail });
    } catch (e) {
      setTest({ state: 'done', ok: false, model: '', detail: String((e && e.message) || e) });
    }
  };

  // Auto-test once on open if a key is saved — the live green light, no tap needed.
  useEffect(() => {
    if ((localStorage.getItem(KEY_KEY) || '').trim()) runTest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // === Three.js particle background (unchanged) ===
  useEffect(() => {
    const mount = mountRef.current; if (!mount) return;
    const w = mount.clientWidth || window.innerWidth, h = mount.clientHeight || window.innerHeight;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100); camera.position.set(0, 0, 5);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); mount.appendChild(renderer.domElement);
    const COUNT = 600, COLS = 30, ROWS = Math.ceil(COUNT / COLS);
    const sp = new Float32Array(COUNT * 3), tp = new Float32Array(COUNT * 3), cp = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const sr = 3 + Math.random() * 4, sth = Math.random() * Math.PI * 2, sph = Math.acos(2 * Math.random() - 1);
      sp[i*3] = sr*Math.sin(sph)*Math.cos(sth); sp[i*3+1] = sr*Math.sin(sph)*Math.sin(sth); sp[i*3+2] = sr*Math.cos(sph);
      const c = i % COLS, r = Math.floor(i / COLS);
      tp[i*3] = (c - COLS/2)*0.13; tp[i*3+1] = (r - ROWS/2)*0.13; tp[i*3+2] = 0;
      const pur = Math.random() > 0.65; col[i*3] = pur?0.55:0.02; col[i*3+1] = pur?0.36:0.71; col[i*3+2] = pur?0.96:0.83;
      cp[i*3]=sp[i*3]; cp[i*3+1]=sp[i*3+1]; cp[i*3+2]=sp[i*3+2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.035, transparent: true, opacity: 0.55, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(geo, mat); scene.add(pts);
    const rg = new THREE.RingGeometry(1.8, 1.82, 64);
    const rm = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.12, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(rg, rm); scene.add(ring);
    const mouse = { x:0,y:0,tx:0,ty:0 };
    const mm = (e) => { mouse.tx = (e.clientX/window.innerWidth-0.5)*0.3; mouse.ty = (e.clientY/window.innerHeight-0.5)*0.3; };
    window.addEventListener('mousemove', mm);
    const onR = () => { const nw = mount.clientWidth||window.innerWidth, nh = mount.clientHeight||window.innerHeight; camera.aspect=nw/nh; camera.updateProjectionMatrix(); renderer.setSize(nw,nh); };
    window.addEventListener('resize', onR);
    const clock = new THREE.Clock(); let raf; const pa = geo.attributes.position;
    const animate = () => {
      const t = clock.getElapsedTime(); const conv = Math.min(1, t/1.5); const ease = 1-Math.pow(1-conv,3);
      mouse.x += (mouse.tx-mouse.x)*0.05; mouse.y += (mouse.ty-mouse.y)*0.05;
      for (let i=0;i<COUNT;i++){ const i3=i*3; const fx=Math.sin(t*0.5+i*0.1)*0.02*conv, fy=Math.cos(t*0.4+i*0.1)*0.02*conv;
        pa.array[i3]=sp[i3]+(tp[i3]+fx-sp[i3])*ease; pa.array[i3+1]=sp[i3+1]+(tp[i3+1]+fy-sp[i3+1])*ease; pa.array[i3+2]=sp[i3+2]+(0-sp[i3+2])*ease; }
      pa.needsUpdate=true; pts.rotation.y=mouse.x*0.5; pts.rotation.x=mouse.y*0.3; ring.rotation.z=t*0.1; ring.rotation.x=Math.PI/2+Math.sin(t*0.3)*0.1;
      renderer.render(scene,camera); raf=requestAnimationFrame(animate);
    }; animate();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('mousemove',mm); window.removeEventListener('resize',onR); geo.dispose(); mat.dispose(); rg.dispose(); rm.dispose(); renderer.dispose(); if (renderer.domElement.parentNode===mount) mount.removeChild(renderer.domElement); };
  }, []);

  const handleOptionClick = (option) => {
    const i = option.values.indexOf(settings[option.key]); const nv = option.values[(i+1)%option.values.length];
    updateSetting(option.key, nv); setPulseKey(option.key);
    onConfirm(`${option.label} set to ${String(nv).toUpperCase()}.`); setTimeout(() => setPulseKey(null), 700);
  };

  const handleSave = () => {
    const k = clean(apiKey);
    localStorage.setItem(KEY_KEY, k);
    localStorage.setItem(MODEL_KEY, model.trim());
    setApiKey(k); setSaved(true); setDirty(false);
    onConfirm(k ? 'Connection saved. ATLAS is on your own fuel.' : 'Key cleared.');
    setTimeout(() => setSaved(false), 2200);
    if (k) runTest(); // re-verify live right after saving
  };

  const getDisplayValue = (o) => { const v = settings[o.key]; if (o.displayValues) { const i = o.values.indexOf(v); return o.displayValues[i] || String(v).toUpperCase(); } return String(v).toUpperCase(); };

  const dotColor = live ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]' : hasKey ? 'bg-emerald-400/50' : 'bg-amber-400/70 shadow-[0_0_8px_#fbbf24]';
  const dotLabel = live ? 'LIVE' : hasKey ? 'KEY SAVED' : 'NO KEY';
  const dotText = live ? 'text-emerald-300' : hasKey ? 'text-emerald-300/70' : 'text-amber-300/80';

  return (
    <>
      <button onClick={onClose} className="fixed top-4 right-4 z-[100] p-3 rounded-full bg-slate-900/90 text-white hover:text-cyan-300 border border-cyan-500/50 hover:border-cyan-400 transition-all hover:scale-110 shadow-2xl" aria-label="Close settings" style={{ pointerEvents: 'auto' }}>
        <X className="w-5 h-5" />
      </button>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} className="fixed inset-0 z-40 flex flex-col items-center justify-start overflow-y-auto pointer-events-auto" style={{ background: 'rgba(8,12,18,0.92)', backdropFilter: 'blur(8px)' }}>
        <div ref={mountRef} className="fixed inset-0 z-0" />

        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="z-10 mt-14 mb-5 text-center">
          <h2 className="text-lg font-mono text-cyan-300 tracking-[0.35em] uppercase">ATLAS</h2>
          <p className="text-[10px] font-mono text-cyan-400/50 tracking-[0.3em] uppercase mt-1">Control · tap or speak to change</p>
        </motion.div>

        {/* Connection card */}
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="z-10 mb-5 w-[88%] max-w-md rounded-2xl border border-cyan-500/20 bg-slate-900/40 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-cyan-300" />
              <p className="text-[10px] font-mono text-slate-300 uppercase tracking-[0.25em]">Connection</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full animate-pulse ${dotColor}`} />
              <span className={`text-[9px] font-mono uppercase tracking-widest ${dotText}`}>{dotLabel}</span>
            </div>
          </div>

          <label className="text-[9px] font-mono text-slate-500 uppercase tracking-widest block mb-1.5">OR_API_KEY</label>
          <input type="password" value={apiKey} onChange={(e) => { setApiKey(e.target.value); setDirty(true); }} placeholder="sk-or-v1-..." className="w-full bg-slate-800/60 border border-slate-700/60 rounded-lg px-3 py-2.5 text-xs text-slate-100 placeholder-slate-600 focus:border-cyan-500/60 focus:outline-none font-mono" />
          {hiddenChars && (
            <p className="text-[9px] font-mono text-amber-300/90 mt-1.5 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> your key contained hidden characters — they'll be cleaned on Save.</p>
          )}

          <label className="text-[9px] font-mono text-slate-500 uppercase tracking-widest block mb-1.5 mt-4">OR_MODEL</label>
          <input type="text" value={model} onChange={(e) => { setModel(e.target.value); setDirty(true); }} placeholder="openai/gpt-4o-mini" className="w-full bg-slate-800/60 border border-slate-700/60 rounded-lg px-3 py-2.5 text-xs text-slate-100 placeholder-slate-600 focus:border-cyan-500/60 focus:outline-none font-mono" />
          <p className="text-[9px] font-mono text-slate-600 mt-1.5 leading-relaxed">Type the exact model your key can use. Free-tier? paste one: <span className="text-cyan-300/70">deepseek/deepseek-chat-v3-0324:free</span> · <span className="text-cyan-300/70">google/gemini-2.0-flash-exp:free</span></p>

          <div className="mt-4 flex gap-2">
            <button onClick={handleSave} className={`flex-1 py-2.5 rounded-lg text-xs font-mono tracking-widest uppercase border transition-all ${saved ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/25'}`}>
              {saved ? <span className="inline-flex items-center justify-center gap-1.5"><Check className="w-3.5 h-3.5" /> Saved</span> : 'Save'}
            </button>
            <button onClick={runTest} disabled={test.state === 'testing'} className="flex-1 py-2.5 rounded-lg text-xs font-mono tracking-widest uppercase border border-slate-600/50 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 transition-all disabled:opacity-50 inline-flex items-center justify-center gap-1.5">
              <Activity className="w-3.5 h-3.5" /> {test.state === 'testing' ? 'Testing…' : 'Test'}
            </button>
          </div>

          {/* The live green light */}
          <div className="mt-3 min-h-[18px]">
            {test.state === 'testing' && (
              <p className="text-[9px] font-mono text-cyan-300/80 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" /> pinging OpenRouter…</p>
            )}
            {test.state === 'done' && test.ok && (
              <p className="text-[9px] font-mono text-emerald-300 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" /> CONNECTED · {test.model} answered</p>
            )}
            {test.state === 'done' && !test.ok && (
              <p className="text-[9px] font-mono text-rose-300/90 flex items-start gap-1.5 leading-relaxed"><AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" /> NOT WORKING · {test.detail}</p>
            )}
          </div>
        </motion.div>

        {/* Voice + Speed */}
        <div className="z-10 flex gap-4 w-[88%] max-w-md mb-5">
          {SETTING_OPTIONS.map((o, i) => (
            <motion.button key={o.key} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: pulseKey === o.key ? [1,1.08,1] : 1 }} transition={{ delay: 0.35 + i*0.08, duration: pulseKey === o.key ? 0.4 : 0.3 }} onClick={() => handleOptionClick(o)} className={`rounded-2xl px-5 py-4 border text-center cursor-pointer flex-1 bg-slate-900/40 ${pulseKey === o.key ? 'border-cyan-400/60 shadow-[0_0_30px_rgba(6,182,212,0.3)]' : 'border-cyan-500/20 hover:border-cyan-500/40'}`}>
              <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-2">{o.label}</p>
              <p className="text-sm font-mono text-cyan-300 font-bold tracking-wider">{getDisplayValue(o)}</p>
              <div className="flex items-center justify-center gap-1 mt-2">{pulseKey === o.key && <Check className="w-3 h-3 text-cyan-400" />}<span className="text-[7px] font-mono text-slate-600 uppercase tracking-wider">tap to cycle</span></div>
            </motion.button>
          ))}
        </div>

        {/* About */}
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="z-10 mb-8 w-[88%] max-w-md rounded-2xl border border-cyan-500/15 bg-slate-900/40 px-6 py-5 text-center">
          <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-3">About</p>
          <p className="text-base font-mono text-cyan-300 font-bold tracking-[0.2em]">ATLAS</p>
          <p className="text-[10px] font-mono text-slate-400 tracking-wider">Version 1.0.0 · owned build</p>
          <p className="text-xs text-slate-400 font-light leading-relaxed max-w-xs mx-auto mt-2">An adaptive AI companion that learns, grows, and evolves with you — running on your own key, your own shelf.</p>
          <div className="mt-3 pt-3 border-t border-slate-700/30">
            <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wider mb-1">Voice Engine</p>
            <p className="text-[10px] font-mono text-cyan-300/80">{getVoiceDescription()}</p>
          </div>
        </motion.div>
      </motion.div>
    </>
  );
}

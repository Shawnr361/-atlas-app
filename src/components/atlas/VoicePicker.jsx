import React, { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { listVoiceChoices, chosenVoiceId, setVoiceChoice, applyNigerianVoice, getVoiceDescription } from '@/lib/nigerianVoice';

// Lets Tee pick which of the phone's voices Atlas uses, and hear it first.
export default function VoicePicker({ voiceType = 'female' }) {
  const [voices, setVoices] = useState(() => listVoiceChoices());
  const [choice, setChoice] = useState(() => chosenVoiceId());

  useEffect(() => {
    if (voices.length) return undefined;
    const t = setInterval(() => { const v = listVoiceChoices(); if (v.length) { setVoices(v); clearInterval(t); } }, 500);
    return () => clearInterval(t);
  }, [voices.length]);

  const shown = voiceType === 'male' ? voices : voices.filter((v) => v.gender !== 'male');

  const choose = (id) => { setChoice(id); setVoiceChoice(id); };
  const hear = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance("Hello Tee, na Atlas be this. How your day dey go? I dey here for you anytime.");
    applyNigerianVoice(u, voiceType);
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="z-10 mb-6 w-[88%] max-w-md rounded-2xl border border-cyan-500/15 bg-slate-900/40 px-5 py-4" onPointerDown={(e) => e.stopPropagation()}>
      <p className="text-[9px] font-mono text-slate-500 uppercase tracking-widest mb-2">Atlas's voice</p>
      <div className="flex gap-2">
        <select
          value={choice}
          onChange={(e) => choose(e.target.value)}
          className="flex-1 min-w-0 bg-slate-950/70 border border-cyan-500/20 rounded-lg px-2 py-2 text-[11px] text-cyan-100"
        >
          <option value="">Automatic (Nigerian {voiceType} if the phone has one)</option>
          {shown.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nigerian ? '🇳🇬 ' : ''}{v.name} · {v.lang}{v.gender === 'female' ? ' · female' : v.gender === 'male' ? ' · male' : ''}
            </option>
          ))}
        </select>
        <button onClick={hear} className="px-3 rounded-lg border border-cyan-500/30 bg-cyan-500/15 text-cyan-300 text-[10px] font-mono uppercase tracking-wider inline-flex items-center gap-1">
          <Volume2 className="w-3.5 h-3.5" /> Hear
        </button>
      </div>
      <p className="text-[10px] text-slate-400 mt-2">Now using: {getVoiceDescription(voiceType)}</p>
      {!voices.some((v) => v.nigerian) && voices.length > 0 && (
        <p className="text-[10px] text-slate-500 mt-1">This phone has no Nigerian English voice installed. On Android you may be able to add one in Settings → Text-to-speech → Google → Install voice data → English (Nigeria).</p>
      )}
    </div>
  );
}

import React, { useMemo, useEffect, useRef } from 'react';

// Shows ATLAS's whole reply at once. While it is being read aloud, the word
// being spoken is lit up and the words still to come are a little dimmer,
// but nothing is hidden: the full script is always on screen.
export default function ProgressiveText({ text, spokenCharIndex, isSpeaking }) {
  const currentRef = useRef(null);

  const words = useMemo(() => {
    if (!text) return [];
    const result = [];
    let pos = 0;
    text.split(/(\s+)/).forEach((token) => {
      if (token.trim()) result.push({ text: token, start: pos, end: pos + token.length });
      pos += token.length;
    });
    return result;
  }, [text]);

  let currentIdx = -1;
  if (isSpeaking && words.length) {
    currentIdx = words.findIndex((w) => spokenCharIndex >= w.start && spokenCharIndex < w.end);
    if (currentIdx === -1) {
      // Between words: light the last word already passed
      for (let i = words.length - 1; i >= 0; i--) {
        if (words[i].start <= spokenCharIndex) { currentIdx = i; break; }
      }
      if (currentIdx === -1) currentIdx = 0;
    }
  }

  // Keep the spoken word in view when the reply is long enough to scroll
  useEffect(() => {
    const el = currentRef.current;
    if (currentIdx < 0 || !el) return;
    // Scroll only the reply box, never the page behind it
    const box = el.closest('.cinematic-caption');
    if (!box) return;
    const top = el.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 24) {
      box.scrollTop = Math.max(0, top - box.clientHeight / 3);
    }
  }, [currentIdx]);

  const glow = { textShadow: '0 0 15px rgba(6, 182, 212, 0.4), 0 0 30px rgba(6, 182, 212, 0.15)' };

  if (!isSpeaking || words.length === 0) {
    return (
      <p className="text-sm text-cyan-100 leading-relaxed text-left font-light whitespace-pre-wrap" style={glow}>
        {text}
      </p>
    );
  }

  return (
    <p className="text-sm leading-relaxed text-left font-light">
      {words.map((word, i) => {
        const isCurrent = i === currentIdx;
        const cls = isCurrent
          ? 'text-white'
          : i < currentIdx ? 'text-cyan-100' : 'text-slate-300/60';
        return (
          <span
            key={word.start}
            ref={isCurrent ? currentRef : null}
            className={`${cls} transition-colors duration-150`}
            style={isCurrent ? { textShadow: '0 0 12px rgba(6, 182, 212, 0.8)' } : {}}
          >
            {word.text}{' '}
          </span>
        );
      })}
    </p>
  );
}

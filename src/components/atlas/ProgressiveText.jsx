import React, { useMemo } from 'react';

const MAX_VISIBLE_WORDS = 12;

export default function ProgressiveText({ text, spokenCharIndex, isSpeaking }) {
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

  if (!isSpeaking || words.length === 0) {
    return (
      <p className="text-sm text-cyan-100 leading-relaxed text-center font-light"
         style={{ textShadow: '0 0 15px rgba(6, 182, 212, 0.4), 0 0 30px rgba(6, 182, 212, 0.15)' }}>
        {text}
      </p>
    );
  }

  let currentIdx = words.findIndex((w) => spokenCharIndex >= w.start && spokenCharIndex < w.end);
  if (currentIdx === -1) currentIdx = 0;

  const startIdx = Math.max(0, currentIdx - MAX_VISIBLE_WORDS + 1);
  const visible = words.slice(startIdx, currentIdx + 1);

  return (
    <p className="text-sm leading-relaxed text-center font-light">
      {visible.map((word, i) => {
        const isCurrent = (startIdx + i) === currentIdx;
        // Use word.start as key — stable regardless of slice position,
        // prevents React reconciliation glitches during speech
        return (
          <span key={word.start} className={isCurrent ? 'text-cyan-100' : 'text-slate-300/70'}
                style={isCurrent ? { textShadow: '0 0 12px rgba(6, 182, 212, 0.6)' } : {}}>
            {word.text}{' '}
          </span>
        );
      })}
    </p>
  );
}
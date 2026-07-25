// ============================================================
// NIGERIAN VOICE ENGINE — Finds and uses native Nigerian
// English voices from the browser's speechSynthesis API.
// Falls back gracefully: en-NG → en-GB → default.
// Tunes pitch/rate for a warm, natural, non-robotic sound.
// ============================================================

let cachedVoices = [];
let voicesLoaded = false;
let preferredVoice = null;

// Load voices — browser API is async, voices may not be ready on first call
export function initVoices() {
  if (!('speechSynthesis' in window)) return;

  const load = () => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      cachedVoices = voices;
      voicesLoaded = true;
      preferredVoice = pickNigerianVoice(voices);
    }
  };

  load();
  // Chrome fires voiceschanged event
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = load;
  }
}

function pickNigerianVoice(voices) {
  if (!voices || voices.length === 0) return null;

  // Priority 1: Nigerian English voices (en-NG, en-NGA)
  const nigerian = voices.find(v =>
    v.lang === 'en-NG' || v.lang === 'en-NGA' ||
    v.name?.toLowerCase().includes('nigeria') ||
    v.name?.toLowerCase().includes('nigerian')
  );
  if (nigerian) return nigerian;

  // Priority 2: Any African English voice
  const african = voices.find(v =>
    v.lang?.startsWith('en') && v.lang?.length >= 5 &&
    ['GH', 'KE', 'ZA', 'NG'].includes(v.lang.slice(3, 5))
  );
  if (african) return african;

  // Priority 3: British English (closer to Nigerian English than American)
  const british = voices.find(v => v.lang === 'en-GB');
  if (british) return british;

  // Priority 4: Google UK English (often higher quality)
  const googleUK = voices.find(v =>
    v.lang === 'en-GB' && v.name?.toLowerCase().includes('google')
  );
  if (googleUK) return googleUK;

  return null;
}

export function getPreferredVoice() {
  if (!preferredVoice && cachedVoices.length > 0) {
    preferredVoice = pickNigerianVoice(cachedVoices);
  }
  return preferredVoice;
}

export function getAllVoices() {
  return cachedVoices;
}

// Apply Nigerian-optimized voice settings to an utterance
export function applyNigerianVoice(utterance, voiceType = 'female') {
  const voice = getPreferredVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }

  // Tune pitch and rate for a warm, natural Nigerian sound
  // Nigerian English tends to be melodic with natural intonation
  if (voiceType === 'male') {
    // Warm, resonant male voice — not too deep (avoids robot effect)
    utterance.pitch = 0.85;
    utterance.rate = 0.95;
  } else {
    // Warm, expressive female voice — natural pitch, not squeaky
    utterance.pitch = 1.1;
    utterance.rate = 1.0;
  }

  // Slight volume boost for clarity
  utterance.volume = 1.0;

  return utterance;
}

// Check if a Nigerian voice is available
export function hasNigerianVoice() {
  return getPreferredVoice()?.lang?.startsWith('en-NG') ||
    getPreferredVoice()?.name?.toLowerCase().includes('nigeria');
}

// Get a user-friendly description of the current voice
export function getVoiceDescription() {
  const voice = getPreferredVoice();
  if (!voice) return 'Default system voice';
  if (voice.lang?.startsWith('en-NG') || voice.name?.toLowerCase().includes('nigeria')) {
    return `Nigerian English — ${voice.name}`;
  }
  if (voice.lang === 'en-GB') return `British English — ${voice.name}`;
  return `${voice.lang} — ${voice.name}`;
}
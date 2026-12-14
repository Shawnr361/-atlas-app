// ============================================================
// NIGERIAN VOICE ENGINE — picks the phone's most natural voice for Atlas.
// Order: the voice Tee chose in Settings → a Nigerian English (en-NG) voice
// of the right gender → other African English → British → any English.
// Phones don't say a voice's gender, so it is guessed from the voice's name.
// ============================================================

const CHOICE_KEY = 'atlas_voice_uri';
let cachedVoices = [];
let cache = { female: null, male: null };

const FEMALE = /\b(female|woman|ezinne|samantha|victoria|karen|moira|tessa|serena|fiona|susan|zira|hazel|libby|sonia|maisie|aria|jenny|michelle|emma|ava|allison|kate|amy|joanna|salli|kimberly|ivy|olivia|natasha|leah|asilia|imani|luna|sara|clara|catherine|veena|heera|neerja)\b/i;
const MALE = /\b(male|man|abeo|daniel|george|ryan|thomas|alex|fred|guy|arthur|oliver|david|mark|james|brian|eric|ralph|rishi|aaron|matthew|joey|justin|russell|william|chilemba|elimu|luke|prabhat)\b/i;

export function guessGender(v) {
  const n = `${v?.name || ''}`;
  if (FEMALE.test(n)) return 'female';
  if (MALE.test(n)) return 'male';
  return 'unknown';
}

const isNigerian = (v) => /^en[-_]NG/i.test(v.lang || '') || /nigeria/i.test(v.name || '');
const isAfrican = (v) => /^en[-_](NG|GH|KE|ZA|TZ)/i.test(v.lang || '');
const isEnglish = (v) => /^en/i.test(v.lang || '');
// Natural / online voices sound far less robotic than the old offline ones.
const quality = (v) => (/natural|neural|online|premium|enhanced/i.test(v.name || '') ? 2 : 0) + (/google/i.test(v.name || '') ? 1 : 0);

export function initVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const load = () => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) { cachedVoices = voices; cache = { female: null, male: null }; }
  };
  load();
  if (window.speechSynthesis.onvoiceschanged !== undefined) window.speechSynthesis.onvoiceschanged = load;
}

function pick(voices, gender = 'female') {
  if (!voices?.length) return null;
  const chosen = chosenVoiceId();
  if (chosen) {
    const v = voices.find((x) => x.voiceURI === chosen || x.name === chosen);
    if (v) return v;
  }
  const other = gender === 'female' ? 'male' : 'female';
  const best = (list) => list.slice().sort((a, b) => quality(b) - quality(a))[0] || null;
  const tiers = [isNigerian, isAfrican, (v) => /^en[-_]GB/i.test(v.lang || ''), isEnglish];
  for (const inTier of tiers) {
    const tier = voices.filter(inTier);
    const exact = best(tier.filter((v) => guessGender(v) === gender));
    if (exact) return exact;
    const maybe = best(tier.filter((v) => guessGender(v) !== other));
    if (maybe) return maybe;
  }
  return null;
}

export function getPreferredVoice(gender = 'female') {
  const g = gender === 'male' ? 'male' : 'female';
  if (!cache[g] && cachedVoices.length) cache[g] = pick(cachedVoices, g);
  return cache[g];
}

export function getAllVoices() { return cachedVoices; }

/** English voices for the Settings list: Nigerian first, then female, then by name. */
export function listVoiceChoices() {
  if (!cachedVoices.length) initVoices();
  return cachedVoices
    .filter(isEnglish)
    .map((v) => ({ id: v.voiceURI || v.name, name: v.name, lang: v.lang, gender: guessGender(v), nigerian: isNigerian(v) }))
    .sort((a, b) => (b.nigerian - a.nigerian) || ((b.gender === 'female') - (a.gender === 'female')) || a.name.localeCompare(b.name));
}

export function chosenVoiceId() { try { return localStorage.getItem(CHOICE_KEY) || ''; } catch { return ''; } }
export function setVoiceChoice(id) {
  try { id ? localStorage.setItem(CHOICE_KEY, id) : localStorage.removeItem(CHOICE_KEY); } catch {}
  cache = { female: null, male: null };
}

// Apply the voice and a natural, unhurried delivery to an utterance.
export function applyNigerianVoice(utterance, voiceType = 'female') {
  const voice = getPreferredVoice(voiceType);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = 'en-NG';
  }
  if (voiceType === 'male') {
    utterance.pitch = 0.9;
    utterance.rate = 0.96;
  } else {
    // A touch slower and only slightly raised: warm, not squeaky or rushed.
    utterance.pitch = 1.03;
    utterance.rate = 0.96;
  }
  utterance.volume = 1.0;
  return utterance;
}

/** Text tweaks so the phone says things the way a person would. */
export function speakable(text) {
  // Same length as the text on screen, so the word highlighting stays in step.
  return String(text || '').replace(/\bATLAS\b/g, 'Atlas');
}

export function hasNigerianVoice(voiceType = 'female') {
  const v = getPreferredVoice(voiceType);
  return !!v && isNigerian(v);
}

export function getVoiceDescription(voiceType = 'female') {
  const voice = getPreferredVoice(voiceType);
  if (!voice) return 'Default system voice';
  if (isNigerian(voice)) return `Nigerian English — ${voice.name}`;
  if (/^en[-_]GB/i.test(voice.lang || '')) return `British English — ${voice.name}`;
  return `${voice.lang} — ${voice.name}`;
}

/**
 * Orb Shape Context — environmental and conversational influence on the orb's
 * continuous ambient morphing. Combines Lagos weather (Open-Meteo), time of day,
 * and inferred conversational mood to guide which shape the orb drifts toward next.
 *
 * This is SEPARATE from the simulation/swarm system (simEngine) — it only affects
 * the orb's own core geometry (ThreeOrb's crystalline shape displacement).
 */

// === Open-Meteo WMO weather codes → condition string ===
const WEATHER_CONDITIONS = {
  0: 'clear', 1: 'clear', 2: 'cloudy', 3: 'cloudy',
  45: 'fog', 48: 'fog',
  51: 'drizzle', 53: 'drizzle', 55: 'drizzle',
  56: 'drizzle', 57: 'drizzle',
  61: 'rain', 63: 'rain', 65: 'rain',
  66: 'rain', 67: 'rain',
  71: 'snow', 73: 'snow', 75: 'snow', 77: 'snow',
  80: 'rain', 81: 'rain', 82: 'rain',
  85: 'snow', 86: 'snow',
  95: 'thunderstorm', 96: 'thunderstorm', 99: 'thunderstorm',
};

// === Condition → shape category preference ===
const WEATHER_CATEGORIES = {
  clear: 'energetic',
  cloudy: 'structured',
  fog: 'calm',
  drizzle: 'calm',
  rain: 'flowing',
  snow: 'calm',
  thunderstorm: 'complex',
};

// === Time of day → shape category preference ===
const TIME_CATEGORIES = {
  morning: 'energetic',
  afternoon: 'structured',
  evening: 'flowing',
  night: 'complex',
};

// === Mood → shape category preference ===
const MOOD_CATEGORIES = {
  intense: 'complex',
  joyful: 'energetic',
  calm: 'calm',
  contemplative: 'structured',
  creative: 'flowing',
  neutral: 'flowing',
};

// === Shape library — indices must match GLSL shapeDisp() in ThreeOrb.jsx ===
export const NUM_SHAPES = 20;

export const SHAPE_SETS = {
  calm: [0, 5, 15, 18],
  energetic: [3, 8, 14, 16],
  flowing: [4, 7, 15, 17],
  structured: [1, 2, 6, 9, 11],
  complex: [10, 12, 13, 19],
  organic: [15, 17, 18, 19],
};

/**
 * Infers conversational mood from the user's query text.
 * Returns one of: intense, joyful, calm, contemplative, creative, neutral.
 */
export function inferMood(text) {
  if (!text) return 'neutral';
  const t = text.toLowerCase();
  if (/\b(urgent|critical|emergency|danger|alert|warning|fail|error|crash|broken|problem|issue|wrong)\b/.test(t)) return 'intense';
  if (/\b(happy|excited|great|awesome|love|amazing|wonderful|celebrate|win|good|fantastic|brilliant)\b/.test(t)) return 'joyful';
  if (/\b(sad|down|tired|slow|calm|quiet|peaceful|rest|sleep|relax|gentle)\b/.test(t)) return 'calm';
  if (/\b(focus|analyze|think|deep|complex|strategy|plan|study|understand|consider)\b/.test(t)) return 'contemplative';
  if (/\b(creative|imagine|design|build|create|make|art|draw|paint|compose)\b/.test(t)) return 'creative';
  return 'neutral';
}

/**
 * Returns the current time-of-day bucket: morning, afternoon, evening, night.
 */
export function getTimeOfDay() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

/**
 * Fetches current Lagos weather from Open-Meteo (no API key needed).
 * Returns a condition string, or 'clear' on failure.
 */
export async function fetchLagosWeather() {
  try {
    const { getUserLocation } = await import('@/lib/userLocation');
    const loc = await getUserLocation();
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=weather_code`
    );
    if (!res.ok) return 'clear';
    const data = await res.json();
    const code = data?.current?.weather_code;
    return WEATHER_CONDITIONS[code] || 'clear';
  } catch {
    return 'clear';
  }
}

/**
 * Resolves the preferred shape category from environmental context.
 * Weighted: mood (most immediate) > weather > time of day.
 */
function resolveCategory({ weather, timeOfDay, mood }) {
  const weatherCat = WEATHER_CATEGORIES[weather] || 'calm';
  const timeCat = TIME_CATEGORIES[timeOfDay] || 'structured';
  const moodCat = MOOD_CATEGORIES[mood] || 'flowing';

  const weights = [
    { cat: moodCat, weight: 3 },
    { cat: weatherCat, weight: 2 },
    { cat: timeCat, weight: 2 },
  ];

  const total = weights.reduce((s, w) => s + w.weight, 0);
  let r = Math.random() * total;
  for (const w of weights) {
    r -= w.weight;
    if (r <= 0) return w.cat;
  }
  return weights[0].cat;
}

/**
 * Picks the next shape + parameters for the orb's ambient morph.
 * Uses context (weather, time, mood) to guide selection, with occasional
 * exploration outside the preferred category for variety. Tracks recently
 * used shapes to avoid repetition — the library keeps cycling, never settling.
 *
 * Returns { shape, freqMul, ampMul }.
 */
export function pickNextShape(currentShape, context, recentShapes = []) {
  const category = resolveCategory(context);
  const preferredSet = SHAPE_SETS[category] || SHAPE_SETS.flowing;

  // 20% chance: explore outside preferred category (keeps the library growing)
  let candidates;
  if (Math.random() < 0.2) {
    candidates = Array.from({ length: NUM_SHAPES }, (_, i) => i);
  } else {
    candidates = preferredSet;
  }

  // Avoid current shape and recently used shapes
  let available = candidates.filter((s) => s !== currentShape && !recentShapes.includes(s));
  if (available.length === 0) available = candidates.filter((s) => s !== currentShape);
  if (available.length === 0) available = [currentShape === 0 ? 1 : 0];

  const shape = available[Math.floor(Math.random() * available.length)];

  // Parameter variation — makes each morph instance unique (the "growing" library)
  const freqMul = 0.6 + Math.random() * 0.9;  // 0.6 - 1.5
  const ampMul = 0.7 + Math.random() * 0.6;   // 0.7 - 1.3

  return { shape, freqMul, ampMul };
}
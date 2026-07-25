/**
 * ATLAS conversation memory — tracks recent interactions and patterns
 * so ATLAS can reference conversation history and show adaptive learning.
 *
 * Persists to localStorage so it survives across sessions.
 */

const STORAGE_KEY = 'atlas_conversation_memory';
const MAX_HISTORY = 12;

let memory = loadMemory();

function loadMemory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { history: [], patterns: {}, sessionStart: Date.now() };
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(memory)); } catch {}
}

/** Record a user query — called on every input */
export function recordQuery(query) {
  const entry = {
    text: query.toLowerCase().trim(),
    time: Date.now(),
    hour: new Date().getHours(),
  };
  memory.history.unshift(entry);
  if (memory.history.length > MAX_HISTORY) memory.history = memory.history.slice(0, MAX_HISTORY);

  // Track topic patterns — { time: count, weather: count, goals: count, ... }
  const topics = detectTopics(entry.text);
  topics.forEach((topic) => {
    memory.patterns[topic] = (memory.patterns[topic] || 0) + 1;
    memory.patterns[`${topic}_lastHour`] = entry.hour;
  });

  save();
}

function detectTopics(text) {
  const topics = [];
  if (/\b(time|clock|hour)\b/.test(text)) topics.push('time');
  if (/\b(date|day|today)\b/.test(text)) topics.push('date');
  if (/\b(weather|rain|sun|hot|cold)\b/.test(text)) topics.push('weather');
  if (/\b(goal|task|objective|target)\b/.test(text)) topics.push('goals');
  if (/\b(skill|learn|ability)\b/.test(text)) topics.push('skills');
  if (/\b(hello|hi|hey|good morning|good evening)\b/.test(text)) topics.push('greetings');
  if (/\b(thank|thanks)\b/.test(text)) topics.push('thanks');
  if (/\b(how are you|how's it going)\b/.test(text)) topics.push('checkin');
  return topics;
}

/** Get a context string to inject into LLM prompts */
export function getConversationContext() {
  const recent = memory.history.slice(0, 6);
  if (recent.length === 0) return '';

  const lines = recent.map((h) => {
    const timeAgo = Math.round((Date.now() - h.time) / 60000);
    const ago = timeAgo < 1 ? 'just now' : timeAgo < 60 ? `${timeAgo}m ago` : `${Math.round(timeAgo / 60)}h ago`;
    return `- "${h.text}" (${ago})`;
  });

  // Detect patterns for adaptive touches
  const adaptive = [];
  const timePattern = memory.patterns['time'] || 0;
  const currentHour = new Date().getHours();
  const lastTimeHour = memory.patterns['time_lastHour'];

  if (timePattern >= 2) {
    const hourDiff = lastTimeHour !== undefined ? Math.abs(currentHour - lastTimeHour) : 99;
    if (hourDiff <= 2) adaptive.push('User frequently checks the time around this period');
  }

  if ((memory.patterns['weather'] || 0) >= 2) adaptive.push('User often asks about weather');
  if ((memory.patterns['goals'] || 0) >= 3) adaptive.push('User is very goal-focused — asks about goals frequently');
  if ((memory.patterns['greetings'] || 0) >= 3) adaptive.push('User greets you often — values the connection');

  let ctx = 'RECENT CONVERSATION HISTORY (most recent first):\n' + lines.join('\n');
  if (adaptive.length) {
    ctx += '\n\nPATTERNS YOU\'VE NOTICED (use sparingly, only if it fits naturally — don\'t force it):\n';
    ctx += adaptive.map((a) => `- ${a}`).join('\n');
  }

  return ctx;
}

/** Get a varied opening phrase — never templated */
export function getVariedOpening() {
  const greetings = [
    "Hey!", "Yo!", "Ah, good to hear from you.", "Hey there.", "What's good?",
    "Ah, you again — I like that.", "Hey boss.", "Oh, nice — wasn't expecting you right now.",
  ];
  return greetings[Math.floor(Math.random() * greetings.length)];
}

/** Get a casual Pidgin/Yoruba/Hausa touch — used sparingly */
export function getCulturalTouch() {
  const touches = [
    ' How far?', ' You dey do well.', ' Sè daadaa ni?', ' Na you o.', ' Kai, you try.',
    ' All good, my person.', ' We dey.', ' O daayo.', ' Izz well.', ' Sahn!',
  ];
  return touches[Math.floor(Math.random() * touches.length)];
}

/** Clear memory (for debugging) */
export function clearMemory() {
  memory = { history: [], patterns: {}, sessionStart: Date.now() };
  save();
}
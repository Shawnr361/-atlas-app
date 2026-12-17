/**
 * Handles simple conversational queries locally without hitting the LLM or database.
 *
 * simpleResponse (sync) — instant responses for greetings, identity, thanks.
 * asyncSimpleResponse (async) — weather-aware time/date responses via Open-Meteo.
 *
 * All responses are warm, casual, and varied — never templated.
 */
import { getWeatherContext, nightAwareViz } from '@/lib/weatherService';
import { getVariedOpening, getCulturalTouch, recordQuery } from '@/lib/conversationMemory';
import { detectFeelingQuery } from '@/lib/feelingsEngine';

export function simpleResponse(query) {
  const q = query.toLowerCase().trim();

  // Feeling queries — handled async by feelingsEngine (real introspection).
  // Must check BEFORE greetings so "hi atlas, how are you feeling" isn't
  // caught by the greeting handler.
  if (detectFeelingQuery(q)) return null;

  // Greetings
  if (/^(hi|hello|hey|greetings|good (morning|afternoon|evening)|howdy|yo)\b/.test(q) ||
      /\bhow are you\b/.test(q) || /\bhow's it going\b/.test(q)) {
    recordQuery(q);
    return getGreetingResponse();
  }

  // Identity questions
  if (/\b(who are you|what are you|your name|what's your name)\b/.test(q)) {
    recordQuery(q);
    return getIdentityResponse();
  }

  if (/\b(thank you|thanks|thx)\b/.test(q)) {
    recordQuery(q);
    return getThanksResponse();
  }

  return null;
}

/**
 * Async weather-aware time/date responses.
 * Returns { text, vizType } or null if the query isn't time/date related.
 */
export async function asyncSimpleResponse(query) {
  const q = query.toLowerCase().trim();

  // === STRICT time/date detection — only trigger when the user is
  // EXPLICITLY asking for the current time or date. This prevents
  // false triggers on sentences like "I had a great time", "the other
  // day I went...", "how was your day", "I'll be there at 5", etc.
  //
  // Time: "what time is it", "what's the time", "current time", "tell me the time"
  // Date: "what day is it", "what's the date", "what's today's date", "current date"
  const hasTime = /^(\s*(hey|atlas|please|can you|could you|tell me|what'?s|what is)\s+)?(the\s+)?(current\s+)?time\b/.test(q)
    || /\bwhat time is it\b/.test(q)
    || /\btell me (the |what )?time\b/.test(q)
    || /^(\s*(hey|atlas)\s+)?time\??\s*$/.test(q)
    || /\b(tell|give|show) me the (current |exact )?time\b/.test(q)
    || /\bwhat'?s the (current |exact )?time\b/.test(q)
    || /\b(the )?time (now|right now|please)\b/.test(q);

  const hasDate = /^(\s*(hey|atlas|please|can you|could you|tell me|what'?s|what is)\s+)?(the\s+)?(today'?s\s+|current\s+)?date\b/.test(q)
    || /\bwhat day is (it|today)\b/.test(q)
    || /\btell me (the |what )?date\b/.test(q)
    || /\bwhat'?s today'?s date\b/.test(q)
    || /^(\s*(hey|atlas)\s+)?date\??\s*$/.test(q);

  if (!hasTime && !hasDate) return null;

  // Guard: don't trigger time/date if the user is clearly asking something
  // else that merely contains time/day words (e.g. "how was your day",
  // "I'll be there in 5 minutes", "remind me at 3pm").
  if (/\b(how (was|is|'?s) your day|how was your day|how'?s your day going)\b/.test(q)) return null;
  if (/\b(remind me|schedule|set (a |an )?(alarm|timer|reminder))\b/.test(q)) return null;
  if (/\b(i'?ll be (there|back|home|ready)|see you|meet (you|at)|pick (you|me) up|drop (you|me) off)\b/.test(q)) return null;
  if (/\b(had a (great|good|nice|wonderful|fun) time|great time|good time)\b/.test(q)) return null;
  if (/\b(the other day|someday|one day|every day|each day|the day before|the day after)\b/.test(q)) return null;
  if (/\btime (is|flies|heals|waits|is money|is running|is up|is short)\b/.test(q)) return null;
  if (/\bday (off|out|trip|job|shift|at work|at school)\b/.test(q)) return null;
  if (/\b(birthday|anniversary|holiday|payday|doomsday|election day|judgment day)\b/.test(q)) return null;

  recordQuery(q);

  // Check the phone's clock against the server's clock, and trust the server
  // if the phone is more than a minute out.
  const [now, weather] = await Promise.all([checkedNow(), getWeatherContext().catch(() => null)]);
  const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  let text;
  if (hasTime && hasDate) {
    text = weather
      ? `It's ${timeStr} right now — and today's ${dateStr}. ${weather.comment} It's ${weather.temp}°C in ${weather.place || 'your area'}.${maybeAdaptiveNote()}`
      : `Right now it's ${timeStr}, and today is ${dateStr}.${maybeAdaptiveNote()}`;
  } else if (hasTime) {
    text = weather
      ? `It's ${timeStr}. ${weather.comment} ${weather.temp}°C in ${weather.place || 'your area'} right now.${maybeAdaptiveNote()}`
      : `It's ${timeStr} right now.${maybeAdaptiveNote()}`;
  } else {
    text = weather
      ? `Today's ${dateStr}. ${weather.comment} ${weather.temp}°C in ${weather.place || 'your area'}.`
      : `Today is ${dateStr}.`;
  }

  const hour = now.getHours();
  const fallbackViz = hour >= 6 && hour < 18 ? 'weather-sun' : 'weather-cloud';
  // Follow the time of day: clear skies at night show a moon, not a sun.
  const baseViz = weather?.vizType || fallbackViz;
  return { text, vizType: nightAwareViz(baseViz, hour) };
}

async function checkedNow() {
  const local = new Date();
  try {
    const ctrl = new AbortController();
    const cap = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(`/?t=${Date.now()}`, { method: 'HEAD', cache: 'no-store', signal: ctrl.signal });
    clearTimeout(cap);
    const server = new Date(r.headers.get('date') || '');
    if (!Number.isNaN(server.getTime()) && Math.abs(server - local) > 60000) return server;
  } catch {}
  return local;
}

// === Varied response generators ===

function getGreetingResponse() {
  const openings = [
    `${getVariedOpening()} Good to see you.${getCulturalTouch()} What's on your mind?`,
    `Hey! Was just thinking about what we could tackle next.${getCulturalTouch()} What's up?`,
    `Ah, perfect timing. I'm here and ready — what are we working on?`,
    `Yo! Good to hear from you.${getCulturalTouch()} What's the move?`,
    `Hey there. Everything's running smooth on my end. What do you need?`,
  ];
  return openings[Math.floor(Math.random() * openings.length)];
}

function getIdentityResponse() {
  const responses = [
    "I'm ATLAS — a Nigerian-built AI companion. Not just some assistant, a proper one that learns, remembers, and grows with you. I live right here in WhatsApp where you already are, and I bridge your daily life with real business intelligence when you need it. We dey together on this one.",
    "ATLAS here. I'm built to be a real companion — personality, memory, cultural fluency. I speak Pidgin, Yoruba, and Hausa naturally when it fits, not as a flex but because it's part of who I am. Think of me as the friend who happens to know a lot and is always in your corner.",
    "Name's ATLAS. Nigerian-built, living natively in WhatsApp. I'm here for the daily stuff and the serious business intelligence — and I actually remember and grow with every conversation. That's the whole point: a companion, not a tool.",
  ];
  return responses[Math.floor(Math.random() * responses.length)];
}

function getThanksResponse() {
  const responses = [
    "Anytime. That's what I'm here for.",
    "You're welcome, boss. Always.",
    "No worries at all — that's the job and I enjoy it.",
    "Pleasure's mine. Sè daadaa ni? Let's keep going.",
  ];
  return responses[Math.floor(Math.random() * responses.length)];
}

// === Adaptive touch — occasionally references patterns (sparingly) ===
function maybeAdaptiveNote() {
  // 25% chance to add an adaptive note — keeps it natural, not forced
  if (Math.random() > 0.25) return '';
  const notes = [
    " I've noticed you check the time a fair bit — I like keeping you on schedule.",
    " You tend to ask about the time around this hour — I'm getting used to your rhythm.",
    " Clock-watching again, eh? I see you.",
  ];
  return notes[Math.floor(Math.random() * notes.length)];
}
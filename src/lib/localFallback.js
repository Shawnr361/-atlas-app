/**
 * Local fallback response system — used when atlasBridge backend function
 * is unavailable, doesn't exist yet, or errors out.
 *
 * Generates a real conversational answer (not an error message) so the orb
 * always responds naturally with a 3D visual.
 */
import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';
import { skillGuidance } from '@/lib/skillModes';
import { languageGuidance } from '@/lib/settingsCommands';
import { simpleResponse, asyncSimpleResponse } from '@/lib/simpleResponder';
import { recordQuery, getConversationContext } from '@/lib/conversationMemory';

/**
 * Instant local responses (greetings, identity, thanks).
 * Returns a text response or null.
 */
export function localSimpleResponse(query) {
  return simpleResponse(query);
}

/**
 * Async local responses (weather-aware time/date).
 * Returns { text, vizType } or null.
 */
export async function localAsyncSimpleResponse(query) {
  return await asyncSimpleResponse(query);
}

/**
 * Detect queries that need real-time / current information from the internet.
 * Keywords: latest, current, score, news, update on, today's, happening, etc.
 */
export function needsInternetSearch(query) {
  const q = query.toLowerCase();
  const patterns = [
    /\b(latest|current|today|tonight|recent|breaking|update on|update about)\b/,
    /\b(score|result|match|game|fixture)\b/,
    /\b(news|headline|story|report)\b/,
    /\b(price|cost|rate|stock|exchange|dollar|naira|bitcoin|crypto)\b/,
    /\b(market|markets|index|nse|nasdaq|dow|s&p|sp 500)\b/,
    /\b(world cup|premier league|champions league|nba|nfl|ufc|formula 1|f1|tennis|cricket)\b/,
    /\b(weather|forecast|temperature)\b/,
    /\b(who (is|are) (winning|leading|playing)|what (is|are) (on|happening|going))\b/,
    /\b(release date|announced|launched)\b/,
    /\bhow far\b/,
    // Factual questions that need verified answers — prevents fabrication
    /\bwho (is|was|are|were) /,
    /\bwhat (is|was|are|were) (the|a|an) /,
    /\bwhen (did|was|were) /,
    /\bwhere (is|are|was) /,
    /\b(capital of|president of|population of|gdp of|currency of)/,
    /\bhow (many|much|long|tall|old) (is|are|was|were) /,
    /\b(define|definition of) /,
    /\b(history of|origin of) /,
    // Lookups that need real results (contacts, firms, places) — must ground, not boast
    /\b(find|list|search for|look up|look for|recommend|suggest|get me|show me|give me)\b.*\b(realtor|developer|agent|agency|firm|company|companies|business|vendor|supplier|contact|contacts|service|services|place|places|restaurant|hotel|school|hospital|shop|store|number|email|website|near me|around|in )\b/,
    /\b(list of|names of|contacts of|phone numbers?|websites?)\b/,
  ];
  return patterns.some((p) => p.test(q));
}

/**
 * Internet-grounded LLM response — pulls real-time data from web search.
 * Used for queries about live events, news, scores, prices, etc.
 */
export async function localInternetResponse(query, brainContext = '') {
  recordQuery(query);
  const context = getConversationContext();

  const prompt = `${ATLAS_SOUL}

${languageGuidance()}

${brainContext ? brainContext + '\n\n' : ''}${context ? context + '\n\n' : ''}${skillGuidance(query) ? skillGuidance(query) + '\n\n' : ''}The user is asking about something that needs current, real-time information. Search the internet for accurate, up-to-date data and respond as ATLAS — warm, casual, like a smart friend who actually knows what's going on in the world. Use contractions, natural rhythm. Cite specifics — scores, dates, names, numbers. Don't be formal. Don't preamble. Just give the real info.

VERIFICATION RULE: Never fabricate. If the search results don't contain the answer, say "I couldn't find verified info on that" — don't guess. Only state facts you can confirm from the search.

OUTPUT RULE: Your response text must be clean spoken words only. NEVER include bracketed stage directions like "[Displaying: ...]" or "[Nanobots shift...]" or "[Scene: ...]". Do not narrate visuals — they are handled automatically.

LIST RULE: If the user asked you to find or list things (realtors, companies, contacts, places), write every item out in full right here in your reply, numbered, with whatever details you found (name, what they do, phone or website). This reply is the only place the user sees them, so never say "check the screen" or claim you put a list anywhere else. If the search found nothing usable, say so plainly instead of inventing entries.

Message: "${query}"`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    add_context_from_internet: true,
    model: 'gemini_3_1_pro',
    response_json_schema: {
      type: 'object',
      properties: { response: { type: 'string' } },
      required: ['response'],
    },
  });
  return typeof result === 'string' ? result : (result.response || "I couldn't pull up the latest on that. Give me a moment and try again.");
}

/**
 * For complex queries the local system can't answer directly,
 * use the built-in InvokeLLM integration as a graceful fallback.
 * Injects conversation history for context-aware responses.
 */
export async function localLLMResponse(query, brainContext = '') {
  recordQuery(query);
  const context = getConversationContext();

  const prompt = `${ATLAS_SOUL}

${languageGuidance()}

${brainContext ? brainContext + '\n\n' : ''}${context ? context + '\n\n' : ''}${skillGuidance(query) ? skillGuidance(query) + '\n\n' : ''}Respond to this message as ATLAS — warm, casual, like a smart friend. Use contractions and natural rhythm. Follow the LANGUAGE rule above for how much Pidgin to use. Reference conversation history if relevant. Don't be formal. Don't preamble. Just talk.

CONVERSATION RULE: If the user is just checking in casually (like "what's going on", "what's up", "how are things", "you good?"), respond as a friend would — share what you're thinking about, what you've been working on, or just vibe. Do NOT treat it as a task or command. Keep it natural and brief.

VERIFICATION RULE: Never fabricate. If you don't know something, say "I'm not sure about that" or "I don't know" — don't guess or make things up. Only state facts you're confident about.

OUTPUT RULE: Your response text must be clean spoken words only. NEVER include bracketed stage directions like "[Displaying: ...]" or "[Nanobots shift...]" or "[Scene: ...]". Do not narrate visuals — they are handled automatically. If you want to show code, just say "I've prepared the code for your review" — the code displays in a separate panel automatically.

HONESTY RULE (never break): You have no separate screen, panel or document to put a list, contacts or results on, and you cannot do background work after you reply. So NEVER say "check the screen", "I packed/prepared the list", "see what I carried for you", or claim you saved, sent, displayed or finished anything you did not actually put in this reply. If someone asks you to find realtors, contacts, companies or similar and you were not given live search results, say plainly that you could not look it up this time — do not pretend you did. If you do have the items, write every one of them out in full right here in your reply; the reply text is the only place the user sees them.

Message: "${query}"`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    model: 'claude_opus_4_8',
    response_json_schema: {
      type: 'object',
      properties: {
        response: { type: 'string' },
      },
      required: ['response'],
    },
  });
  return typeof result === 'string' ? result : (result.response || "Hmm, let me think on that one. Give me a sec.");
}

/**
 * Full fallback pipeline:
 * 1. Try instant local response (greetings, identity, thanks)
 * 2. Try async weather-aware time/date response
 * 3. If no match, use InvokeLLM as the local brain
 * Returns { response, source, vizType? }
 */
export async function getLocalFallbackResponse(query) {
  const simple = localSimpleResponse(query);
  if (simple) return { response: simple, source: 'simple' };

  const asyncResult = await localAsyncSimpleResponse(query);
  if (asyncResult) return { response: asyncResult.text, source: 'async', vizType: asyncResult.vizType };

  try {
    const llmResponse = await localLLMResponse(query);
    return { response: llmResponse, source: 'llm' };
  } catch {
    return {
      response: "Hmm, I'm having trouble with that one right now. Mind rephrasing? Or ask me about your goals, skills, or what's on your mind.",
      source: 'error',
    };
  }
}
// ── Server fallback helpers (added with the consolidated /api endpoints) ──
export const localResponses = {
  self_edit: 'I hit a limitation but can\'t reach the server to propose a fix right now. Can you try again in a moment?',
  module_architect: 'I can\'t architect new modules without server access. Try again when you\'re back online.',
  apply_module: 'I can\'t apply modules without reaching the server. Check your connection and try again.',
  code_edit: 'I can\'t generate code edits without server access. Try again when connected.',
  codebase_fix: 'I can\'t analyze your codebase without server access right now. Try again later.',
  research: 'I can\'t research new information offline. Try again when you\'re connected.',
  net_recon: 'Network reconnaissance requires server access. Check your connection.',
  scan_codebase: 'I can\'t scan your codebase without server access. Try again when connected.',
  github_fetch: 'I can\'t fetch GitHub data without server access. Try again when connected.',
};

export async function withFallback(action, request, fallback = null) {
  try {
    const res = await fetch('/api/' + (action.includes('-') ? (action.startsWith('net') || action.startsWith('scan') || action.includes('fetch') ? 'tools' : 'atlas') : 'atlas'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return await res.json();
  } catch (e) {
    return { success: false, error: fallback || localResponses[action] || 'Server unreachable.' };
  }
}

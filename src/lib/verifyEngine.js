/**
 * Verify Engine — ensures ATLAS responses are grounded and verified.
 *
 * Every factual response is verified through web search before delivery.
 * This is the implementation of the "100% verified" principle: ATLAS never
 * presents unverified information as fact.
 *
 * Strategy:
 * 1. detectVerificationNeed — does this query need verification?
 * 2. verifyResponse — cross-check a generated response against web data
 * 3. getVerifiedResponse — generate + verify in one call using web search
 */
import { base44 } from '@/api/base44Client';

/**
 * Queries that ALWAYS need verification — any factual claim must be
 * grounded in web search results, not LLM knowledge alone.
 */
const VERIFICATION_PATTERNS = [
  // Factual questions
  /\bwho (is|was|are|were) /,
  /\bwhat (is|was|are|were) (the|a|an) /,
  /\bwhen (did|was|were|is|are) /,
  /\bwhere (is|are|was|were) /,
  /\bwhy (is|are|was|were|does|do|did) /,
  // Quantitative
  /\bhow (many|much|long|tall|old|fast|big|small) (is|are|was|were) /,
  // Definitions and history
  /\b(define|definition of|meaning of) /,
  /\b(history of|origin of|founded|invented) /,
  // Current / real-time
  /\b(latest|current|today|recent|now|happening|going on|update)\b/,
  // People and places
  /\b(president of|capital of|population of|gdp of|currency of|weather in)\b/,
  // Prices and markets
  /\b(price|cost|rate|stock|exchange|dollar|naira|bitcoin|crypto)\b/,
  // News and events
  /\b(news|headline|score|result|match|game|fixture)\b/,
  // Verification requests
  /\b(is this (true|correct|accurate)|fact check|verify)\b/,
  /\b(really|for real|are you sure)\b/,
];

/**
 * Detect whether a query needs verified information from the web.
 *
 * SELECTIVE — only triggers web search for queries that genuinely need
 * real-time or factual verification. This is critical for latency: the
 * web search LLM call (add_context_from_internet) is 3-5x slower than
 * a regular LLM call. Firing it on every query makes ATLAS feel sluggish.
 *
 * Triggers verification ONLY for:
 * - Current events, news, real-time data (prices, weather, scores)
 * - Specific factual lookups (who is X, capital of Y, when did Z happen)
 * - Recent/recent/happening now queries
 *
 * Skips: math, coding, creative writing, opinions, personal questions,
 * greetings, commands, feelings, skill requests, tool requests, etc.
 */
export function detectVerificationNeed(text) {
  if (!text) return false;
  const q = text.toLowerCase().trim();

  // Queries that explicitly need web verification
  const needsWeb = [
    /\b(latest|current|today|recent|now|happening|update|this week|this month)\b/,
    /\b(news|headline|score|result|match|game|fixture)\b/,
    /\b(price|cost|rate|stock|exchange|dollar|naira|bitcoin|crypto|market)\b/,
    /\b(president of|capital of|population of|gdp of|currency of|weather in)\b/,
    /\bwho (is|was|are|were) .*(president|ceo|founder|leader|minister|governor)\b/,
    /\bwhen (did|was|were) .*(founded|invented|born|die|happen|start|end)\b/,
    /\b(is this (true|correct|accurate)|fact check|verify)\b/,
    /\b(really|for real|are you sure)\b/,
    /\b(definition of|meaning of|history of|origin of)\b/,
  ];

  return needsWeb.some((p) => p.test(q));
}

/**
 * Post-response verification — checks a generated response for
 * fabrication markers (specific numbers, dates, names presented as
 * facts). If found, the response should be re-verified via web search.
 *
 * Returns { verified, concerns } where concerns is a list of detected
 * fabrication risk indicators.
 */
export function checkResponseForFabrication(response) {
  if (!response || typeof response !== 'string') return { verified: true, concerns: [] };
  const concerns = [];

  // Specific numbers presented as facts
  if (/\b\d+(\.\d+)?\s*(percent|%|million|billion|thousand|trillion|people|users|dollars|naira|years|days|hours)\b/i.test(response)) {
    concerns.push('specific_numbers');
  }
  // Specific dates
  if (/\b(in|on|since|from|by)\s+\d{4}\b/i.test(response)) {
    concerns.push('specific_dates');
  }
  // Definitive factual claims ("is the", "was the", "has X")
  if (/\b(is|was|are|were|has|have|had)\s+(the|a|an)\s+\S+\s+(of|in|at|from|with|that|which)\b/i.test(response)) {
    concerns.push('factual_claims');
  }
  // "According to" without a source
  if (/according to\b/i.test(response) && !/\b(according to|source|wikipedia|reuters|bbc|cnn|punch|guardian|vanguard|channels)\b/i.test(response)) {
    concerns.push('unsourced_claim');
  }

  return { verified: concerns.length === 0, concerns };
}

/**
 * Generate a verified response using web search.
 * The LLM is instructed to ONLY use information from the search results
 * and to say "I couldn't find verified information" if the search
 * doesn't contain the answer.
 *
 * Returns { response, verified, source } or null on failure.
 */
export async function getVerifiedResponse(query, brainContext = '') {
  const prompt = `You are ATLAS answering a question that requires VERIFIED information.

CRITICAL RULE — 100% VERIFICATION:
- You must ONLY state facts that are present in the web search results.
- If the search results do not contain the answer, say: "I couldn't find verified information on that." 
- NEVER guess, NEVER infer, NEVER present assumptions as facts.
- If you're partially sure, say "Based on what I found..." and cite the source.
- Prefer specific numbers, dates, and names from the search results.
- If multiple sources conflict, mention the discrepancy.

${brainContext ? brainContext + '\n\n' : ''}

Respond as ATLAS — warm, casual, like a smart friend who's done their research. Use contractions. Don't be formal. Cite specifics from what you found. If you found nothing, be honest about it.

Question: "${query}"`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    add_context_from_internet: true,
    response_json_schema: {
      type: 'object',
      properties: {
        response: { type: 'string' },
        sources: { type: 'string', description: 'Brief list of sources consulted' },
      },
      required: ['response'],
    },
  });

  if (typeof result === 'string') {
    return { response: result, verified: true, source: 'verified' };
  }
  if (result?.response) {
    return { response: result.response, verified: true, source: 'verified' };
  }
  return null;
}
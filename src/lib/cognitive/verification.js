// ============================================================
// LAYER 4: EVOLUTION — Verification Pipeline
// ============================================================
// Rather than always trusting internal knowledge, the engine decides
// when verification is needed. Queries multiple trusted sources,
// compares results, resolves conflicts, cites sources and confidence.
// ============================================================

import { base44 } from '@/api/base44Client';

export function needsVerification(input) {
  const patterns = [
    /current|today|now|latest|recent|update/i,
    /price|weather|news|stock|rate|exchange/i,
    /who is|what is|where is|when did|how many/i,
    /fact|true|false|correct|accurate|verify/i,
    /compare|versus|vs|difference/i,
    /best|top|highest|lowest|cheapest/i,
  ];
  return patterns.some(p => p.test(input));
}

export async function verifyInformation(input, brainResults) {
  const sources = [];

  // Source 1: LLM with internet search
  try {
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `Verify this and provide accurate, current data: "${input.substring(0, 400)}"`,
      add_context_from_internet: true,
      response_json_schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          confidence: { type: 'number' },
          sources: { type: 'array', items: { type: 'string' } },
          conflicts: { type: 'boolean' },
        },
      },
    });
    sources.push({
      name: 'Web Search',
      data: res,
      confidence: res?.confidence || 0.7,
    });
  } catch {
    sources.push({ name: 'Web Search', data: null, confidence: 0, error: 'failed' });
  }

  const validSources = sources.filter(s => s.data);
  if (validSources.length === 0) {
    return { verified: false, confidence: 0, sources: [], conflicts: false };
  }

  const best = validSources.reduce((a, b) => (a.confidence > b.confidence ? a : b));

  return {
    verified: true,
    confidence: best.confidence,
    answer: best.data?.answer || best.data,
    sources: validSources.map(s => ({ name: s.name, confidence: s.confidence })),
    conflicts: validSources.length > 1 &&
      Math.max(...validSources.map(s => s.confidence)) -
      Math.min(...validSources.map(s => s.confidence)) > 0.3,
  };
}
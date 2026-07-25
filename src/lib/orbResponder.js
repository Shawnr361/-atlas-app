import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';
import { recordQuery, getConversationContext } from '@/lib/conversationMemory';

/**
 * Fast single-call LLM response for orb interactions.
 * Skips DB writes (goal creation, skill updates, memory logs) for minimal latency.
 * Returns a plain string response.
 */
export async function quickRespond(text) {
  recordQuery(text);
  const context = getConversationContext();

  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `${ATLAS_SOUL}

${context ? context + '\n\n' : ''}Respond to this as ATLAS — warm, casual, like a sharp friend. 2-3 sentences. Use contractions, natural rhythm. If it fits, a light touch of Nigerian Pidgin or a Yoruba/Hausa phrase. Reference conversation history if relevant. Don't be formal, don't preamble. Just be real.

Message: "${text}"`,
  });
  return result;
}
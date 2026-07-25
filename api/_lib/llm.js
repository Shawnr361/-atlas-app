// api/_lib/llm.js — server-side OpenRouter call, same transport as src/lib/atlasBrain.js
// but running on the server so it has its own key (OPENROUTER_API_KEY env var) and
// isn't limited to what's in the browser's localStorage.

const apiKey = () => process.env.OPENROUTER_API_KEY;
const defaultModel = () => process.env.OPENROUTER_MODEL || 'deepseek/deepseek-chat-v3-0324:free';

export async function llm(messages, opts = {}) {
  if (!apiKey()) throw new Error('OPENROUTER_API_KEY is not set on the server (Vercel project settings → Environment Variables).');
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.PUBLIC_URL || 'https://atlas.local',
      'X-Title': 'ATLAS',
    },
    body: JSON.stringify({
      model: opts.model || defaultModel(),
      messages,
      max_tokens: opts.max_tokens || 2048,
      temperature: opts.temperature ?? 0.4,
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 300)}`);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(`Bad JSON from OpenRouter: ${text.slice(0, 200)}`); }
  return data?.choices?.[0]?.message?.content || '';
}

// Asks the model for JSON and parses it, tolerating ```json fences or stray text around it.
export async function llmJSON(messages, opts = {}) {
  const raw = await llm(messages, opts);
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(cleaned); } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch {}
    }
    throw new Error(`Model did not return valid JSON: ${cleaned.slice(0, 200)}`);
  }
}

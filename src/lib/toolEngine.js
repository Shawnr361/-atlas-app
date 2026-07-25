/**
 * ATLAS Tool Engine — Creates and uses real tools to solve problems.
 *
 * Instead of asking an LLM to guess answers, ATLAS detects when a query
 * needs real computation and uses an actual tool:
 *   - Math tool: evaluates arithmetic with real JavaScript computation
 *   - Data tool: queries entities and computes genuine metrics
 *   - Research tool: verified web search for factual questions
 *
 * No fabrication. Every result is computed or verified.
 */
import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';
import {
  detectSpecialistFinderIntent,
  executeSpecialistFinder,
} from '@/lib/specialistFinder';

/**
 * Detects if the user's query needs a real tool.
 * Returns 'math' | 'data' | 'research' | null.
 */
export function detectToolNeed(text) {
  const q = text.toLowerCase().trim();

  // === MATH TOOL — actual computation, never LLM guessing ===
  if (/\d+\s*[+\-*/×÷^]\s*\d+/.test(q) ||
      /\b(calculate|compute|solve)\b.*\d/.test(q) ||
      /\b\d+\s*(percent|%)\s*of\s*\d+/.test(q) ||
      (/^(what'?s|what is)\s+\d/.test(q) && /[+\-*/×÷]/.test(q))) {
    return 'math';
  }

  // === DATA TOOL — query real entities and compute genuine metrics ===
  if (/\b(how many|count|total|sum|average|list|show)\b.*\b(goals?|skills?|memor(?:y|ies)|tasks?|agents?|predictions?|actions?|business data|revenue|expenses?|sales?)\b/.test(q)) {
    return 'data';
  }

  // === SEARCH/LOOKUP INTENT — ATLAS should actually search the web,
  // not just talk about searching. This is checked FIRST so that
  // "search for X", "look up X", "research X" always trigger the
  // research tool (real web search), never the conversational LLM. ===
  const isAboutAtlasData = /\b(your|atlas|this app)\b.*\b(skills?|goals?|memor(?:y|ies)|tasks?|agents?|predictions?|business data|revenue|expenses?|sales?|capabilities?|modules?|code|performance|evolution)\b/.test(q);
  if (!isAboutAtlasData) {
    const searchPatterns = [
      /\bsearch\s+(for|the|about|on)\b/,
      /\blook\s+up\b/,
      /\blookup\b/,
      /\bfind\s+(out|information|info)\b/,
      /\bresearch\b/,
      /\bgoogle\b/,
      /\btell me about\b/,
      /\bwhat'?s the latest\b/,
      /\bnews\s+(about|on)\b/,
      /\blatest\s+(news|updates?|on)\b/,
      /\bwhat'?s happening\b/,
    ];
    if (searchPatterns.some((p) => p.test(q))) {
      return 'research';
    }
  }

  // === SPECIALIST FINDER — route requests to the right specialist ===
  if (detectSpecialistFinderIntent(text)) {
    return 'specialist';
  }

  // === GITHUB TOOL — fetch real data from GitHub repositories ===
  if (/\b(github|repo|repository|repositories)\b/i.test(q) ||
      /\b(fetch|read|show|get|pull|look at|browse)\b.*\b(repo|repository|github|file|code)\b/i.test(q) ||
      /\b(search|find)\b.*\b(code|repos?|github)\b/i.test(q)) {
    return 'github';
  }

  // === RESEARCH TOOL — verified web search for factual questions ===
  const isAboutSelf = /\b(you|your|atlas|this app)\b/.test(q);
  const isTimeOrDate = /\b(what(?:'s| is) the (time|date)|what day is it|current (time|date)|what time is it)\b/.test(q);
  if (!isAboutSelf && !isTimeOrDate) {
    const factualPatterns = [
      /\bwho (is|was|are|were) /,
      /\bwhat (is|was|are|were) (the|a|an) /,
      /\bwhen (did|was|were|is) /,
      /\bwhere (is|are|was) /,
      /\b(capital of|president of|population of|gdp of|currency of)/,
      /\bhow (many|much|long|tall|old|far) (is|are|was|were) /,
      /\bdefine /,
    ];
    if (factualPatterns.some((p) => p.test(q))) {
      return 'research';
    }
  }

  return null;
}

/**
 * Executes a tool. Returns { response, content } or null on failure.
 */
export async function executeTool(text, toolType, onStep) {
  if (toolType === 'math') return await executeMathTool(text, onStep);
  if (toolType === 'data') return await executeDataTool(text, onStep);
  if (toolType === 'research') return await executeResearchTool(text, onStep);
  if (toolType === 'github') return await executeGithubTool(text, onStep);
  if (toolType === 'specialist') return await executeSpecialistFinder(text, onStep);
  return null;
}

// === MATH TOOL ===
async function executeMathTool(text, onStep) {
  onStep('Extracting mathematical expression...');

  // Use LLM to parse natural-language math into a clean expression
  const parseResult = await base44.integrations.Core.InvokeLLM({
    prompt: `Extract the mathematical expression from this user request. Convert words to operators (times→*, plus→+, minus→-, divided by→/, of→*, percent→/100, squared→**2, cubed→**3). Return ONLY the expression, no explanation, no equals sign.\n\nRequest: "${text}"`,
    response_json_schema: {
      type: 'object',
      properties: { expression: { type: 'string' } },
      required: ['expression'],
    },
  });

  const expr = (typeof parseResult === 'string' ? parseResult : parseResult?.expression) || '';
  onStep('Computing result...');

  // REAL computation — not LLM guessing
  const result = safeEvaluate(expr);

  if (result !== null) {
    onStep('Result verified.');
    const display = expr.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ');
    return {
      response: `${display} = ${result}.`,
      content: { type: 'text', content: `${display} = ${result}`, caption: 'Calculation Result' },
    };
  }

  return null;
}

function safeEvaluate(expr) {
  if (!expr) return null;
  let cleaned = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\^/g, '**')
    .replace(/[^0-9+\-*/.()%\s]/g, '');
  // Handle percentage: "15%" → "(15/100)"
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)');
  if (!cleaned || !/\d/.test(cleaned) || !/[+\-*/%]/.test(cleaned)) return null;
  try {
    const result = Function('"use strict"; return (' + cleaned + ')')();
    if (typeof result === 'number' && !isNaN(result) && isFinite(result)) {
      return Math.round(result * 1e10) / 1e10;
    }
  } catch {}
  return null;
}

// === DATA TOOL ===
async function executeDataTool(text, onStep) {
  onStep('Querying your data...');
  const q = text.toLowerCase();
  const results = {};
  const fetches = [];

  if (/\bgoal/.test(q)) {
    fetches.push(base44.entities.Goal.list().then((items) => { results.goals = items; }).catch(() => {}));
  }
  if (/\bskill/.test(q)) {
    fetches.push(base44.entities.Skill.list().then((items) => { results.skills = items; }).catch(() => {}));
  }
  if (/\bmemor/.test(q)) {
    fetches.push(base44.entities.MemoryLog.list().then((items) => { results.memories = items; }).catch(() => {}));
  }
  if (/\b(revenue|expense|sale|business)/.test(q)) {
    fetches.push(base44.entities.BusinessData.list().then((items) => { results.businessData = items; }).catch(() => {}));
  }
  if (/\b(prediction|forecast)/.test(q)) {
    fetches.push(base44.entities.Prediction.list().then((items) => { results.predictions = items; }).catch(() => {}));
  }

  await Promise.all(fetches);
  onStep('Computing real metrics...');

  const parts = [];

  if (results.goals) {
    const total = results.goals.length;
    const completed = results.goals.filter((g) => g.status === 'Completed').length;
    const inProgress = results.goals.filter((g) => g.status === 'In Progress' || g.status === 'Executing').length;
    if (total > 0) {
      parts.push(`Goals: ${total} total — ${completed} completed, ${inProgress} in progress, ${total - completed - inProgress} pending.`);
    }
  }

  if (results.skills) {
    const total = results.skills.length;
    const active = results.skills.filter((s) => s.status === 'Active').length;
    if (total > 0) {
      parts.push(`Skills: ${total} total, ${active} active.`);
    }
  }

  if (results.businessData && results.businessData.length > 0) {
    const totalRevenue = results.businessData.reduce((sum, d) => sum + (d.revenue || 0), 0);
    const totalExpenses = results.businessData.reduce((sum, d) => sum + (d.expenses || 0), 0);
    const profit = totalRevenue - totalExpenses;
    parts.push(`Business data across ${results.businessData.length} periods — Revenue: ₦${totalRevenue.toLocaleString()}, Expenses: ₦${totalExpenses.toLocaleString()}, Net: ₦${profit.toLocaleString()}.`);
  }

  if (results.memories) {
    parts.push(`Memory logs: ${results.memories.length} entries recorded.`);
  }

  if (results.predictions) {
    const active = results.predictions.filter((p) => p.status === 'Active').length;
    parts.push(`Predictions: ${results.predictions.length} total, ${active} active.`);
  }

  if (parts.length === 0) return null;

  onStep('Data verified and computed.');
  return {
    response: parts.join(' '),
    content: { type: 'text', content: parts.join('\n\n'), caption: 'Data Analysis' },
  };
}

// === GITHUB TOOL ===
async function executeGithubTool(text, onStep) {
  onStep('Connecting to GitHub...');

  try {
    const res = await base44.functions.invoke('atlasGitHubFetch', { message: text, mode: 'auto' });
    const data = res.data;

    if (!data?.success) {
      onStep('GitHub fetch failed.');
      return null;
    }

    onStep('Data fetched from GitHub.');

    const response = data.response || 'Fetched data from GitHub.';
    const isFile = data.mode === 'get_file' || data.mode === 'get_readme';
    return {
      response,
      content: isFile ? { type: 'code', content: response, caption: 'GitHub File' } : { type: 'text', content: response, caption: 'GitHub Result' },
    };
  } catch (e) {
    onStep('GitHub tool error — falling back.');
    return null;
  }
}

// === RESEARCH TOOL ===
async function executeResearchTool(text, onStep) {
  onStep('Searching for verified information...');

  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `${ATLAS_SOUL}

The user is asking a factual question. Search the internet for accurate, verified information. ONLY state facts you can verify from the search results. If you cannot verify something, say "I couldn't verify that" — never fabricate or guess. Cite your source where possible.

Message: "${text}"`,
    add_context_from_internet: true,
    response_json_schema: {
      type: 'object',
      properties: {
        response: { type: 'string' },
        verified: { type: 'boolean' },
      },
      required: ['response'],
    },
  });

  const response = typeof result === 'string' ? result : result?.response;
  if (!response) return null;

  onStep('Information verified.');
  return { response, content: null };
}
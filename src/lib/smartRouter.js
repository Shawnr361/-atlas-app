/**
 * ATLAS Smart Router — Quickly classifies user input to route it
 * through the right pipeline stage, skipping unnecessary interceptors.
 */

/**
 * Classify the user's input into a routing decision.
 * @param {string} text - The user's message
 * @returns {{ route: string, confidence: number, reason: string }}
 */
export function classifyRoute(text) {
  const q = text.toLowerCase().trim();

  // --- SIM: nanobot visualization requests ---
  if (/\b(simulate|render|visualize|nanobots?|3d\s+(?:animation|simulation|render|visual))\b/.test(q)) {
    return { route: 'SIM', confidence: 0.95, reason: 'Visualization request' };
  }

  // --- SKILL: skill lifecycle requests ---
  if (/\b(learn|generate|implement|execute|create|master)\b.*\b(skill|ability|technique)\b/.test(q)
      || /\b(skill|ability|technique)\b.*\b(learn|generate|implement|execute|create|master)\b/.test(q)
      || /\b(list|show|display)\b.*\bmy skills\b/.test(q)
      || /\bwhat skills do you have\b/.test(q)) {
    return { route: 'SKILL', confidence: 0.85, reason: 'Skill lifecycle request' };
  }

  // --- TOOL: math, data, computation ---
  if (/\b(calculate|compute|solve|math|equation|formula|sum of|product of|divide|multiply|subtract|add|percentage|square root|power of|factorial)\b/.test(q)) {
    return { route: 'TOOL', confidence: 0.9, reason: 'Mathematical computation' };
  }
  if (/\b\d+\s*[+\-*/x×÷]\s*\d+/.test(q) || /\b(sqrt|square root|factorial|log|sin|cos|tan)\b/.test(q)) {
    return { route: 'TOOL', confidence: 0.9, reason: 'Arithmetic expression' };
  }
  if (/\b(how many|count of|total number|list all|show all|find all|search.*database|query.*data)\b/.test(q)) {
    return { route: 'TOOL', confidence: 0.7, reason: 'Data query' };
  }

  // --- TASK: generation requests ---
  if (/\b(generate|create|make|draw|paint|design|produce)\b.*\b(image|picture|photo|art|illustration|drawing|painting|logo|banner)\b/.test(q)) {
    return { route: 'TASK', confidence: 0.95, reason: 'Image generation' };
  }
  if (/\b(generate|write|create|make|build|produce)\b.*\b(code|function|script|component|program|app|class|method|algorithm)\b/.test(q)) {
    return { route: 'TASK', confidence: 0.9, reason: 'Code generation' };
  }
  if (/\b(write|draft|compose|create)\b.*\b(article|blog|essay|report|email|letter|message|document|summary|story)\b/.test(q)) {
    return { route: 'TASK', confidence: 0.8, reason: 'Content generation' };
  }

  // --- VERIFY: factual queries needing web search ---
  if (/\b(who is|what is|what are|where is|when did|when was|how many|how much|current|latest|today|now|recent|news|price of|stock|weather|temperature|forecast|score|result|winner)\b/.test(q)) {
    return { route: 'VERIFY', confidence: 0.7, reason: 'Factual query needing verification' };
  }
  if (/\b(ceo|president|capital|population|gdp|inflation|exchange rate|currency)\b/.test(q)) {
    return { route: 'VERIFY', confidence: 0.7, reason: 'Factual data query' };
  }

  // --- CHAT: simple conversation ---
  if (/\b(hello|hi|hey|good morning|good afternoon|good evening|howdy|greetings|sup|what'?s up)\b/.test(q)) {
    return { route: 'CHAT', confidence: 0.95, reason: 'Greeting' };
  }
  if (/\b(thank you|thanks|appreciate it|grateful|cheers|thx)\b/.test(q)) {
    return { route: 'CHAT', confidence: 0.95, reason: 'Gratitude' };
  }
  if (/\b(who are you|what are you|what'?s your name|tell me about yourself|introduce yourself|are you.*ai|are you.*robot|what can you do)\b/.test(q)) {
    return { route: 'CHAT', confidence: 0.9, reason: 'Identity query' };
  }
  if (/\b(do you like|what do you think|your opinion|your favorite|do you enjoy|do you prefer|how do you feel about)\b/.test(q)) {
    return { route: 'CHAT', confidence: 0.85, reason: 'Opinion/conversational' };
  }
  if (/\b(tell me about|explain|describe|what does|what is.*about|how does.*work|why does|why is|why do|meaning of|definition of)\b/.test(q)) {
    return { route: 'CHAT', confidence: 0.6, reason: 'Conceptual explanation' };
  }
  if (/\b(okay|ok|sure|alright|cool|nice|got it|understood|i see|makes sense|wow|interesting|really|hmm|lol|haha|funny)\b/.test(q)) {
    return { route: 'CHAT', confidence: 0.85, reason: 'Conversational filler' };
  }
  if (q.split(/\s+/).length <= 3 && !/\b(generate|create|calculate|compute|render|show|display|open|search|find|build|make)\b/.test(q)) {
    return { route: 'CHAT', confidence: 0.6, reason: 'Short conversational input' };
  }

  // --- AUTO: couldn't classify confidently ---
  return { route: 'AUTO', confidence: 0.3, reason: 'Ambiguous — full pipeline' };
}

/**
 * Quick check: should this query go straight to the LLM without
 * trying tools/tasks/skills first?
 */
export function shouldGoStraightToLLM(text) {
  const { route, confidence } = classifyRoute(text);
  return (route === 'CHAT' && confidence >= 0.6) || (route === 'AUTO' && confidence < 0.4);
}
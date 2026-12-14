/**
 * Navigation Intent — detects when the user wants ATLAS to open a page.
 * Maps natural language like "open your evolution center", "show me your
 * skills", "go to memory" to actual routes.
 *
 * Returns { route, label } or null.
 */
const PAGE_MAP = [
  { route: '/', label: 'home', keywords: ['home', 'command center', 'main page', 'dashboard', 'front page', 'landing'] },
  { route: '/changelog', label: 'changelog', keywords: ['changelog', 'change log', 'live changes', 'changes you made', 'your own changes'] },
  { route: '/quantum', label: 'quantum lab', keywords: ['quantum lab', 'quantum simulator page', 'quantum page'] },
  { route: '/evolution', label: 'evolution center', keywords: ['evolution', 'evolution center', 'evolve', 'evolving', 'proposal', 'my improvements', 'pending improvements', 'pending changes', 'code changes'] },
  { route: '/goals', label: 'goal engine', keywords: ['goal', 'goals', 'goal engine', 'objectives'] },
  { route: '/skills', label: 'skill library', keywords: ['skill', 'skills', 'skill library', 'abilities'] },
  { route: '/memory', label: 'memory insights', keywords: ['memory', 'memories', 'memory insights', 'what you remember'] },
  { route: '/cognitive-memory', label: 'cognitive memory', keywords: ['cognitive memory', 'memory explorer', 'deep memory'] },
  { route: '/optimization', label: 'optimization dashboard', keywords: ['optimization', 'optimize', 'optimization dashboard'] },
  { route: '/voice', label: 'voice chat', keywords: ['voice chat', 'voice', 'talk to you', 'conversation'] },
  { route: '/agents', label: 'agent dashboard', keywords: ['agent', 'agents', 'specialist', 'specialists', 'agent dashboard'] },
  { route: '/capabilities', label: 'capability manager', keywords: ['capabilit', 'capability manager', 'capabilities'] },
  { route: '/performance', label: 'performance monitor', keywords: ['performance', 'performance monitor', 'metrics'] },
  { route: '/connections', label: 'connections', keywords: ['connections', 'connected apps', 'my apps', 'model picker', 'brain model', 'choose model', 'change model', 'webhook', 'webhooks'] },
  { route: '/knowledge', label: 'knowledge graph', keywords: ['knowledge', 'knowledge graph', 'knowledge base'] },
];

const ACTION_VERBS = /\b(open|open up|show|show me|take me|go to|go|head to|bring up|pull up|launch|navigate to|view|display|let me see|let me check|check your)\b/;

const CLOSE_VERBS = /\b(close|close the|close up|exit|exit the|leave|leave the|back|go back|back out|shut|shut the)\b/;

export function detectNavigationIntent(text) {
  if (!text) return null;
  const q = text.toLowerCase().trim();

  // === CLOSE / EXIT intent — "close evolution center", "exit it",
  // "close it", "go back home". Returns home. ===
  if (CLOSE_VERBS.test(q) && /\b(evolution|it|this|the page|the panel|the center|that)\b/.test(q)) {
    return { route: '/', label: 'home', close: true };
  }
  // "close it", "exit", "go back" on their own
  if (/^(close it|exit|close|go back|back out|close this|exit this)\b/.test(q)) {
    return { route: '/', label: 'home', close: true };
  }

  // Must have an action verb for opening
  if (!ACTION_VERBS.test(q)) return null;

  // "your evolution center", "the evolution center", "evolution center"
  for (const page of PAGE_MAP) {
    for (const kw of page.keywords) {
      if (q.includes(kw)) {
        return { route: page.route, label: page.label };
      }
    }
  }

  return null;
}
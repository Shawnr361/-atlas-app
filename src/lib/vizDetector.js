import { pickVisual } from './vizHistory';
import { detectSimulation, detectSimIntent } from './simEngine';

/**
 * Classifies the best 3D visualization type based on the ACTUAL CONTENT
 * of an ATLAS response (not just keyword matching on the query).
 *
 * Results are passed through anti-repetition logic so the same visual
 * is not shown back-to-back or in close succession.
 *
 * Categories:
 * - Abstract/particle: expressive, nebula, spiral, bloom, constellation, aurora, pulse-grid, tunnel
 * - Geometric: crystal, fractal, mandala, wireframe, lissajous, fibonacci, perlin
 * - Data/charts: bar, line, pie, radar, gauge, scatter, donut, timeline, network
 * - Contextual: weather-sun, weather-cloud, weather-rain, weather-storm, compass
 * - Flow/structure: flow, branch, mindmap, orbital, helix, neural, vortex, wave, shield
 */
export function detectVizType(text, userQuery) {
  if (!text || typeof text !== 'string') return pickVisual('expressive');
  const q = text.toLowerCase().trim();

  // === Generative-visual intent from the USER'S QUERY (highest priority) ===
  // "simulate a dog", "show me a car", "render a tree" etc. always route to the
  // simulation engine — checked against the query, not the response text.
  if (userQuery) {
    const simIntent = detectSimIntent(userQuery);
    if (simIntent) return { sim: true, name: simIntent.name, params: simIntent.params };
  }

  // === Extract all numeric values from the response ===
  const percentMatches = q.match(/\d+(?:\.\d+)?%/g) || [];
  const dollarMatches = q.match(/\$\d+(?:\.\d+)?[kmb]?/g) || [];
  const plainNumberMatches = q.match(/(?<![%$])\b\d+(?:\.\d+)?\b(?!%)/g) || [];
  const allNumbers = [...percentMatches, ...dollarMatches, ...plainNumberMatches];

  const wordCount = q.split(/\s+/).length;
  const isShortAnswer = wordCount <= 40 && allNumbers.length <= 1;

  // === Simulation detection — generative scenarios (rain, fire, city, etc.) ===
  // Checked FIRST so scenario simulations take priority over template visuals.
  const sim = detectSimulation(text);
  if (sim) return { sim: true, name: sim.name, params: sim.params };

  // === Conversational / greetings — pick a random abstract visual ===
  if (/^(hi|hello|hey|greetings|howdy|yo)\b|how are you|how's it going|how do you feel|thank|thanks|thx|good (morning|afternoon|evening)|\bokay\b|\bok\b|\bsure\b|\byes\b|\bno\b|\bcool\b|\bnice\b|\bgreat\b|\bawesome\b|bye|goodbye|see you|what's up|whats up/i.test(q)) {
    return pickVisual(['expressive', 'nebula', 'bloom', 'constellation', 'aurora'][Math.floor(Math.random() * 5)]);
  }

  // === Weather context → contextual weather visuals (checked BEFORE date/time
  // so "It's 3pm and skies are clear" gets a sun visual, not a compass).
  // Pick the scene from what the reply actually says: a reported temperature or
  // an explicit weather word. A bare temperature must NOT always mean sun —
  // cold weather should look cold (clouds), not sunny. ===
  const tempMatch = q.match(/(-?\d+(?:\.\d+)?)\s*°?\s*(?:c\b|celsius|degrees?)/);
  const temp = tempMatch ? parseFloat(tempMatch[1]) : null;
  const coldWords = /\b(cold|chilly|freezing|frosty|frost|snow|snowy|snowing|winter|harmattan|icy|cool out)\b/.test(q);
  const hotWords = /\b(sunny|sunshine|clear sky|clear out|bright sun|hot day|heat ?wave|scorching|blazing|sweltering|boiling)\b/.test(q);
  if (/storm|thunder|lightning|tempest|hurricane|stormy|rolling through/.test(q)) return pickVisual('weather-storm');
  if (/rain|drizzle|wet|shower|downpour|umbrella|rainy/.test(q)) return pickVisual('weather-rain');
  if (coldWords || (temp !== null && temp <= 20)) return pickVisual('weather-cloud');
  if (/cloudy|overcast|cloud|foggy|misty|hazy|few clouds/.test(q)) return pickVisual('weather-cloud');
  if (hotWords || (temp !== null && temp >= 29)) return pickVisual('weather-sun');

  // === Date / time / factual answers ===
  const isDateTime = /\b(today is|current time|the (time|date) is|the date is|it is|it's|right now is)\b/.test(q)
    || /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(q)
    || /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/.test(q)
    || /\b\d{1,2}:\d{2}\s*(am|pm)?\b/i.test(q);

  if (isDateTime && allNumbers.length <= 2) {
    return pickVisual(['expressive', 'compass', 'constellation', 'aurora', 'nebula'][Math.floor(Math.random() * 5)]);
  }

  // === Direction / navigation / location → compass ===
  if (/direction|north|south|east|west|navigate|compass|location|where am i|heading|bearing/.test(q)) return pickVisual('compass');

  // === Single percentage or score → gauge ===
  const hasSinglePercent = percentMatches.length === 1 && dollarMatches.length === 0;
  const hasSingleScore = /score (of|is)|accuracy (of|is)|rating (of|is)|level (of|is)|efficiency (of|is)/.test(q)
    && allNumbers.length <= 2;
  if (hasSinglePercent || hasSingleScore) return pickVisual('gauge');

  // === Multiple comparable numeric values → data charts ===
  const hasMultipleNumbers = allNumbers.length >= 3
    || (allNumbers.length >= 2 && (dollarMatches.length >= 2 || percentMatches.length >= 2));

  if (hasMultipleNumbers) {
    if (/trend|growth|forecast|predict|future|projection|trajectory|outlook|over time|history of|increase|decrease|rose|fell|climb|decline/.test(q)) return pickVisual('line');
    if (/timeline|schedule|roadmap|milestone|phase|stage|chronolog|sequenc|step \d|period/.test(q)) return pickVisual('timeline');
    if (/distribution|breakdown|share|segment|portion|ratio|split|demographic/.test(q)) return pickVisual('pie');
    if (/scatter|correlation|plot|data point|cluster/.test(q)) return pickVisual('scatter');
    if (/donut|ring chart|proportion/.test(q)) return pickVisual('donut');
    return pickVisual('bar');
  }

  // === Timeline / sequence ===
  if (/timeline|schedule|roadmap|milestone|calendar|phase \d|stage \d|chronolog|first.*then|step.*(1|2|3)/.test(q)) return pickVisual('timeline');

  // === Trend / forecast ===
  if (/trend|growth|forecast|predict|future|projection|trajectory|outlook|over time/.test(q)) return pickVisual('line');

  // === Relational / network ===
  if (/network|connection|relationship|linked to|relates to|node|topology|graph|ecosystem|depends on|connected to/.test(q)) return pickVisual('network');

  // === Risk / security → shield ===
  if (/risk|warning|danger|threat|alert|critical|vulnerab|issue|problem|concern|security|protect|defend|attack|breach/.test(q)) return pickVisual('shield');

  // === Decision / branching ===
  if (/option|choice|decision|branch|alternative|either.*or|should i|which one|which.*better|path|route|strategy|approach/.test(q)) return pickVisual('branch');

  // === Process / flow ===
  if (/process|flow|pipeline|workflow|procedure|sequence|how.*work|how.*do|step by|methodology|method/.test(q)) return pickVisual('flow');

  // === Structure / architecture → wireframe or fractal ===
  if (/structure|architect|framework|building|construct|blueprint|skeleton|foundation|infrastructure|system design/.test(q)) return pickVisual('wireframe');

  // === Fractal / recursion ===
  if (/fractal|recurs|self.similar|infinite|mandelbrot|sierpinski/.test(q)) return pickVisual('fractal');

  // === Mind map / concept ===
  if (/concept|idea|brainstorm|mind ?map|overview|big picture|topic|theme|category/.test(q)) return pickVisual('mindmap');

  // === Mandala / symmetry / art ===
  if (/mandala|symmetr|pattern|sacred geometry|meditat/.test(q)) return pickVisual('mandala');

  // === Hierarchy / layers → orbital ===
  if (/hierarch|layer|level|tier|rank|stack|chain of|organiz|reporting/.test(q)) return pickVisual('orbital');

  // === Evolution / biological → helix ===
  if (/evolv|biolog|genetic|dna|life|organism|adapt|mutate|gene/.test(q)) return pickVisual('helix');

  // === Transformation → vortex ===
  if (/transform|chaos|disrupt|revolu|pivot|reinvent|turbulen|storm/.test(q)) return pickVisual('vortex');

  // === Intelligence / thinking → neural ===
  if (/intelligen|think|brain|neural|cognit|learn|reason|logic|thought|machine learn/.test(q)) return pickVisual('neural');

  // === Communication / signal → wave ===
  if (/signal|communicat|transmit|broadcast|wave|frequency|vibrat|oscillat|resonance/.test(q)) return pickVisual('wave');

  // === Crystal / molecular → crystal ===
  if (/crystal|lattic|molecular|atom|molecule|chemic|bond|element|compound/.test(q)) return pickVisual('crystal');

  // === Space / cosmos → nebula or constellation ===
  if (/space|cosmos|galaxy|star|nebula|universe|astronom|planet|orbit/.test(q)) return pickVisual('nebula');

  // === Spiral / galaxy → spiral ===
  if (/spiral|galaxy|swirl|pinwheel|galactic/.test(q)) return pickVisual('spiral');

  // === Fibonacci / golden ratio ===
  if (/fibonacci|golden ratio|golden spiral|phi\b|nature.*pattern/.test(q)) return pickVisual('fibonacci');

  // === Lissajous / parametric / mathematical ===
  if (/lissajous|parametric|curve|harmonic/.test(q)) return pickVisual('lissajous');

  // === Perlin / noise / field ===
  if (/perlin|noise|field|gradient|terrain|landscape|topograph/.test(q)) return pickVisual('perlin');

  // === Bloom / flower / growth ===
  if (/bloom|flower|grow|blossom|petal|spring/.test(q)) return pickVisual('bloom');

  // === Tunnel / journey / depth ===
  if (/tunnel|journey|depth|dive|descent|portal|wormhole/.test(q)) return pickVisual('tunnel');

  // === Pulse / rhythm / energy grid ===
  if (/pulse|rhythm|beat|energy.*grid|lattice.*pulse/.test(q)) return pickVisual('pulse-grid');

  // === Full cross-category pool — ensures every response gets a distinct, varied visual ===
  const FULL_POOL = [
    // abstract / particle
    'expressive', 'nebula', 'spiral', 'aurora', 'constellation', 'bloom', 'pulse-grid', 'tunnel',
    // geometric
    'mandala', 'fibonacci', 'lissajous', 'perlin', 'fractal', 'crystal',
    // flow / structure
    'orbital', 'helix', 'neural', 'vortex', 'wave',
    // data
    'radar', 'gauge', 'scatter',
    // contextual
    'compass',
  ];

  // === Short key fact → varied cross-category pick ===
  if (isShortAnswer && allNumbers.length <= 1) {
    return pickVisual(FULL_POOL[Math.floor(Math.random() * FULL_POOL.length)]);
  }

  // === Default: pick from the full cross-category pool ===
  return pickVisual(FULL_POOL[Math.floor(Math.random() * FULL_POOL.length)]);
}

/**
 * Detects panel-summoning voice commands.
 * Returns the panel key or null.
 */
export function detectPanelCommand(query) {
  const q = query.toLowerCase();
  if (/\b(show|open|display|view|expand)\b.*\bgoals?\b|\bgoals?\b.*\b(show|open|display)\b/.test(q)) return 'goals';
  if (/\b(show|open|display|view|expand)\b.*\bskills?\b|\bskills?\b.*\b(show|open|display)\b/.test(q)) return 'skills';
  if (/\b(show|open|display|view|expand)\b.*\bmemor|\bmemor.*\b(show|open|display)\b/.test(q)) return 'memory';
  if (/\b(show|open|display|view|expand)\b.*\boptim|\boptim.*\b(show|open|display)\b/.test(q)) return 'optimize';
  return null;
}
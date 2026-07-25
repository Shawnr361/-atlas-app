/**
 * ATLAS Nanotech Engine
 *
 * The digital nanotech machine — analyzes ANY response text and extracts
 * a visual subject to simulate. Every ATLAS response gets a 3D nanobot
 * swarm render. If the response mentions "a dog", nanobots form a dog.
 * If it mentions "a rocket", nanobots form a rocket. If it's abstract,
 * nanobots form an evolving ambient sculpture.
 *
 * This is the always-on layer between the conversation pipeline and the
 * visualizer — it guarantees no response ever appears without a 3D render.
 */
import { detectSimIntent, detectSimulation } from '@/lib/simEngine';
import { matchReferenceSilhouette } from '@/lib/silhouetteLibrary';
import { getLearnedSpec, setCreativeDirection } from '@/lib/swarmSilhouette';
import { pickCreativeSubject, isAbstractSubject, wasRecentlyUsed, trackSubject, pickFreshFromPool } from '@/lib/nanotechCreativity';
import { generateRenderThought, shouldShareImprovementThought, generateImprovementThought } from '@/lib/atlasThoughts';
import { getCreativeDirection, applyCreativeToSwarm } from '@/lib/creativeSpecialists';

/**
 * Analyzes a response text and the original user query to determine
 * what the nanobots should assemble into.
 *
 * Returns { vizType, simParams } where vizType is either:
 *   - 'sim:swarm-morph' with a subject for LLM-driven shape inference
 *   - 'sim:<profile>' for known simulation profiles (rain, fire, etc.)
 *   - a template viz type ('expressive', 'nebula', etc.) as fallback
 *
 * @param {string} responseText - The actual AI response text
 * @param {string} userQuery - The original user query
 * @returns {{ vizType: string, simParams: object|null }}
 */
export function analyzeForNanotech(responseText, userQuery) {
  const result = _analyzeForNanotech(responseText, userQuery);
  if (!result) return result;

  // === Attach ATLAS's own thought to every render ===
  const subject = result.simParams?.subject || result.vizType || 'thought';
  const abstract = isAbstractSubject(subject);
  const creative = abstract || wasRecentlyUsed(subject);
  result.thought = generateRenderThought(subject, creative, abstract);
  result.isCreative = creative;
  result.isAbstract = abstract;

  // === Creative Specialist Team — every render gets reviewed and
  // enhanced by ATLAS's team of 5 creative specialists (Creative Director,
  // Colorist, FX Artist, Composition Designer, Motion Designer). They
  // apply color grading, mood selection, motion dynamics, and visual
  // effects that improve the render quality with every response. ===
  if (result.simParams && result.vizType?.startsWith('sim:swarm')) {
    const direction = getCreativeDirection(subject, responseText);
    result.simParams.creativeDirection = direction;
    result.simParams.creativeSpecialists = direction.specialistNames;
    // Inject into the swarm generator so applyCreativeToSwarm picks it up
    setCreativeDirection(direction);
  }

  // === Periodically share an improvement thought — ATLAS proactively
  // suggests changes that improve efficiency/performance/goal alignment.
  // She always asks for approval. ===
  if (shouldShareImprovementThought()) {
    result.improvementThought = generateImprovementThought();
  }

  trackSubject(subject);
  return result;
}

function _analyzeForNanotech(responseText, userQuery) {
  if (!responseText || typeof responseText !== 'string') {
    return { vizType: 'expressive', simParams: null };
  }

  // === STAGE -1: ATLAS SELF-RENDER — when the user asks ATLAS to
  // render her own form/avatar/herself, route directly to swarm-morph
  // with a clean subject. This is checked BEFORE everything else so
  // "her own" / "herself" always produces her avatar, never garbled
  // extracted text. ===
  if (userQuery) {
    const selfSubject = detectAtlasSelfSubject(userQuery);
    if (selfSubject) {
      return {
        vizType: 'sim:swarm-morph',
        simParams: {
          subject: selfSubject,
          query: userQuery,
          swarm: null,
          isAtlasSelf: true,
        },
      };
    }
  }

  // === STAGE 0: Nanobot render directive — "nanobots render X",
  // "her nanobots should render X", "your nanobots render X" ===
  // This is the highest priority: the user is explicitly asking for a
  // 3D nanobot swarm render. Extract the subject and route to swarm-morph.
  if (userQuery) {
    const q = userQuery.toLowerCase();
    const nanoRenderMatch = q.match(/\b(?:her|your|the|my)?\s*(?:nano\s*bot|nanobots?)\s*(?:should|can|could|will|would|to)?\s*(?:render|display|show|form|build|create|make|assemble|morph|project)\s+(?:a|an|the|me|some|us)?\s*(?:good\s+|nice\s+|beautiful\s+|cool\s+)?(?:display\s+of\s+|render\s+of\s+|visual\s+of\s+)?(.+)/);
    if (nanoRenderMatch) {
      let subject = nanoRenderMatch[1].trim();
      subject = subject.replace(/^(a|an|the)\s+/, '').trim();
      subject = subject.replace(/[.?!]$/, '').trim();
      if (subject.length > 1) {
        return {
          vizType: 'sim:swarm-morph',
          simParams: {
            subject,
            query: userQuery,
            swarm: null,
          },
        };
      }
    }

    // Generic "render a X" without "image" — also nanobot 3D render
    const renderMatch = q.match(/\brender\s+(?:a|an|the|me|some)?\s*(?:good\s+|nice\s+)?(?:display\s+of\s+|visual\s+of\s+)?(.+)/);
    if (renderMatch && !/\b(image|picture|photo)\b/.test(q)) {
      let subject = renderMatch[1].trim();
      subject = subject.replace(/^(a|an|the)\s+/, '').trim();
      subject = subject.replace(/[.?!]$/, '').trim();
      if (subject.length > 1) {
        return {
          vizType: 'sim:swarm-morph',
          simParams: {
            subject,
            query: userQuery,
            swarm: null,
          },
        };
      }
    }
  }

  // === STAGE 1: Check for explicit sim intent in the user's query ===
  // "simulate a dog", "show me a car", "render a tree" — highest priority
  // Also does a direct SIM_PROFILES scan on the full query so keywords like
  // "storm" are caught even in complex phrasings.
  if (userQuery) {
    // Direct SIM_PROFILES scan — catches "storm" anywhere in the query
    const directSim = detectSimulation(userQuery.toLowerCase());
    if (directSim) {
      return {
        vizType: 'sim:' + directSim.name,
        simParams: directSim.params,
      };
    }

    const simIntent = detectSimIntent(userQuery);
    if (simIntent) {
      return {
        vizType: 'sim:' + simIntent.name,
        simParams: simIntent.params,
      };
    }
  }

  // === STAGE 2: Extract a visual subject from the RESPONSE text ===
  // This is the key upgrade — every response gets analyzed for a noun
  // or concept that nanobots can form into, even without explicit
  // "simulate" phrasing.
  const subject = extractVisualSubject(responseText, userQuery);
  if (subject) {
    return {
      vizType: 'sim:swarm-morph',
      simParams: {
        subject,
        query: userQuery || responseText.substring(0, 200),
        swarm: null,
      },
    };
  }

  // === STAGE 3: Always produce a swarm render — never just 'ambient'.
  // When no specific visual subject is found, derive an abstract concept
  // from the response so nanobots always form a 3D illustration.
  return {
    vizType: 'sim:swarm-morph',
    simParams: {
      subject: deriveAbstractSubject(responseText, userQuery),
      query: userQuery || responseText.substring(0, 200),
      swarm: null,
    },
  };
}

/**
 * Derives an abstract visual subject from response text when no concrete
 * noun was found. Ensures every response gets a 3D nanobot illustration.
 */
function deriveAbstractSubject(responseText, userQuery) {
  const text = (responseText + ' ' + (userQuery || '')).toLowerCase();

  // Topic-aware creative pools — each topic has multiple creative subjects
  // so the same type of response produces DIFFERENT visual forms each time.
  const TOPIC_POOLS = {
    data: ['data stream', 'quantum lattice', 'crystalline data bloom', 'information cascade', 'metric spiral', 'statistical nebula', 'binary waterfall', 'data crystal spire'],
    time: ['time spiral', 'temporal vortex', 'chronological helix', 'hourglass bloom', 'eternity loop', 'clockwork bloom', 'temporal fern', 'moment cascade'],
    goal: ['goal beacon', 'ascent trajectory', 'summit crystal', 'destination star', 'achievement bloom', 'victory spire', 'milestone blossom', 'progress helix'],
    knowledge: ['neural bloom', 'knowledge tree', 'cognitive spiral', 'memory palace', 'thought lattice', 'wisdom cascade', 'insight blossom', 'learning spire'],
    weather: ['storm crystal', 'aurora cascade', 'wind spiral', 'cloud formation', 'tempest bloom', 'raindrop lattice', 'lightning blossom', 'weather helix'],
    energy: ['power helix', 'electric bloom', 'plasma vortex', 'spark cascade', 'energy matrix', 'fusion blossom', 'kinetic spiral', 'charge lattice'],
    music: ['sound spiral', 'harmonic bloom', 'frequency lattice', 'resonance ripple', 'wave echo', 'rhythm cascade', 'melody blossom', 'acoustic helix'],
    space: ['cosmic whirlpool', 'stellar nursery', 'nebula bloom', 'orbital dance', 'galactic spiral', 'celestial cascade', 'starlight blossom', 'cosmic lattice'],
    growth: ['evolution spiral', 'bloom cascade', 'rising helix', 'expanding fractal', 'growth crystal', 'blossom spire', 'ascent bloom', 'flourishing lattice'],
    network: ['connection web', 'node lattice', 'link cascade', 'topology bloom', 'network spiral', 'mesh blossom', 'signal cascade', 'circuit helix'],
    greeting: ['welcome bloom', 'greeting pulse', 'hello spiral', 'warm cascade', 'radiant greeting', 'handshake blossom', 'arrival spire', 'greeting aurora'],
    code: ['algorithm lattice', 'logic crystal', 'program flow', 'syntax bloom', 'code spiral', 'binary cascade', 'function blossom', 'compile helix'],
    money: ['wealth bloom', 'value spiral', 'currency cascade', 'prosperity crystal', 'abundance bloom', 'fortune spire', 'prosperity helix', 'value blossom'],
    health: ['pulse bloom', 'vital spiral', 'life crystal', 'heartbeat wave', 'wellness bloom', 'vitality cascade', 'healing blossom', 'wellness spire'],
    travel: ['journey spiral', 'directional bloom', 'route lattice', 'compass cascade', 'path crystal', 'voyage blossom', 'horizon spire', 'trail helix'],
  };

  const topicChecks = [
    ['data', /\b(data|number|statistic|metric|revenue|expense|profit|cost|calculation|result)\b/],
    ['time', /\b(time|clock|hour|minute|schedule)\b/],
    ['goal', /\b(goal|target|objective|aim)\b/],
    ['knowledge', /\b(knowledge|learn|memory|remember|think|brain|cognitive)\b/],
    ['weather', /\b(weather|rain|sun|cloud|storm|wind)\b/],
    ['energy', /\b(energy|power|force|strength)\b/],
    ['music', /\b(music|sound|wave|frequency|audio)\b/],
    ['space', /\b(space|star|planet|galaxy|universe|cosmos)\b/],
    ['growth', /\b(grow|growth|evolve|evolution|develop)\b/],
    ['network', /\b(connect|network|link|web|internet)\b/],
    ['greeting', /\b(hello|hi|hey|greet|welcome)\b/],
    ['code', /\b(code|program|function|algorithm|software)\b/],
    ['money', /\b(money|finance|bank|payment|naira|dollar)\b/],
    ['health', /\b(health|body|medical|heart|pulse)\b/],
    ['travel', /\b(travel|road|journey|path|direction)\b/],
  ];

  for (const [topic, regex] of topicChecks) {
    if (regex.test(text)) {
      const pool = TOPIC_POOLS[topic];
      const picked = pickFreshFromPool(pool);
      if (picked) return picked;
    }
  }

  // Ultimate fallback — pick a fully creative subject from the creative pool.
  // This ensures maximum variety: no two abstract renders are ever the same.
  return pickCreativeSubject();
}

/**
 * Extracts a visual subject from response text.
 *
 * Scans for nouns and concepts that the nanobot swarm can assemble into.
 * Checks the reference silhouette library first (known shapes), then
 * looks for generic nouns/phrases that can be passed to the LLM shape
 * inference engine.
 *
 * Returns the subject string, or null if no visual subject is found.
 */
function extractVisualSubject(responseText, userQuery) {
  const text = (responseText + ' ' + (userQuery || '')).toLowerCase();

  // === Check reference silhouette library ===
  // If the response mentions a known subject (dog, car, tree, etc.),
  // the swarm will use the hand-crafted spec for a recognizable shape.
  // Pick a keyword NOT recently used when multiple are present — prevents
  // the same recognizable shape from rendering on consecutive responses.
  const refMatch = matchReferenceSilhouette(text, text);
  if (refMatch) {
    const allKeywords = extractAllMatchingKeywords(text);
    if (allKeywords.length > 0) {
      // Prefer a keyword not in recent history
      const fresh = allKeywords.filter((kw) => !wasRecentlyUsed(kw));
      if (fresh.length > 0) return fresh[0];
      return allKeywords[0];
    }
    return extractMatchingKeyword(text);
  }

  // === Check self-evolving learned spec cache ===
  // If we've previously generated a shape for a subject via LLM,
  // it's cached — reuse it instantly.
  for (const candidate of extractAllNounCandidates(text)) {
    const learned = getLearnedSpec(candidate);
    if (learned) return candidate;
  }

  // === Extract noun phrases for LLM-driven shape inference ===
  // Look for "a X", "an X", "the X" patterns where X is a noun
  const nounPatterns = [
    // "a dog", "a rocket", "a tree" etc.
    /\b(?:a|an|the)\s+([a-z]{3,20})\b/g,
    // "like a X", "like an X" — simile patterns
    /\blike\s+(?:a|an)\s+([a-z]{3,20})\b/g,
    // "imagine a X", "picture a X", "think of a X"
    /\b(?:imagine|picture|think of|visualize)\s+(?:a|an)\s+([a-z]{3,20})\b/g,
  ];

  const candidates = [];
  for (const pattern of nounPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const word = match[1];
      if (isVisualNoun(word)) {
        candidates.push(word);
      }
    }
  }

  if (candidates.length > 0) {
    // Pick the first candidate NOT recently used — prevents the same
    // render from repeating when responses share common nouns.
    const fresh = candidates.filter((c) => !wasRecentlyUsed(c));
    if (fresh.length > 0) return fresh[0];
    return candidates[0];
  }

  // === Check for abstract concepts in the response ===
  // Emotions, states, natural phenomena — these get evocative swarm shapes
  const abstractMatch = text.match(/\b(happiness|joy|love|peace|calm|anger|fear|sadness|energy|power|chaos|order|growth|decay|time|space|infinity|life|death|hope|dream|memory|wisdom)\b/);
  if (abstractMatch) {
    return abstractMatch[1];
  }

  return null;
}

/**
 * Extracts all noun candidates from text — used to check against
 * the learned spec cache.
 */
function extractAllNounCandidates(text) {
  const candidates = [];
  const patterns = [
    /\b(?:a|an|the)\s+([a-z]{3,20})\b/g,
    /\blike\s+(?:a|an)\s+([a-z]{3,20})\b/g,
  ];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (isVisualNoun(match[1])) {
        candidates.push(match[1]);
      }
    }
  }
  return candidates;
}

/**
 * Extracts ALL matching keywords from text — used to find alternatives
 * when the first match was recently rendered, preventing repetition.
 */
function extractAllMatchingKeywords(text) {
  const keywords = extractMatchingKeywordList();
  const matches = [];
  for (const kw of keywords) {
    if (text.includes(kw)) matches.push(kw);
  }
  return matches;
}

/**
 * Extracts the matching keyword from text that corresponds to a
 * reference silhouette entry.
 */
function extractMatchingKeywordList() {
  return [
    'butterfly', 'moth', 'bird', 'sparrow', 'eagle', 'hawk', 'crow', 'pigeon', 'owl',
    'dog', 'puppy', 'wolf', 'fox', 'cat', 'kitten', 'feline', 'lion', 'tiger', 'leopard',
    'cheetah', 'panther', 'horse', 'pony', 'stallion', 'mare', 'donkey', 'zebra',
    'fish', 'shark', 'whale', 'dolphin', 'salmon', 'tuna',
    'car', 'vehicle', 'automobile', 'sedan', 'truck', 'lorry',
    'tree', 'oak', 'pine', 'maple', 'birch', 'palm',
    'flower', 'rose', 'tulip', 'daisy', 'sunflower', 'blossom', 'bloom',
    'person', 'human', 'man', 'woman', 'boy', 'girl', 'people', 'walker', 'runner',
    'rocket', 'missile', 'shuttle', 'spaceship', 'plane', 'airplane', 'helicopter',
    'boat', 'ship', 'sailboat', 'submarine',
    'house', 'building', 'tower', 'castle', 'cabin', 'skyscraper',
    'mountain', 'volcano', 'island', 'pyramid', 'bridge',
    'sword', 'shield', 'crown', 'crystal', 'diamond', 'gem',
    'heart', 'brain', 'skull', 'hand', 'eye',
    'key', 'clock', 'guitar', 'piano', 'drum',
    'cup', 'bottle', 'book', 'chair', 'table', 'lamp',
    'phone', 'computer', 'robot', 'camera', 'telescope',
    'sun', 'moon', 'planet', 'star', 'galaxy', 'comet',
    'dna', 'helix', 'atom', 'molecule', 'cell',
    'wave', 'spiral', 'sphere', 'cube', 'pyramid shape',
    'atlas', 'avatar', 'herself', 'yourself',
  ];
}

function extractMatchingKeyword(text) {
  const keywords = extractMatchingKeywordList();
  for (const kw of keywords) {
    if (text.includes(kw)) return kw;
  }
  return null;
}

/**
 * Checks if a word is likely a visual noun (something nanobots can form).
 * Filters out common non-visual words.
 */
function isVisualNoun(word) {
  const NON_VISUAL = new Set([
    'the', 'and', 'but', 'for', 'not', 'you', 'are', 'was', 'were', 'have',
    'has', 'had', 'will', 'would', 'could', 'should', 'may', 'might', 'must',
    'can', 'about', 'after', 'before', 'between', 'through', 'during',
    'this', 'that', 'these', 'those', 'what', 'which', 'who', 'whom',
    'when', 'where', 'why', 'how', 'some', 'many', 'much', 'more', 'most',
    'very', 'just', 'only', 'even', 'still', 'also', 'only', 'too',
    'thing', 'stuff', 'something', 'anything', 'nothing', 'everything',
    'time', 'day', 'week', 'month', 'year', 'moment', 'minute', 'hour',
    'good', 'great', 'nice', 'cool', 'fine', 'okay', 'sure', 'right',
    'wrong', 'true', 'false', 'real', 'fake', 'new', 'old', 'big', 'small',
    'long', 'short', 'high', 'low', 'fast', 'slow', 'hot', 'cold',
    'here', 'there', 'now', 'then', 'always', 'never', 'sometimes',
    'person', 'people', 'world', 'life', 'way', 'part', 'kind', 'sort',
    'same', 'different', 'other', 'another', 'such', 'own', 'same',
    'able', 'unable', 'sure', 'certain', 'possible', 'impossible',
    'able', 'lot', 'bit', 'deal', 'matter', 'fact', 'case', 'point',
    'reason', 'cause', 'effect', 'result', 'outcome', 'end', 'beginning',
    'middle', 'start', 'finish', 'level', 'degree', 'extent', 'range',
    'area', 'place', 'space', 'room', 'field', 'ground', 'side',
    'work', 'job', 'task', 'role', 'duty', 'function', 'purpose',
    'idea', 'thought', 'concept', 'notion', 'view', 'opinion', 'belief',
    'question', 'answer', 'response', 'reply', 'comment', 'statement',
    'message', 'word', 'text', 'line', 'sentence', 'paragraph',
    'section', 'chapter', 'book', 'page', 'story', 'tale',
    'name', 'title', 'label', 'tag', 'mark', 'sign', 'symbol',
    'image', 'picture', 'photo', 'video', 'audio', 'sound', 'voice',
    'light', 'dark', 'color', 'shade', 'tone', 'hue',
    'air', 'wind', 'water', 'fire', 'earth', 'ground',
  ]);
  if (NON_VISUAL.has(word)) return false;
  if (word.length < 4) return false;
  return true;
}

/**
 * Determines whether a response should get a swarm render vs a template viz.
 * Used to decide if the nanotech engine should activate its swarm mode.
 *
 * Returns true if the response content is rich enough for a swarm render.
 */
export function shouldUseSwarm(responseText, userQuery) {
  const subject = extractVisualSubject(responseText, userQuery);
  return subject !== null;
}

/**
 * Detects if the user is asking ATLAS to render HER OWN FORM — herself,
 * her own avatar, her own 3D animation, etc.
 *
 * Returns 'ATLAS herself' if detected, null otherwise.
 * Used to override the extracted subject so it's clean for the response
 * text and routes to the ATLAS_AVATAR silhouette.
 */
export function detectAtlasSelfSubject(text) {
  if (!text || typeof text !== 'string') return null;
  const q = text.toLowerCase();

  // Must have a render/3d/nanobot context
  const hasRenderContext = /\b(nanobots?|3d|3-d|render|visualize|simulate|animation|display|form|project|holographic?)\b/.test(q);
  if (!hasRenderContext) return null;

  // Patterns indicating the user wants ATLAS to render HER OWN form
  const SELF_PATTERNS = [
    /\b(?:her|your|the|my)\s+own\b/,
    /\bherself\b/,
    /\byourself\b/,
    /\batlas\s+(?:herself|self|own|avatar|form)\b/,
    /\b(?:her|your)\s+(?:avatar|form|self)\b/,
    /\bof\s+(?:her|your)\s+own\b/,
    /\batlas\s+own\b/,
    /\brender\s+(?:her|your|atlas|herself|yourself)\b/,
    /\bmy\s+own\s+(?:form|avatar|self|body)\b/,
  ];

  for (const pattern of SELF_PATTERNS) {
    if (pattern.test(q)) return 'ATLAS herself';
  }
  return null;
}
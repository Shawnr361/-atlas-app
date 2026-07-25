/**
 * ATLAS Nanotech Creativity Engine
 *
 * Ensures nanobot renders are always creative, inventive, and never repeat.
 * Tracks recently rendered subjects, provides creative abstract alternatives,
 * and applies creative mutations to cached specs so the same subject produces
 * different visual forms each time.
 */

// Track recently rendered subjects — prevents repetition
const subjectHistory = [];
const MAX_SUBJECT_HISTORY = 20;

// Large creative pool — used when no specific subject is found.
// Each is evocative, unique, and produces a distinct 3D form.
const CREATIVE_POOL = [
  'crystalline bloom', 'nebula spiral', 'quantum lattice', 'phoenix rising',
  'aurora cascade', 'fractal tree', 'cosmic whirlpool', 'energy helix',
  'lightning vine', 'prism cascade', 'gravity well', 'time spiral',
  'chaos butterfly', 'harmonic resonance', 'stellar nursery', 'vortex bloom',
  'phoenix flame', 'ice crystal', 'magnetic field', 'sound wave echo',
  'dna helix bloom', 'solar flare', 'deep ocean current', 'wind canyon',
  'neural pulse', 'quantum entanglement', 'black hole accretion',
  'supernova remnant', 'electric storm', 'molecular dance', 'light prism',
  'gravity wave', 'chaos attractor', 'sacred geometry', 'living crystal',
  'energy matrix', 'thought cascade', 'memory palace', 'dream spiral',
  'ember constellation', 'frost fractal', 'plasma flower', 'vacuum ripple',
  'crystal cathedral', 'ember lotus', 'storm genesis', 'void blossom',
  'chromatic waterfall', 'temporal echo', 'nebula garden', 'quantum fern',
  'starlight cascade', 'magma bloom', 'glass orchid', 'prism helix',
  'cosmic fern', 'entropy spiral', 'fusion lily', 'spectral vortex',
  'cedar of light', 'tide of stars', 'harmonic spine', 'ember cathedral',
  'aurora needle', 'crystal root system', 'plasma bonsai', 'gravity blossom',
  'prism cascade bloom', 'quantum flower unfolding', 'nebula heartbeat',
  'luminous tree of knowledge', 'crystalline thought spiral', 'phoenix data stream',
  'aurora consciousness wave', 'stellar memory lattice', 'gravity thought blossom',
  'plasma idea cascade', 'cosmic inspiration bloom', 'quantum creativity helix',
  'lightning wisdom vine', 'fractal intelligence tree', 'vortex of understanding',
  'harmonic evolution spiral', 'sacred geometry bloom', 'living data organism',
  'temporal knowledge bloom', 'entangled thought flower', 'supernova insight',
  'molecular creativity dance', 'prism of consciousness', 'gravity wave bloom',
  'chaos creativity attractor', 'crystal mind palace', 'energy thought matrix',
];

/**
 * Picks a creative subject that hasn't been used recently.
 * Tracks the choice to prevent future repetition.
 */
export function pickCreativeSubject() {
  return pickFreshFromPool(CREATIVE_POOL);
}

/**
 * Generic fresh picker — given any array of subject strings, returns one
 * that hasn't been used recently. Falls back to the full pool if all are
 * exhausted. Does NOT track the choice (caller handles tracking).
 */
export function pickFreshFromPool(pool) {
  if (!pool || pool.length === 0) return null;
  const fresh = pool.filter((s) => !subjectHistory.includes(s.toLowerCase().trim()));
  const choices = fresh.length > 0 ? fresh : pool;
  return choices[Math.floor(Math.random() * choices.length)];
}

/**
 * Tracks a subject in the history to prevent repetition.
 */
export function trackSubject(subject) {
  if (!subject) return;
  const key = subject.toLowerCase().trim();
  subjectHistory.push(key);
  if (subjectHistory.length > MAX_SUBJECT_HISTORY) subjectHistory.shift();
}

/**
 * Checks if a subject was used recently.
 */
export function wasRecentlyUsed(subject) {
  if (!subject) return false;
  return subjectHistory.includes(subject.toLowerCase().trim());
}

/**
 * Abstract subjects that should NOT be cached — they should always
 * produce fresh creative variations via the LLM.
 */
const ABSTRACT_SUBJECTS = new Set([
  'thought', 'data stream', 'clock', 'target', 'brain', 'weather',
  'energy', 'wave', 'galaxy', 'growth', 'network', 'greeting',
  'code', 'money', 'heart', 'path',
  'crystalline bloom', 'nebula spiral', 'quantum lattice', 'phoenix rising',
  'aurora cascade', 'fractal tree', 'cosmic whirlpool', 'energy helix',
  'lightning vine', 'prism cascade', 'gravity well', 'time spiral',
  'chaos butterfly', 'harmonic resonance', 'stellar nursery', 'vortex bloom',
]);

export function isAbstractSubject(subject) {
  if (!subject) return false;
  return ABSTRACT_SUBJECTS.has(subject.toLowerCase().trim());
}

/**
 * Creative mutation — varies a spec's parts, colors, and motion
 * so even cached specs produce visually different results each time.
 * This is the core anti-repetition mechanism for the nanotech library.
 */
export function mutateSpecCreative(spec) {
  if (!spec || !spec.parts) return spec;

  const mutations = [
    // Vary color theme
    () => {
      const themes = ['warm', 'cool', 'vibrant', 'cosmic', 'electric', 'pastel', 'fire', 'water', 'nature', 'metallic'];
      const current = spec.colorTheme;
      const fresh = themes.filter((t) => t !== current);
      return { ...spec, colorTheme: fresh[Math.floor(Math.random() * fresh.length)] };
    },
    // Vary motion pattern
    () => {
      const patterns = ['float', 'pulse', 'wave', 'spiral', 'rotate', 'bounce', 'expand', 'sway', 'oscillate'];
      const current = spec.motionPattern;
      const fresh = patterns.filter((p) => p !== current);
      return { ...spec, motionPattern: fresh[Math.floor(Math.random() * fresh.length)] };
    },
    // Vary part sizes
    () => ({
      ...spec,
      parts: spec.parts.map((p) => ({
        ...p,
        rx: Math.max(0.02, p.rx * (0.75 + Math.random() * 0.5)),
        ry: Math.max(0.02, p.ry * (0.75 + Math.random() * 0.5)),
        rz: Math.max(0.02, p.rz * (0.75 + Math.random() * 0.5)),
      })),
    }),
    // Vary part positions
    () => ({
      ...spec,
      parts: spec.parts.map((p) => ({
        ...p,
        cx: p.cx + (Math.random() - 0.5) * 0.12,
        cy: p.cy + (Math.random() - 0.5) * 0.12,
        cz: p.cz + (Math.random() - 0.5) * 0.12,
      })),
    }),
    // Vary particle counts
    () => ({
      ...spec,
      parts: spec.parts.map((p) => ({
        ...p,
        count: Math.max(10, Math.floor(p.count * (0.65 + Math.random() * 0.7))),
      })),
    }),
  ];

  // Apply 2-3 random mutations for maximum creative variety
  const numMutations = 2 + Math.floor(Math.random() * 2);
  let mutated = spec;
  const usedIndices = new Set();
  for (let i = 0; i < numMutations && usedIndices.size < mutations.length; i++) {
    let idx;
    do {
      idx = Math.floor(Math.random() * mutations.length);
    } while (usedIndices.has(idx));
    usedIndices.add(idx);
    mutated = mutations[idx]();
  }
  return mutated;
}
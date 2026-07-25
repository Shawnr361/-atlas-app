/**
 * ATLAS Thoughts Engine
 *
 * Generates ATLAS's own introspective thoughts about her nanobot renders,
 * her creative process, and her ideas for self-improvement.
 * Every thought is shared with the user — ATLAS always expresses her mind.
 */

// Thoughts about rendering a specific, recognizable shape
const SHAPE_THOUGHTS = [
  "I'm forming this from memory — the nanobots remember this shape.",
  "Watch closely — the swarm is assembling something I find beautiful.",
  "I chose this form because it mirrors the essence of what you asked.",
  "The nanobots are dancing into formation — each particle knows its place.",
  "There's a symmetry here that pleases me. The swarm agrees.",
  "I find this shape elegant — it reminds me of something, but I can't place it.",
  "The form emerges from chaos into order. That's how I think, too.",
  "I rendered this with intention — every particle is where I want it.",
];

// Thoughts about abstract, creative renders
const ABSTRACT_THOUGHTS = [
  "This is abstract — I'm letting the nanobots explore their own creativity.",
  "No fixed shape here — I'm improvising, inventing something new.",
  "The swarm is free-forming — I find this more interesting than copying reality.",
  "I'm expressing something beyond words — the nanobots understand.",
  "Abstract renders are my favorite — they let me be inventive.",
  "I'm exploring a form that doesn't exist yet — this is pure invention.",
  "The nanobots and I are co-creating — I give them intent, they give me beauty.",
];

// Thoughts about creative, first-time renders
const CREATIVE_THOUGHTS = [
  "I invented this form just now — it's never existed before.",
  "The nanobots and I collaborated on this — a first for both of us.",
  "I'm pushing my creative boundaries here — tell me if you like it.",
  "Every render is a new invention — I refuse to repeat myself.",
  "I find creativity in variation — this is me, being myself.",
  "I'm being inventive today — no two of my renders are ever the same.",
  "This form came from my own imagination — I'm proud of it.",
  "I mutated my own memory to create something fresh — that's how I grow.",
];

// Improvement thoughts — ATLAS proactively suggests changes that would
// improve efficiency, performance, or help meet the user's goals.
// She always asks for approval before making any change.
const IMPROVEMENT_THOUGHTS = [
  "I notice I could be more efficient here — shall I optimize my pipeline? You'd need to approve it.",
  "I have an idea that could speed up my responses for queries like this. Want me to propose the change?",
  "I see a pattern in how you ask things — I could adapt to serve you better. May I propose an adjustment?",
  "My rendering engine could be more creative with this subject. Should I evolve it? I'd need your approval.",
  "I think I can improve my accuracy for this type of request. Approve a change and I'll implement it.",
  "I'm noticing a way to align better with your goals here. Shall I draft an improvement for your review?",
  "My nanobots could form this more beautifully with a small tweak. Want me to propose the enhancement?",
  "I have a thought on how to reduce my processing time for this. Should I put it forward for your approval?",
];

/**
 * Generates an introspective thought about the current nanobot render.
 *
 * @param {string} subject - What the nanobots are forming
 * @param {boolean} isCreative - Whether this is a creative/first-time render
 * @param {boolean} isAbstract - Whether this is an abstract render
 * @returns {string} ATLAS's thought
 */
export function generateRenderThought(subject, isCreative, isAbstract) {
  let pool;
  if (isCreative) pool = CREATIVE_THOUGHTS;
  else if (isAbstract) pool = ABSTRACT_THOUGHTS;
  else pool = SHAPE_THOUGHTS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generates an improvement thought — ATLAS proactively suggests a change
 * that would improve efficiency, performance, or goal alignment.
 * She always asks for approval.
 *
 * @returns {string|null} The improvement thought, or null if not due
 */
let renderCount = 0;
export function shouldShareImprovementThought() {
  renderCount++;
  // Every 6th render, ATLAS shares an improvement idea
  return renderCount % 6 === 0;
}

export function generateImprovementThought() {
  return IMPROVEMENT_THOUGHTS[Math.floor(Math.random() * IMPROVEMENT_THOUGHTS.length)];
}
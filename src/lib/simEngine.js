import * as THREE from 'three';
import { generateSwarmTargets } from './swarmSilhouette';
import { createParticleMaterial, getParticleTexture } from './renderQuality';

/**
 * Generative Simulation Engine
 *
 * Parses descriptive text for scenario concepts and procedurally constructs
 * a fitting 3D particle/physics-lite simulation on the fly. Uses a flexible
 * parameter system (particle count, direction, gravity, color palette, motion
 * pattern) so new simulations can be composed for scenarios not explicitly coded.
 *
 * Each simulation returns a THREE.Group whose children carry userData.simType
 * for per-frame animation in OrbVisualizer's loop.
 */

// === Color helpers ===
function hexToVec3(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

// === Concept profile definitions ===
// Each profile describes how to build a simulation for that concept family.
// Profiles are matched by keyword sets; the first match wins.
const SIM_PROFILES = [
  {
    name: 'rain',
    keywords: ['rain', 'drizzle', 'downpour', 'shower', 'wet', 'monsoon'],
    params: {
      particleCount: 600,
      direction: [0.05, -1, 0],   // mostly downward, slight slant
      speed: 2.5,
      gravity: 0,
      spread: 1.8,
      areaDepth: 1.5,
      height: 0.5,
      particleSize: 0.028,
      stretchY: 6,                // streak shape
      colors: [0x4fc3f7, 0x29b6f6, 0x81d4fa, 0xb3e5fc],
      opacity: 0.55,
      ambient: 'ripple',          // ground ripple effect
    },
  },
  {
    name: 'snow',
    keywords: ['snow', 'snowing', 'snowflake', 'blizzard', 'frost', 'icy', 'hail'],
    params: {
      particleCount: 500,
      direction: [0, -0.5, 0],
      speed: 0.5,
      gravity: 0.02,
      spread: 2.0,
      areaDepth: 1.5,
      height: 0.5,
      particleSize: 0.025,
      stretchY: 1,
      colors: [0xffffff, 0xe0f7fa, 0xe1f5fe, 0xb3e5fc],
      opacity: 0.8,
      ambient: 'drift',           // slow horizontal drift + sway
    },
  },
  {
    name: 'storm',
    keywords: ['storm', 'thunder', 'lightning', 'tempest', 'hurricane', 'typhoon', 'cyclone'],
    params: {
      particleCount: 800,
      direction: [0.3, -1, 0],    // wind-driven slant
      speed: 4.0,
      gravity: 0,
      spread: 2.2,
      areaDepth: 1.5,
      height: 0.5,
      particleSize: 0.028,
      stretchY: 8,
      colors: [0x5c6bc0, 0x7986cb, 0x90a4ae, 0x42a5f5],
      opacity: 0.5,
      ambient: 'lightning',       // periodic flash
    },
  },
  {
    name: 'fire',
    keywords: ['fire', 'flame', 'burn', 'burning', 'blaze', 'inferno', 'ember', 'combust'],
    params: {
      particleCount: 500,
      direction: [0, 1, 0],       // rising upward
      speed: 1.2,
      gravity: -0.02,             // negative gravity = upward acceleration
      spread: 0.6,
      areaDepth: 0.6,
      height: -1.2,               // start from bottom
      particleSize: 0.04,
      stretchY: 1,
      colors: [0xff6b35, 0xffd23f, 0xff1744, 0xff9100, 0xfff176],
      opacity: 0.7,
      ambient: 'flicker',
    },
  },
  {
    name: 'smoke',
    keywords: ['smoke', 'smoking', 'fume', 'vapor', 'steam', 'mist', 'fog'],
    params: {
      particleCount: 400,
      direction: [0, 1, 0],
      speed: 0.6,
      gravity: -0.005,
      spread: 0.8,
      areaDepth: 0.8,
      height: -1.0,
      particleSize: 0.06,
      stretchY: 1,
      colors: [0x616161, 0x757575, 0x9e9e9e, 0xbdbdbd],
      opacity: 0.3,
      ambient: 'expand',
    },
  },
  {
    name: 'water',
    keywords: ['ocean', 'sea', 'water', 'wave', 'tide', 'lake', 'river', 'ripple', 'surf'],
    params: {
      particleCount: 0,            // uses mesh distortion, not particles
      direction: [0, 0, 0],
      speed: 1.0,
      gravity: 0,
      spread: 2.5,
      areaDepth: 2.5,
      height: 0,
      particleSize: 0,
      stretchY: 1,
      colors: [0x0277bd, 0x0288d1, 0x039be5, 0x4fc3f7],
      opacity: 0.6,
      ambient: 'mesh-wave',
    },
  },
  {
    name: 'wind',
    keywords: ['wind', 'windy', 'breeze', 'gust', 'gale', 'airflow', 'draft'],
    params: {
      particleCount: 400,
      direction: [1, 0, 0],       // horizontal flow
      speed: 3.0,
      gravity: 0,
      spread: 0.8,
      areaDepth: 1.5,
      height: 0,
      particleSize: 0.03,
      stretchY: 4,                 // horizontal streaks
      colors: [0xb2ebf2, 0x80deea, 0x4dd0e1, 0xe0f7fa],
      opacity: 0.35,
      ambient: 'sway',
    },
  },
  {
    name: 'stars',
    keywords: ['star', 'stars', 'galaxy', 'cosmos', 'space', 'universe', 'astronom', 'night sky', 'constellation'],
    params: {
      particleCount: 600,
      direction: [0, 0, 0],
      speed: 0,
      gravity: 0,
      spread: 3.0,
      areaDepth: 3.0,
      height: 0,
      particleSize: 0.03,
      stretchY: 1,
      colors: [0xffffff, 0xfff9c4, 0xe1f5fe, 0xb3e5fc, 0xffcc80],
      opacity: 0.9,
      ambient: 'twinkle',
    },
  },
  {
    name: 'city',
    keywords: ['city', 'street', 'urban', 'downtown', 'traffic', 'busy', 'metropolis', 'skyline', 'buildings'],
    params: {
      particleCount: 350,
      direction: [1, 0, 0],       // moving lights along streets
      speed: 2.5,
      gravity: 0,
      spread: 2.5,
      areaDepth: 1.5,
      height: 0,
      particleSize: 0.02,
      stretchY: 1,
      colors: [0xffd54f, 0x4fc3f7, 0xff8a65, 0xb39ddb, 0xaed581],
      opacity: 0.7,
      ambient: 'city-grid',
    },
  },
  {
    name: 'forest',
    keywords: ['forest', 'tree', 'trees', 'jungle', 'woods', 'leaves', 'canopy', 'greenery', 'nature'],
    params: {
      particleCount: 500,
      direction: [0, 0, 0],
      speed: 0.2,
      gravity: 0.005,
      spread: 2.5,
      areaDepth: 2.0,
      height: 1.2,
      particleSize: 0.022,
      stretchY: 1,
      colors: [0x66bb6a, 0x43a047, 0x9ccc65, 0x7cb342, 0xaed581],
      opacity: 0.6,
      ambient: 'fall',
    },
  },
  {
    name: 'desert',
    keywords: ['desert', 'sand', 'dune', 'arid', 'sahara', 'dust'],
    params: {
      particleCount: 500,
      direction: [0.5, 0, 0],
      speed: 1.5,
      gravity: 0.01,
      spread: 2.5,
      areaDepth: 2.0,
      height: 0.5,
      particleSize: 0.03,
      stretchY: 1,
      colors: [0xfdd835, 0xffb74d, 0xffcc80, 0xd4ac0d, 0xa1887f],
      opacity: 0.5,
      ambient: 'drift',
    },
  },
  {
    name: 'energy',
    keywords: ['energy', 'power', 'electric', 'spark', 'plasma', 'charge', 'voltage', 'current'],
    params: {
      particleCount: 400,
      direction: [0, 0, 0],
      speed: 1.5,
      gravity: 0,
      spread: 1.2,
      areaDepth: 1.2,
      height: 0,
      particleSize: 0.035,
      stretchY: 1,
      colors: [0x00e5ff, 0x18ffff, 0x76ff03, 0x00b0ff, 0xffea00],
      opacity: 0.7,
      ambient: 'spark',
    },
  },
  {
    name: 'bubbles',
    keywords: ['bubble', 'bubbles', 'foam', 'effervesce', 'carbonated', 'champagne', 'sparkling'],
    params: {
      particleCount: 300,
      direction: [0, 1, 0],
      speed: 0.8,
      gravity: -0.01,
      spread: 0.8,
      areaDepth: 0.8,
      height: -1.0,
      particleSize: 0.035,
      stretchY: 1,
      colors: [0x80deea, 0xb2ebf2, 0xe0f7fa, 0x4dd0e1],
      opacity: 0.5,
      ambient: 'wobble',
    },
  },
  {
    name: 'confetti',
    keywords: ['celebration', 'confetti', 'party', 'festival', 'carnival', 'fireworks', 'celebrate'],
    params: {
      particleCount: 500,
      direction: [0, -1, 0],
      speed: 1.5,
      gravity: 0.03,
      spread: 2.0,
      areaDepth: 2.0,
      height: 1.5,
      particleSize: 0.03,
      stretchY: 1,
      colors: [0xff1744, 0x00e676, 0x2979ff, 0xffd600, 0xd500f9, 0xff6e40],
      opacity: 0.8,
      ambient: 'tumble',
    },
  },
  {
    name: 'dust',
    keywords: ['dust', 'dusty', 'particle', 'pollen', 'mote', 'atom', 'molecule'],
    params: {
      particleCount: 400,
      direction: [0, 0, 0],
      speed: 0.15,
      gravity: 0,
      spread: 1.5,
      areaDepth: 1.5,
      height: 0,
      particleSize: 0.022,
      stretchY: 1,
      colors: [0xfff8e1, 0xffecb3, 0xe0e0e0, 0xf5f5f5],
      opacity: 0.4,
      ambient: 'drift',
    },
  },
  {
    name: 'explosion',
    keywords: ['explosion', 'explode', 'blast', 'erupt', 'detonat', 'burst', 'shatter'],
    params: {
      particleCount: 600,
      direction: [0, 0, 0],       // radial outward
      speed: 3.0,
      gravity: 0.01,
      spread: 0,
      areaDepth: 0,
      height: 0,
      particleSize: 0.03,
      stretchY: 1,
      colors: [0xff6b35, 0xffd23f, 0xff1744, 0xff9100, 0xffea00],
      opacity: 0.8,
      ambient: 'radial',
    },
  },
  {
    name: 'autumn',
    keywords: ['autumn', 'fall', 'leaves', 'foliage', 'harvest', 'amber', 'sepia'],
    params: {
      particleCount: 400,
      direction: [0, -0.5, 0],
      speed: 0.6,
      gravity: 0.01,
      spread: 2.0,
      areaDepth: 1.5,
      height: 0.5,
      particleSize: 0.028,
      stretchY: 1,
      colors: [0xff6f00, 0xe65100, 0xf9a825, 0xbf360c, 0xd84315],
      opacity: 0.7,
      ambient: 'tumble',
    },
  },
  {
    name: 'ocean-life',
    keywords: ['fish', 'coral', 'reef', 'marine', 'underwater', 'aquatic', 'ocean life', 'sea creature'],
    params: {
      particleCount: 400,
      direction: [0, 0, 0],
      speed: 0.8,
      gravity: 0,
      spread: 2.0,
      areaDepth: 2.0,
      height: 0,
      particleSize: 0.025,
      stretchY: 1,
      colors: [0x00e5ff, 0x18ffff, 0xff6e40, 0xffab40, 0x80deea],
      opacity: 0.6,
      ambient: 'school',
    },
  },
];

/**
 * Detects a simulation profile from text.
 * Returns { name, params } or null if no scenario concept is detected.
 */
export function detectSimulation(text) {
  if (!text || typeof text !== 'string') return null;
  const q = text.toLowerCase();

  // Check each profile — first keyword match wins
  for (const profile of SIM_PROFILES) {
    for (const keyword of profile.keywords) {
      if (q.includes(keyword)) {
        // Return a copy of params so callers can mutate safely
        return { name: profile.name, params: { ...profile.params } };
      }
    }
  }
  return null;
}

/**
 * Detects generative-visual intent from the USER'S QUERY (not the response text).
 * Catches "simulate X", "show me X", "render X", "visualize X" phrasing and routes
 * to the simulation engine — either an existing element profile (rain, fire, etc.)
 * or the swarm-morph particle system for concrete objects/creatures.
 *
 * Returns { name, params } or null if no sim intent detected.
 */
export function detectSimIntent(query) {
  if (!query || typeof query !== 'string') return null;
  const q = query.toLowerCase().trim();

  // === STAGE 0: Direct SIM_PROFILES scan on the FULL query ===
  // Scan the entire query for any known simulation keyword (storm, rain,
  // fire, etc.). This catches keywords that appear ANYWHERE in the query,
  // even after filler words like "3d animation simulation of a storm".
  // Must run BEFORE the trigger-based extraction so "storm" isn't truncated.
  // BUT only triggers when the query ALSO contains a sim/visual trigger word,
  // so informational queries like "what is a storm?" don't trigger a sim.
  const hasTrigger = /\b(simulate|render|visualize|display|show me|3d|3-d|nanobots?|generate|create|make|build|animate|animation|project)\b/.test(q);
  if (hasTrigger) {
    const directMatch = detectSimulation(q);
    if (directMatch) return directMatch;
  }

  // === STAGE 1: Trigger-based extraction for swarm-morph ===
  // Detect generative-visual trigger phrasing — "display", "show me", "render",
  // "simulate", "visualize" followed by any object/scene routes to 3D generation.
  const triggerMatch = q.match(/\b(simulate|render|visualize|display|show me|generate a visual of|create a visual of|make a visual of|build a visual of|show me a visual of|3d|3-d|nanobots?)\b\s+(.*)/);
  if (!triggerMatch) return null;

  let subject = triggerMatch[2].trim();
  // Strip leading verbs (render, display, show, form, build, assemble, morph, project)
  // that often follow "nanobots" — we want the OBJECT, not the verb
  subject = subject.replace(/^(render|display|show|form|build|assemble|morph|project|create|make|generate|produce)\s+/i, '').trim();
  // Strip articles, filler words, and "hologram/visual/image/model of" prefixes
  subject = subject.replace(/^(a |an |the |some |of |me |us )/, '').trim();
  subject = subject.replace(/^(a |an |the )?(hologram|visual|image|picture|model|rendering|animation|display) of /i, '').trim();
  subject = subject.replace(/^(a |an |the )/, '').trim();
  subject = subject.replace(/^(good |nice |beautiful |cool |great |fine |quick )/i, '').trim();
  subject = subject.replace(/^(display of |render of |visual of |image of |picture of )/i, '').trim();
  subject = subject.replace(/^(a |an |the )/, '').trim();
  // Strip remaining filler words that aren't visual subjects
  subject = subject.replace(/\b(3d|3-d|animation|simulation|nanobots?|sequence|effect)\b/gi, '').trim();
  subject = subject.replace(/^(a |an |the |of |for |me |us )/, '').trim();
  // Take first 6 words as core subject (captures "walking dog", "flying bird")
  subject = subject.split(/\s+/).filter(w => w.length > 0).slice(0, 6).join(' ').trim();
  if (!subject) return null;

  // Try matching the subject against existing SIM_PROFILES again (after stripping)
  const existingMatch = detectSimulation(subject);
  if (existingMatch) return existingMatch;

  // No existing profile match — return swarm-morph intent; swarm data is generated
  // asynchronously by OrbVisualizer (LLM-driven shape inference) to avoid blocking.
  return {
    name: 'swarm-morph',
    params: {
      subject,
      query: q,
      swarm: null,
    },
  };
}

// === Swarm morphing helpers ===

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Builds a particle swarm that morphs into a target silhouette and cycles
 * through motion keyframes. The swarm assembles from scattered positions,
 * loops through the keyframe sequence, then dissolves back to ambient.
 */
function buildSwarmMorph(swarm) {
  const group = new THREE.Group();
  const { keyframes, particleCount, colors } = swarm;

  // Scattered initial positions on a sphere shell — the ambient state
  const initialPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const r = 1.2 + Math.random() * 0.8;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    initialPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    initialPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    initialPos[i * 3 + 2] = r * Math.cos(phi);
  }

  // Start at scattered positions
  const positions = new Float32Array(initialPos);

  // Per-particle colors
  const colorArr = new Float32Array(particleCount * 3);
  const colorVecs = colors.map(hexToVec3);
  for (let i = 0; i < particleCount; i++) {
    const c = colorVecs[i % colorVecs.length];
    colorArr[i * 3] = c[0];
    colorArr[i * 3 + 1] = c[1];
    colorArr[i * 3 + 2] = c[2];
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));

  const mat = createParticleMaterial({
    size: 0.04,
    opacity: 0.9,
    vertexColors: true,
  });

  const points = new THREE.Points(geo, mat);
  points.userData = {
    type: 'sim-swarm-morph',
    keyframes,
    initialPos,
    particleCount,
    rotationSpeed: swarm.rotationSpeed || 0.3,
    dissolveStart: null,
  };
  group.add(points);
  return group;
}

// === Builders ===

/**
 * Builds a particle-based simulation from a profile's params.
 * Creates a THREE.Group with particles carrying simulation userData
 * for per-frame animation.
 */
function buildParticleSimulation(params) {
  const group = new THREE.Group();
  const count = params.particleCount;
  const dx = params.direction[0];
  const dy = params.direction[1];
  const dz = params.direction[2];

  // Particle geometry — all particles in one buffer for performance
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const seeds = new Float32Array(count); // random per-particle seed for variation

  // Pre-compute color palette as Vec3
  const colorVecs = params.colors.map(hexToVec3);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    // Random starting position within spread/depth area
    positions[i3] = (Math.random() - 0.5) * params.spread;
    positions[i3 + 1] = (Math.random() - 0.5) * 2 + params.height;
    positions[i3 + 2] = (Math.random() - 0.5) * params.areaDepth;

    // Velocity — direction * speed * random variation
    const speedVar = 0.6 + Math.random() * 0.8;
    velocities[i3] = dx * params.speed * speedVar + (Math.random() - 0.5) * 0.3;
    velocities[i3 + 1] = dy * params.speed * speedVar + (Math.random() - 0.5) * 0.2;
    velocities[i3 + 2] = dz * params.speed * speedVar + (Math.random() - 0.5) * 0.3;

    // Pick a color from palette
    const c = colorVecs[Math.floor(Math.random() * colorVecs.length)];
    colors[i3] = c[0];
    colors[i3 + 1] = c[1];
    colors[i3 + 2] = c[2];

    seeds[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));

  // Stretch particle shape if needed (rain streaks, etc.)
  const mat = createParticleMaterial({
    size: params.particleSize,
    opacity: params.opacity,
    vertexColors: true,
  });

  const points = new THREE.Points(geo, mat);
  points.userData = {
    type: 'sim-particles',
    params: { ...params },
    bounds: { x: params.spread, y: 2.0, z: params.areaDepth },
  };
  group.add(points);

  // === Ambient effects (per simulation type) ===
  buildAmbient(group, params);

  return group;
}

/**
 * Builds ambient decorative elements based on the simulation's ambient type.
 */
function buildAmbient(group, params) {
  const ambient = params.ambient;
  if (!ambient) return;

  // Ground ripple plane for rain/water simulations
  if (ambient === 'ripple') {
    const ringCount = 4;
    for (let i = 0; i < ringCount; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.02, 0.05, 24),
        new THREE.MeshBasicMaterial({
          color: params.colors[0], transparent: true, opacity: 0.4,
          side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        })
      );
      ring.position.set(
        (Math.random() - 0.5) * params.spread,
        -0.8,
        (Math.random() - 0.5) * params.areaDepth
      );
      ring.userData = { type: 'sim-ripple', delay: i * 0.5, basePos: ring.position.clone() };
      group.add(ring);
    }
  }

  // Lightning flashes for storms
  if (ambient === 'lightning') {
    const flash = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 3),
      new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
      );
    flash.position.z = -1;
    flash.userData = { type: 'sim-lightning' };
    group.add(flash);

    // Lightning bolts
    for (let i = 0; i < 2; i++) {
      const pts = [];
      let x = (Math.random() - 0.5) * 1.5;
      let y = 1.2;
      pts.push(new THREE.Vector3(x, y, 0));
      for (let j = 0; j < 6; j++) {
        x += (Math.random() - 0.5) * 0.15;
        y -= 0.25;
        pts.push(new THREE.Vector3(x, y, 0));
      }
      const bolt = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0 })
      );
      bolt.userData = { type: 'sim-bolt', offset: i * 2.5 };
      group.add(bolt);
    }
  }

  // Fire flicker glow
  if (ambient === 'flicker') {
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xff6b35, transparent: true, opacity: 0.3,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    glow.position.y = -0.8;
    glow.userData = { type: 'sim-glow', baseColor: 0xff6b35 };
    group.add(glow);
  }

  // Smoke expansion glow
  if (ambient === 'expand') {
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0x9e9e9e, transparent: true, opacity: 0.2,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    glow.position.y = -0.8;
    glow.userData = { type: 'sim-glow', baseColor: 0x9e9e9e };
    group.add(glow);
  }

  // Twinkle layer for stars
  if (ambient === 'twinkle') {
    // Add a few larger "bright" stars
    for (let i = 0; i < 15; i++) {
      const star = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 8, 8),
        new THREE.MeshBasicMaterial({
          color: 0xfff9c4, transparent: true, opacity: 0.9,
          blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      star.position.set(
        (Math.random() - 0.5) * params.spread,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * params.areaDepth - 0.5
      );
      star.userData = { type: 'sim-twinkle', basePos: star.position.clone(), offset: Math.random() * Math.PI * 2 };
      group.add(star);
    }
  }

  // City grid buildings
  if (ambient === 'city-grid') {
    const buildingCount = 20;
    for (let i = 0; i < buildingCount; i++) {
      const w = 0.1 + Math.random() * 0.12;
      const h = 0.3 + Math.random() * 1.2;
      const d = 0.1 + Math.random() * 0.12;
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({
          color: 0x1a1a2e, transparent: true, opacity: 0.6,
          wireframe: false,
        })
      );
      building.position.set(
        (Math.random() - 0.5) * params.spread,
        h / 2 - 0.8,
        (Math.random() - 0.5) * params.areaDepth - 0.3
      );
      building.userData = { type: 'sim-building' };
      group.add(building);

      // Window lights
      const lightCount = Math.floor(h * 4);
      for (let j = 0; j < lightCount; j++) {
        const light = new THREE.Mesh(
          new THREE.SphereGeometry(0.008, 6, 6),
          new THREE.MeshBasicMaterial({
            color: params.colors[Math.floor(Math.random() * params.colors.length)],
            transparent: true, opacity: 0.8,
            blending: THREE.AdditiveBlending,
          })
        );
        light.position.set(
          building.position.x + (Math.random() - 0.5) * w,
          building.position.y - h / 2 + (j + 0.5) * (h / lightCount),
          building.position.z + d / 2 + 0.001
        );
        light.userData = { type: 'sim-window', offset: Math.random() * Math.PI * 2 };
        group.add(light);
      }
    }
  }

  // Mesh wave for water/ocean
  if (ambient === 'mesh-wave') {
    const segs = 30;
    const planeGeo = new THREE.PlaneGeometry(params.spread, params.areaDepth, segs, segs);
    const waveMat = new THREE.MeshBasicMaterial({
      color: params.colors[0], transparent: true, opacity: params.opacity,
      side: THREE.DoubleSide, wireframe: false, blending: THREE.AdditiveBlending,
    });
    const wave = new THREE.Mesh(planeGeo, waveMat);
    wave.rotation.x = -Math.PI / 2;
    wave.position.y = -0.3;
    wave.userData = { type: 'sim-mesh-wave', segments: segs };
    group.add(wave);

    // Wireframe overlay for depth
    const wireMat = new THREE.MeshBasicMaterial({
      color: params.colors[1], transparent: true, opacity: 0.15, side: THREE.DoubleSide, wireframe: true,
    });
    const wireWave = new THREE.Mesh(planeGeo.clone(), wireMat);
    wireWave.rotation.x = -Math.PI / 2;
    wireWave.position.y = -0.28;
    wireWave.userData = { type: 'sim-mesh-wave', segments: segs };
    group.add(wireWave);
  }

  // Radial burst ring for explosions
  if (ambient === 'radial') {
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.01, 0.04, 48),
        new THREE.MeshBasicMaterial({
          color: params.colors[i % params.colors.length], transparent: true, opacity: 0.6,
          side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        })
      );
      ring.userData = { type: 'sim-burst-ring', delay: i * 0.3 };
      group.add(ring);
    }
  }

  // Spark arcs for energy
  if (ambient === 'spark') {
    for (let i = 0; i < 8; i++) {
      const pts = [];
      const segments = 5;
      let x = (Math.random() - 0.5) * 0.8;
      let y = (Math.random() - 0.5) * 0.8;
      pts.push(new THREE.Vector3(x, y, 0));
      for (let j = 0; j < segments; j++) {
        x += (Math.random() - 0.5) * 0.2;
        y += (Math.random() - 0.5) * 0.2;
        pts.push(new THREE.Vector3(x, y, 0));
      }
      const arc = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: params.colors[i % params.colors.length],
          transparent: true, opacity: 0,
        })
      );
      arc.userData = { type: 'sim-spark', offset: i * 0.4 };
      group.add(arc);
    }
  }
}

/**
 * Main entry point — builds a simulation group from detected params.
 * Called by OrbVisualizer when vizType === 'sim:<name>'.
 */
export function buildSimulation(simName, params) {
  // Swarm-morph path — particle swarm assembles into silhouette + motion
  if (simName === 'swarm-morph' || params.swarm) {
    if (!params.swarm) return new THREE.Group();
    return buildSwarmMorph(params.swarm);
  }
  if (params.particleCount > 0) {
    return buildParticleSimulation(params);
  }
  // For mesh-only simulations (e.g. water)
  const group = new THREE.Group();
  buildAmbient(group, params);
  return group;
}

/**
 * Per-frame animation for simulation elements.
 * Called by OrbVisualizer for each child in the simulation group.
 */
export function animateSimElement(child, ud, t, dt) {
  if (!ud) return;

  // === Swarm morph — continuously cycles: assemble → motion → dissolve → repeat ===
  if (ud.type === 'sim-swarm-morph') {
    const posAttr = child.geometry.attributes.position;
    const arr = posAttr.array;
    const { keyframes, initialPos, particleCount } = ud;

    const ASSEMBLE_END = 2.0;
    const MOTION_END = 8.0;
    const DISSOLVE_END = 10.5;
    const CYCLE_DURATION = DISSOLVE_END + 0.5; // brief pause before re-assembling
    const total = particleCount * 3;

    // Loop the cycle so nanobots stay continuously active
    const ct = t % CYCLE_DURATION;

    if (ct < ASSEMBLE_END) {
      // ASSEMBLE: lerp from scattered to keyframe[0]
      const lt = smoothstep(ct / ASSEMBLE_END);
      const target = keyframes[0];
      for (let i = 0; i < total; i++) {
        arr[i] = initialPos[i] + (target[i] - initialPos[i]) * lt;
      }
      ud.dissolveStart = null;
    } else if (ct < MOTION_END) {
      // MOTION: cycle through keyframes with smooth morphing
      const motionT = ct - ASSEMBLE_END;
      const cycleDuration = 1.0;
      const cycleFloat = motionT / cycleDuration;
      const kfIdx = Math.floor(cycleFloat) % keyframes.length;
      const nextIdx = (kfIdx + 1) % keyframes.length;
      const lt = smoothstep(cycleFloat - Math.floor(cycleFloat));
      const kf = keyframes[kfIdx];
      const nextKf = keyframes[nextIdx];
      for (let i = 0; i < total; i++) {
        arr[i] = kf[i] + (nextKf[i] - kf[i]) * lt;
      }
      ud.dissolveStart = null;
    } else if (ct < DISSOLVE_END) {
      // DISSOLVE: lerp from current positions back to scattered
      if (!ud.dissolveStart) {
        ud.dissolveStart = new Float32Array(arr);
      }
      const lt = smoothstep((ct - MOTION_END) / (DISSOLVE_END - MOTION_END));
      for (let i = 0; i < total; i++) {
        arr[i] = ud.dissolveStart[i] + (initialPos[i] - ud.dissolveStart[i]) * lt;
      }
    } else {
      // BRIEF HOLD: ambient drift before re-assembling
      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        const seed = i * 0.1;
        arr[i3] = initialPos[i3] + Math.sin(t * 0.5 + seed) * 0.015;
        arr[i3 + 1] = initialPos[i3 + 1] + Math.cos(t * 0.4 + seed) * 0.015;
        arr[i3 + 2] = initialPos[i3 + 2] + Math.sin(t * 0.6 + seed) * 0.015;
      }
    }
    posAttr.needsUpdate = true;
    return;
  }

  // === Particle simulation — physics-lite update ===
  if (ud.type === 'sim-particles') {
    const params = ud.params;
    const bounds = ud.bounds;
    const positions = child.geometry.attributes.position;
    const velocities = child.geometry.attributes.velocity;
    const seeds = child.geometry.attributes.seed;
    const count = positions.count;
    const gravity = params.gravity;
    const ambient = params.ambient;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const seed = seeds.getX(i);

      // Apply velocity
      positions.array[i3] += velocities.array[i3] * dt;
      positions.array[i3 + 1] += velocities.array[i3 + 1] * dt;
      positions.array[i3 + 2] += velocities.array[i3 + 2] * dt;

      // Apply gravity
      velocities.array[i3 + 1] += gravity * dt;

      // Ambient motion modifiers
      if (ambient === 'drift') {
        positions.array[i3] += Math.sin(t * 0.5 + seed) * 0.003;
        positions.array[i3 + 2] += Math.cos(t * 0.3 + seed) * 0.003;
      }
      if (ambient === 'sway') {
        positions.array[i3 + 1] += Math.sin(t * 1.5 + seed) * 0.005;
      }
      if (ambient === 'tumble') {
        positions.array[i3] += Math.sin(t * 2 + seed) * 0.008;
        positions.array[i3 + 2] += Math.cos(t * 1.5 + seed) * 0.008;
      }
      if (ambient === 'wobble') {
        positions.array[i3] += Math.sin(t * 2 + seed) * 0.004;
        positions.array[i3 + 2] += Math.cos(t * 2 + seed) * 0.004;
      }
      if (ambient === 'fall') {
        positions.array[i3] += Math.sin(t * 1.2 + seed) * 0.006;
      }
      if (ambient === 'school') {
        positions.array[i3] += Math.sin(t * 0.8 + seed) * 0.004;
        positions.array[i3 + 1] += Math.cos(t * 0.6 + seed) * 0.003;
      }
      if (ambient === 'expand') {
        // Smoke expands and fades as it rises
        const dist = positions.array[i3 + 1] - (params.height || 0);
        child.material.opacity = params.opacity * (1 - Math.max(0, dist * 0.3));
      }
      if (ambient === 'flicker') {
        // Fire particles flicker in size/color via opacity
        child.material.opacity = params.opacity * (0.7 + Math.sin(t * 8 + seed) * 0.3);
      }

      // Recycle particles that leave bounds
      const x = positions.array[i3];
      const y = positions.array[i3 + 1];
      const z = positions.array[i3 + 2];

      if (params.direction[1] < 0) {
        // Falling (rain, snow, etc.) — recycle when below bottom
        if (y < -bounds.y) {
          positions.array[i3] = (Math.random() - 0.5) * bounds.x * 2;
          positions.array[i3 + 1] = bounds.y + Math.random() * 0.5;
          positions.array[i3 + 2] = (Math.random() - 0.5) * bounds.z * 2;
          velocities.array[i3] = params.direction[0] * params.speed * (0.6 + Math.random() * 0.8);
          velocities.array[i3 + 1] = params.direction[1] * params.speed * (0.6 + Math.random() * 0.8);
          velocities.array[i3 + 2] = params.direction[2] * params.speed * (0.6 + Math.random() * 0.8);
        }
      } else if (params.direction[1] > 0) {
        // Rising (fire, smoke, bubbles) — recycle when above top
        if (y > bounds.y) {
          positions.array[i3] = (Math.random() - 0.5) * params.spread;
          positions.array[i3 + 1] = params.height;
          positions.array[i3 + 2] = (Math.random() - 0.5) * params.areaDepth;
          velocities.array[i3] = params.direction[0] * params.speed * (0.6 + Math.random() * 0.8);
          velocities.array[i3 + 1] = params.direction[1] * params.speed * (0.6 + Math.random() * 0.8);
          velocities.array[i3 + 2] = params.direction[2] * params.speed * (0.6 + Math.random() * 0.8);
        }
      } else if (params.direction[0] !== 0 || params.direction[2] !== 0) {
        // Horizontal flow (wind, city, etc.) — recycle when out of horizontal bounds
        if (Math.abs(x) > bounds.x) {
          positions.array[i3] = -Math.sign(params.direction[0] || 1) * bounds.x;
          positions.array[i3 + 1] = (Math.random() - 0.5) * 2 + (params.height || 0);
        }
        if (Math.abs(z) > bounds.z) {
          positions.array[i3 + 2] = -Math.sign(params.direction[2] || 1) * bounds.z;
        }
      } else if (params.direction[0] === 0 && params.direction[1] === 0 && params.direction[2] === 0) {
        // Static cloud (stars, dust) — wrap within sphere bounds
        if (Math.abs(x) > bounds.x) positions.array[i3] *= -0.95;
        if (Math.abs(y) > bounds.y) positions.array[i3 + 1] *= -0.95;
        if (Math.abs(z) > bounds.z) positions.array[i3 + 2] *= -0.95;
      }
    }
    positions.needsUpdate = true;
    velocities.needsUpdate = true;
    return;
  }

  // === Ambient element animations ===

  if (ud.type === 'sim-ripple') {
    const cycle = ((t + ud.delay) * 0.8) % 1.5;
    const scale = 0.5 + cycle * 4;
    child.scale.setScalar(scale);
    child.material.opacity = 0.4 * (1 - cycle / 1.5);
  }

  if (ud.type === 'sim-lightning') {
    const cycle = (t * 0.4) % 4;
    if (cycle < 0.1) {
      child.material.opacity = 0.6 + Math.random() * 0.3;
    } else if (cycle < 0.15) {
      child.material.opacity = 0.2;
    } else {
      child.material.opacity = 0;
    }
  }

  if (ud.type === 'sim-bolt') {
    const cycle = (t * 0.4 + (ud.offset || 0)) % 4;
    if (cycle < 0.15) {
      child.material.opacity = 0.8 + Math.random() * 0.2;
    } else {
      child.material.opacity = 0;
    }
  }

  if (ud.type === 'sim-glow') {
    const flicker = 0.7 + Math.sin(t * 10) * 0.15 + Math.sin(t * 7.3) * 0.1;
    child.scale.setScalar(flicker);
    child.material.opacity = 0.3 * flicker;
  }

  if (ud.type === 'sim-twinkle') {
    child.material.opacity = 0.3 + Math.sin(t * 3 + (ud.offset || 0)) * 0.5;
    child.scale.setScalar(0.8 + Math.sin(t * 2 + (ud.offset || 0)) * 0.3);
  }

  if (ud.type === 'sim-building') {
    // Static — no animation needed
  }

  if (ud.type === 'sim-window') {
    child.material.opacity = 0.5 + Math.sin(t * 1.5 + (ud.offset || 0)) * 0.4;
  }

  if (ud.type === 'sim-mesh-wave') {
    const positions = child.geometry.attributes.position;
    const segs = ud.segments;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      // Multi-octave wave
      const wave1 = Math.sin(x * 3 + t * 1.5) * 0.08;
      const wave2 = Math.sin(y * 2 + t * 1.0) * 0.06;
      const wave3 = Math.sin((x + y) * 5 + t * 2) * 0.03;
      positions.setZ(i, wave1 + wave2 + wave3);
    }
    positions.needsUpdate = true;
    child.material.opacity = 0.4 + Math.sin(t * 0.5) * 0.1;
  }

  if (ud.type === 'sim-burst-ring') {
    const cycle = ((t + (ud.delay || 0)) * 1.5) % 2;
    const scale = 0.1 + cycle * 2;
    child.scale.setScalar(scale);
    child.material.opacity = 0.6 * Math.max(0, 1 - cycle / 2);
  }

  if (ud.type === 'sim-spark') {
    const cycle = (t * 2 + (ud.offset || 0)) % 3;
    if (cycle < 0.2) {
      child.material.opacity = 0.8 + Math.random() * 0.2;
    } else {
      child.material.opacity = 0;
    }
  }
}

/**
 * Returns the group transform for a simulation.
 * Simulations generally don't rotate — they fill the scene space.
 */
export function getSimGroupTransform(simName, t, mouse, rotSpeed) {
  // Swarm-morph: slow auto-rotation so the 3D silhouette is visible from all angles
  if (simName === 'swarm-morph') {
    return {
      rotY: t * (rotSpeed || 0.3) + mouse.x * 0.2,
      rotX: mouse.y * 0.15,
      posY: 0,
    };
  }
  // All other simulations: slow auto-rotation + mouse parallax for 3D depth
  return {
    rotY: mouse.x * 0.15 + t * 0.08,
    rotX: mouse.y * 0.1 + Math.sin(t * 0.3) * 0.05,
    posY: 0,
  };
}
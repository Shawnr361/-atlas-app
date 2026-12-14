import * as THREE from 'three';
import { getParticleTexture } from '@/lib/renderQuality';

/**
 * Living nanobot core — ATLAS's always-present swarm.
 *
 * Every render gets its own "genome": a formation (torus, DNA helix, galaxy,
 * knot, flower, lattice, vortex...), a colour palette and a way of moving.
 * Genomes are kept in localStorage, so the swarm:
 *   - avoids repeating the formations it showed most recently,
 *   - grows more detailed the more replies it has given (more nanobots,
 *     layered formations, more energy filaments, harmonic motion),
 *   - mutates from the past genomes it liked best, and favours the
 *     formations the user touched or played with.
 */

const STORE_KEY = 'atlas_nanobot_genomes';

// ---------- seeded randomness ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- palettes ----------
const PALETTES = [
  { name: 'cyan-violet', colors: [0x06b6d4, 0x8b5cf6, 0xe0f2fe] },
  { name: 'aurora', colors: [0x22d3ee, 0x34d399, 0xa78bfa] },
  { name: 'solar', colors: [0xf59e0b, 0xef4444, 0xfde68a] },
  { name: 'deep-sea', colors: [0x0ea5e9, 0x1e40af, 0x67e8f9] },
  { name: 'magenta-pulse', colors: [0xec4899, 0x8b5cf6, 0xfbcfe8] },
  { name: 'emerald', colors: [0x10b981, 0x06b6d4, 0xd1fae5] },
  { name: 'ice', colors: [0xbae6fd, 0x7dd3fc, 0xffffff] },
  { name: 'ember', colors: [0xf97316, 0xdc2626, 0xfacc15] },
  { name: 'nebula', colors: [0x6366f1, 0xd946ef, 0x22d3ee] },
  { name: 'gold-circuit', colors: [0xeab308, 0x06b6d4, 0xfef9c3] },
];

// ---------- formations ----------
// Each takes (u, v, p, t) with u,v in [0,1), formation params p, time t,
// and returns a point roughly inside a 0.45 radius.
const TAU = Math.PI * 2;
// 0→1→0 as x goes 0→1, so flowing nanobots turn around instead of jumping
const tri = (x) => 1 - Math.abs(2 * x - 1);
const FORMATIONS = {
  shell(u, v, p, t) {
    const theta = TAU * u + t * p.spin;
    const phi = Math.acos(1 - 2 * v);
    const r = p.radius * (1 + 0.08 * Math.sin(phi * p.k + t * 1.3));
    return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
  },
  torus(u, v, p, t) {
    const a = TAU * u + t * p.spin;
    const b = TAU * v + t * p.spin * p.k * 0.5;
    const R = p.radius * 0.72, r = p.radius * 0.24;
    return [(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.sin(a)];
  },
  helix(u, v, p, t) {
    const strand = v < 0.5 ? 0 : Math.PI;
    const a = TAU * tri(u) * p.turns + t * p.spin + strand;
    const y = (tri(u) - 0.5) * p.radius * 2.0;
    const r = p.radius * 0.38 * (1 + 0.1 * Math.sin(u * 20 + t));
    const jitter = ((v * 2) % 1 - 0.5) * 0.02;
    return [r * Math.cos(a) + jitter, y, r * Math.sin(a) + jitter];
  },
  galaxy(u, v, p, t) {
    const arm = Math.floor(v * p.arms);
    const r = 0.03 + p.radius * Math.pow(u, 0.8);
    const a = (arm / p.arms) * TAU + u * p.twist + t * p.spin / (0.3 + r * 3);
    const spread = (((v * p.arms) % 1) - 0.5) * 0.06 * (1 + u);
    return [r * Math.cos(a) + spread, Math.sin(u * 30 + v * 10) * 0.015 * (1 - u), r * Math.sin(a) - spread];
  },
  knot(u, v, p, t) {
    const a = TAU * u + t * p.spin * 0.4;
    const P = p.p, Q = p.q;
    const R = p.radius * 0.55 * (2 + Math.cos(Q * a)) / 3;
    const tube = ((v - 0.5) * 0.05);
    return [R * Math.cos(P * a) + tube, p.radius * 0.35 * Math.sin(Q * a), R * Math.sin(P * a) - tube];
  },
  rose(u, v, p, t) {
    const theta = TAU * u + t * p.spin;
    const r = p.radius * Math.abs(Math.cos(p.k * theta * 0.5 + t * 0.2));
    const layer = (v - 0.5) * 0.18;
    return [r * Math.cos(theta), layer * (1 - r / p.radius) + Math.sin(theta * p.k) * 0.03, r * Math.sin(theta)];
  },
  lattice(u, v, p, t) {
    // nanobots run back and forth along the edges of a 3D grid
    const n = p.cells;
    const span = p.radius * 1.3;
    const axis = Math.floor(v * 3);
    const cell = Math.floor(((v * 3) % 1) * n * n);
    const c1 = ((cell % n) / Math.max(1, n - 1) - 0.5) * span;
    const c2 = ((Math.floor(cell / n) % n) / Math.max(1, n - 1) - 0.5) * span;
    const run = (tri(u) - 0.5) * span;
    const wave = Math.sin(t * 1.5 + cell * 0.6) * 0.01;
    if (axis === 0) return [run, c1 + wave, c2];
    if (axis === 1) return [c1, run, c2 + wave];
    return [c1 + wave, c2, run];
  },
  wave(u, v, p, t) {
    const x = (tri(u) - 0.5) * p.radius * 2;
    const z = (v - 0.5) * p.radius * 2;
    const d = Math.sqrt(x * x + z * z);
    const y = Math.sin(d * p.k * 10 - t * 2 * p.spin) * 0.07 * Math.max(0, 1 - d / p.radius);
    return [x, y, z];
  },
  rings(u, v, p, t) {
    const ring = Math.floor(v * p.rings);
    const dir = ring % 2 === 0 ? 1 : -1;
    const y = (ring / Math.max(1, p.rings - 1) - 0.5) * p.radius * 1.4;
    const r = p.radius * Math.sqrt(Math.max(0.05, 1 - Math.pow(y / p.radius, 2))) * 0.9;
    const a = TAU * u + t * p.spin * dir * (1 + ring * 0.15);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  },
  lissajous(u, v, p, t) {
    const a = TAU * u;
    const off = (v - 0.5) * 0.04;
    return [
      p.radius * Math.sin(p.a * a + t * p.spin * 0.3) + off,
      p.radius * 0.8 * Math.sin(p.b * a + p.d),
      p.radius * Math.sin(p.c * a + t * p.spin * 0.2) - off,
    ];
  },
  vortex(u, v, p, t) {
    const y = (u - 0.5) * p.radius * 2;
    const r = 0.03 + p.radius * 0.55 * Math.pow(u, 1.4);
    const a = TAU * v + t * p.spin * (2.5 - u * 1.5) + u * p.twist;
    return [r * Math.cos(a), y, r * Math.sin(a)];
  },
  bloom(u, v, p, t) {
    // petals opening and closing like a flower
    const petals = p.k;
    const theta = TAU * u;
    const petal = Math.pow(Math.abs(Math.sin(theta * petals * 0.5)), 0.6);
    const open = 0.6 + 0.4 * Math.sin(t * 0.7);
    const r = p.radius * petal * (0.4 + 0.6 * v);
    const lift = (1 - v) * 0.25 * open;
    return [r * Math.cos(theta + t * p.spin * 0.2), lift - 0.1, r * Math.sin(theta + t * p.spin * 0.2)];
  },
};
const FAMILY_NAMES = Object.keys(FORMATIONS);

function randomParams(family, rand) {
  const p = { radius: 0.34 + rand() * 0.1, spin: (0.15 + rand() * 0.45) * (rand() < 0.5 ? -1 : 1), k: 2 + Math.floor(rand() * 5) };
  if (family === 'helix') p.turns = 1.5 + rand() * 2.5;
  if (family === 'galaxy') { p.arms = 2 + Math.floor(rand() * 4); p.twist = 4 + rand() * 6; }
  if (family === 'knot') { const pairs = [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [5, 2]]; [p.p, p.q] = pairs[Math.floor(rand() * pairs.length)]; }
  if (family === 'lattice') p.cells = 4 + Math.floor(rand() * 3);
  if (family === 'rings') p.rings = 3 + Math.floor(rand() * 5);
  if (family === 'lissajous') { p.a = 1 + Math.floor(rand() * 4); p.b = 1 + Math.floor(rand() * 4); p.c = 1 + Math.floor(rand() * 4); p.d = rand() * Math.PI; }
  if (family === 'vortex') p.twist = 3 + rand() * 8;
  return p;
}

function mutateParams(params, rand, amount) {
  const out = { ...params };
  for (const key of Object.keys(out)) {
    const val = out[key];
    if (typeof val !== 'number') continue;
    if (Number.isInteger(val) && key !== 'radius') {
      if (rand() < amount) out[key] = Math.max(1, val + (rand() < 0.5 ? -1 : 1));
    } else {
      out[key] = val * (1 + (rand() - 0.5) * amount);
    }
  }
  out.radius = Math.min(0.46, Math.max(0.28, out.radius));
  return out;
}

// ---------- memory ----------
function loadMemory() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const m = JSON.parse(raw);
      if (m && typeof m === 'object') return { count: 0, recent: [], weights: {}, best: [], ...m };
    }
  } catch {}
  return { count: 0, recent: [], weights: {}, best: [] };
}
function saveMemory(m) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(m)); } catch {}
}

let lastGenome = null;

/**
 * Picks the next genome. Pass { record: true } when it is shown for a real
 * reply, so it counts toward the swarm's growth.
 */
export function nextGenome({ record = false } = {}) {
  const mem = loadMemory();
  const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const rand = mulberry32(seed);
  const generation = mem.count;
  // 0 → 1 over the first ~60 replies, then keeps creeping up slowly
  const complexity = Math.min(1, generation / 60);

  // Choose a formation: skip the last few shown, favour ones the user engaged with
  const avoid = new Set(mem.recent.slice(-3));
  const pool = FAMILY_NAMES.filter((f) => !avoid.has(f));
  const weightOf = (f) => 1 + (mem.weights[f] || 0) * 0.35;
  let total = pool.reduce((s, f) => s + weightOf(f), 0);
  let pick = rand() * total;
  let family = pool[0];
  for (const f of pool) { pick -= weightOf(f); if (pick <= 0) { family = f; break; } }

  // Mutate from a past favourite of this formation when there is one
  const parent = mem.best.find((g) => g.family === family);
  const params = parent && rand() < 0.6
    ? mutateParams(parent.params, rand, 0.35)
    : randomParams(family, rand);

  // Second formation layered in once the swarm has grown a little
  let layer = null;
  if (complexity > 0.15 && rand() < 0.35 + complexity * 0.5) {
    const others = FAMILY_NAMES.filter((f) => f !== family);
    const lf = others[Math.floor(rand() * others.length)];
    layer = { family: lf, params: randomParams(lf, rand), share: 0.25 + rand() * 0.2 };
  }

  const palette = rand() < 0.15 && parent?.palette != null
    ? parent.palette
    : Math.floor(rand() * PALETTES.length);

  const genome = {
    id: `${generation}-${seed.toString(36)}`,
    seed,
    generation,
    family,
    params,
    layer,
    palette,
    complexity,
    count: Math.round(140 + complexity * 340 + rand() * 40),
    filaments: Math.round(6 + complexity * 14 + rand() * 4),
    size: 0.02 + rand() * 0.012,
    harmonic: complexity > 0.3 ? 0.01 + rand() * 0.03 * complexity : 0,
    morphSeconds: 1.2 + rand() * 1.2,
  };

  if (record) {
    mem.count = generation + 1;
    mem.recent = [...mem.recent, family].slice(-8);
    saveMemory(mem);
  }
  lastGenome = genome;
  return genome;
}

/** Call when the user touches or plays with the swarm during a render. */
export function rewardGenome(genome, amount = 1) {
  if (!genome) return;
  const mem = loadMemory();
  mem.weights[genome.family] = Math.min(20, (mem.weights[genome.family] || 0) + amount);
  const entry = { family: genome.family, params: genome.params, palette: genome.palette, score: amount };
  const existing = mem.best.findIndex((g) => g.family === genome.family);
  if (existing >= 0) {
    entry.score = (mem.best[existing].score || 0) + amount;
    mem.best[existing] = entry;
  } else {
    mem.best.push(entry);
  }
  mem.best.sort((a, b) => (b.score || 0) - (a.score || 0));
  mem.best = mem.best.slice(0, 12);
  saveMemory(mem);
}

export function getNanobotStats() {
  const mem = loadMemory();
  return { renders: mem.count, recent: mem.recent, favourites: mem.best.map((b) => b.family) };
}

function hexToRgb(c) {
  return [((c >> 16) & 0xff) / 255, ((c >> 8) & 0xff) / 255, (c & 0xff) / 255];
}
function lerp3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Builds the living core for a genome (a new one is picked when none is given).
 */
export function buildLivingCore(genome) {
  const g = genome || lastGenome || nextGenome();
  const rand = mulberry32(g.seed ^ 0x9e3779b9);
  const pal = PALETTES[g.palette % PALETTES.length].colors.map(hexToRgb);

  const group = new THREE.Group();
  group.userData.isLivingCore = true;
  group.userData.genome = g;

  const heartColor = new THREE.Color(PALETTES[g.palette % PALETTES.length].colors[0]);
  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 16, 16),
    new THREE.MeshBasicMaterial({ color: heartColor, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending }),
  );
  heart.userData = { type: 'living-heart' };
  group.add(heart);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 16, 16),
    new THREE.MeshBasicMaterial({ color: heartColor, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending }),
  );
  halo.userData = { type: 'living-halo' };
  group.add(halo);

  const N = g.count;
  const positions = new Float32Array(N * 3);
  const colors = new Float32Array(N * 3);
  const bots = [];
  const layerCount = g.layer ? Math.floor(N * g.layer.share) : 0;

  for (let i = 0; i < N; i++) {
    const inLayer = i >= N - layerCount;
    // golden-ratio spread keeps formations evenly filled
    const u = (i * 0.6180339887 + rand() * 0.02) % 1;
    const v = rand();
    // start as a loose shell, then morph into the formation
    const theta = rand() * TAU;
    const phi = Math.acos(2 * rand() - 1);
    const r0 = 0.1 + rand() * 0.25;
    const start = [r0 * Math.sin(phi) * Math.cos(theta), r0 * Math.cos(phi), r0 * Math.sin(phi) * Math.sin(theta)];
    bots.push({
      u, v, inLayer, start,
      flow: 0.02 + rand() * 0.06,
      delay: rand() * 0.6,
      wobble: rand() * TAU,
      bobAmp: 0.004 + rand() * 0.01,
    });
    positions.set(start, i * 3);
    // colour graded along the formation, accent sprinkled in
    const accent = rand() < 0.08;
    const c = accent ? pal[2] : lerp3(pal[0], pal[1], inLayer ? 1 - u : u);
    colors.set(c, i * 3);
  }

  const swarmGeo = new THREE.BufferGeometry();
  swarmGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  swarmGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const swarm = new THREE.Points(swarmGeo, new THREE.PointsMaterial({
    size: g.size,
    vertexColors: true,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
    map: getParticleTexture(),
    alphaTest: 0.001,
  }));
  swarm.userData = { type: 'living-swarm' };
  group.add(swarm);

  // Energy filaments from the heart out to nanobots in the formation
  const filaments = [];
  for (let i = 0; i < g.filaments; i++) {
    const target = Math.floor(rand() * N);
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const color = new THREE.Color().setRGB(...pal[i % 2 === 0 ? 0 : 1]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0 }));
    line.userData = { type: 'living-filament', target, pulseSpeed: 0.5 + rand() * 1.2, pulseOffset: rand() * TAU };
    filaments.push(line);
    group.add(line);
  }

  group.userData.bots = bots;
  group.userData.swarm = swarm;
  group.userData.heart = heart;
  group.userData.halo = halo;
  group.userData.filaments = filaments;
  group.userData.energy = 0;
  group.userData.engaged = 0;
  group.userData.rewarded = false;
  return group;
}

/**
 * Animates the living core every frame.
 * energyLevel: 0 idle, ~0.6 thinking, 1 speaking.
 */
export function animateLivingCore(group, t, dt, pointer, energyLevel = 0) {
  if (!group?.userData?.isLivingCore) return;
  const ud = group.userData;
  const { heart, halo, swarm, filaments, bots, genome: g } = ud;

  // ease toward the target energy so state changes feel smooth
  ud.energy += (energyLevel - ud.energy) * Math.min(1, dt * 3);
  const e = ud.energy;

  const beat = Math.sin(t * (1.2 + e * 3));
  heart.scale.setScalar(1 + beat * 0.15 + e * 0.4);
  heart.material.opacity = 0.4 + beat * 0.15 + e * 0.25;
  halo.scale.setScalar(1 + Math.sin(t * 0.8) * 0.2 + e * 0.6);
  halo.material.opacity = 0.1 + Math.sin(t * 0.8) * 0.08 + e * 0.12;

  const form = FORMATIONS[g.family] || FORMATIONS.shell;
  const layerForm = g.layer ? (FORMATIONS[g.layer.family] || FORMATIONS.shell) : null;
  const morphT = Math.min(1, t / g.morphSeconds);
  const px = pointer?.x || 0;
  const py = pointer?.y || 0;
  const pf = pointer?.force || 0;
  if (pf > 0.5) ud.engaged += dt;

  const arr = swarm.geometry.attributes.position.array;
  const speed = 1 + e * 2.2; // thinking/speaking makes the swarm flow faster
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    const uu = (b.u + t * b.flow * speed) % 1;
    const pt = b.inLayer && layerForm
      ? layerForm(uu, b.v, g.layer.params, t * speed * 0.6)
      : form(uu, b.v, g.params, t * speed * 0.6);

    let x = pt[0], y = pt[1], z = pt[2];
    // harmonic shimmer — grows as the swarm evolves
    if (g.harmonic) {
      const h = Math.sin(t * 3 + b.wobble + uu * 12) * g.harmonic;
      x += h; z -= h;
    }
    // speaking pulse — ripples run through the formation
    if (e > 0.05) {
      const ripple = 1 + Math.sin(t * 9 - uu * 18) * 0.05 * e;
      x *= ripple; y *= ripple; z *= ripple;
    }
    y += Math.sin(t * 0.9 + b.wobble) * b.bobAmp;

    // morph in from the starting shell
    const m = Math.min(1, Math.max(0, (morphT - b.delay * 0.5) / 0.5));
    const k = m * m * (3 - 2 * m);
    x = b.start[0] + (x - b.start[0]) * k;
    y = b.start[1] + (y - b.start[1]) * k;
    z = b.start[2] + (z - b.start[2]) * k;

    if (pf > 0.01) {
      const dx = x - px * 0.4, dy = y - py * 0.4;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 0.3 && dist > 0.001) {
        const pull = (1 - dist / 0.3) * 0.04 * pf;
        x -= (dx / dist) * pull; y -= (dy / dist) * pull;
      }
    }
    arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
  }
  swarm.geometry.attributes.position.needsUpdate = true;
  swarm.material.opacity = 0.55 + Math.sin(t * 0.6) * 0.1 + e * 0.25;
  swarm.material.size = g.size * (1 + e * 0.35);

  for (const f of filaments) {
    const fu = f.userData;
    const pulse = (Math.sin(t * fu.pulseSpeed * (1 + e) + fu.pulseOffset) + 1) / 2;
    const tgt = fu.target * 3;
    const pos = f.geometry.attributes.position;
    pos.setXYZ(1, arr[tgt] * pulse, arr[tgt + 1] * pulse, arr[tgt + 2] * pulse);
    pos.needsUpdate = true;
    f.material.opacity = pulse * 0.3 * (0.4 + e);
  }

  // Formation-specific tilt so flat shapes read well on screen
  const flat = g.family === 'galaxy' || g.family === 'wave' || g.family === 'rose' || g.family === 'bloom';
  group.rotation.y = t * (0.05 + e * 0.1);
  group.rotation.x = (flat ? 0.55 : 0) + Math.sin(t * 0.15) * 0.08;

  // A touch or drag of more than a second counts as liking this render
  if (!ud.rewarded && ud.engaged > 1.0) {
    ud.rewarded = true;
    rewardGenome(g, 1);
  }
}

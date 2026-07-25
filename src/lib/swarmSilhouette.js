import * as THREE from 'three';
import { base44 } from '@/api/base44Client';
import { matchReferenceSilhouette } from '@/lib/silhouetteLibrary';
import { mutateSpecCreative, isAbstractSubject } from '@/lib/nanotechCreativity';
import { applyCreativeToSwarm } from '@/lib/creativeSpecialists';

// ============================================================
// Self-Evolving Library Cache
//
// When the LLM generates a new swarm spec for an unknown subject,
// it's cached here so future requests for the same subject reuse
// the spec instantly. This makes the nanotech library grow with
// every conversation — new shapes learned are shapes remembered.
// ============================================================

const LEARNED_SPECS = new Map();

export function getLearnedSpec(subject) {
  if (!subject) return null;
  const key = subject.toLowerCase().trim();
  return LEARNED_SPECS.get(key) || null;
}

export function cacheLearnedSpec(subject, spec) {
  if (!subject || !spec) return;
  const key = subject.toLowerCase().trim();
  LEARNED_SPECS.set(key, spec);
}

export function getLearnedSpecCount() {
  return LEARNED_SPECS.size;
}

// ============================================================
// Universal Point Cloud Pipeline
//
// Replaces the hardcoded animal/object list with an LLM-driven
// shape inference system. Any "simulate X" request is decomposed
// into geometric primitives by the LLM, then assembled into a
// particle swarm target with motion keyframes.
//
// Every render gets a unique variation seed so colors, motion
// amplitude, and rotation speed differ each time.
// ============================================================

// ---- Primitive Samplers ----

function sampleEllipsoid(cx, cy, cz, rx, ry, rz, count, jitter = 0) {
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = 2 * Math.PI * Math.random();
    const phi = Math.acos(2 * Math.random() - 1);
    pts[i * 3] = cx + Math.sin(phi) * Math.cos(theta) * rx + (Math.random() - 0.5) * jitter;
    pts[i * 3 + 1] = cy + Math.sin(phi) * Math.sin(theta) * ry + (Math.random() - 0.5) * jitter;
    pts[i * 3 + 2] = cz + Math.cos(phi) * rz + (Math.random() - 0.5) * jitter;
  }
  return pts;
}

function sampleBox(cx, cy, cz, sx, sy, sz, count) {
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pts[i * 3] = cx + (Math.random() - 0.5) * sx;
    pts[i * 3 + 1] = cy + (Math.random() - 0.5) * sy;
    pts[i * 3 + 2] = cz + (Math.random() - 0.5) * sz;
  }
  return pts;
}

function sampleCylinderY(cx, cy, cz, r, height, count) {
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rVar = r * (0.75 + Math.random() * 0.25);
    pts[i * 3] = cx + Math.cos(angle) * rVar;
    pts[i * 3 + 1] = cy + (Math.random() - 0.5) * height;
    pts[i * 3 + 2] = cz + Math.sin(angle) * rVar;
  }
  return pts;
}

function sampleTorusXY(cx, cy, cz, r, tubeR, count) {
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const tubeAngle = Math.random() * Math.PI * 2;
    const rVar = r + Math.cos(tubeAngle) * tubeR;
    pts[i * 3] = cx + Math.cos(angle) * rVar;
    pts[i * 3 + 1] = cy + Math.sin(angle) * rVar;
    pts[i * 3 + 2] = cz + Math.sin(tubeAngle) * tubeR;
  }
  return pts;
}

function sampleCone(cx, cy, cz, r, height, count) {
  const pts = new Float32Array(count * 3);
  const halfH = height / 2;
  for (let i = 0; i < count; i++) {
    const t = Math.random();
    const y = cy - halfH + t * height;
    const radiusAtY = r * (1 - t);
    const angle = Math.random() * Math.PI * 2;
    const rVar = radiusAtY * (0.85 + Math.random() * 0.15);
    pts[i * 3] = cx + Math.cos(angle) * rVar;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = cz + Math.sin(angle) * rVar;
  }
  return pts;
}

function combine(clouds) {
  let total = 0;
  for (const c of clouds) total += c.points.length / 3;
  const combined = new Float32Array(total * 3);
  const parts = {};
  let offset = 0;
  for (const c of clouds) {
    const count = c.points.length / 3;
    combined.set(c.points, offset * 3);
    parts[c.name] = [offset, offset + count];
    offset += count;
  }
  return { points: combined, parts, count: total };
}

// ---- Part Manipulation Helpers ----

function offsetPart(arr, range, dx, dy, dz) {
  const [start, end] = range;
  for (let i = start; i < end; i++) {
    arr[i * 3] += dx;
    arr[i * 3 + 1] += dy;
    arr[i * 3 + 2] += dz;
  }
}

function rotatePartZ(arr, range, angle, base, px, py) {
  const [start, end] = range;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = start; i < end; i++) {
    const i3 = i * 3;
    const x = base[i3] - px;
    const y = base[i3 + 1] - py;
    arr[i3] = px + x * cos - y * sin;
    arr[i3 + 1] = py + x * sin + y * cos;
  }
}

function rotatePartY(arr, range, angle, base, px, pz) {
  const [start, end] = range;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = start; i < end; i++) {
    const i3 = i * 3;
    const x = base[i3] - px;
    const z = base[i3 + 2] - pz;
    arr[i3] = px + x * cos - z * sin;
    arr[i3 + 2] = pz + x * sin + z * cos;
  }
}

function scalePart(arr, range, scale, base) {
  const [start, end] = range;
  let cx = 0, cy = 0, cz = 0;
  const count = end - start;
  for (let i = start; i < end; i++) {
    cx += base[i * 3];
    cy += base[i * 3 + 1];
    cz += base[i * 3 + 2];
  }
  cx /= count; cy /= count; cz /= count;
  for (let i = start; i < end; i++) {
    const i3 = i * 3;
    arr[i3] = cx + (base[i3] - cx) * scale;
    arr[i3 + 1] = cy + (base[i3 + 1] - cy) * scale;
    arr[i3 + 2] = cz + (base[i3 + 2] - cz) * scale;
  }
}

function offsetEntire(arr, base, dx, dy, dz) {
  for (let i = 0; i < arr.length; i += 3) {
    arr[i] = base[i] + dx;
    arr[i + 1] = base[i + 1] + dy;
    arr[i + 2] = base[i + 2] + dz;
  }
}

function scaleEntire(arr, base, scale) {
  for (let i = 0; i < arr.length; i += 3) {
    arr[i] = base[i] * scale;
    arr[i + 1] = base[i + 1] * scale;
    arr[i + 2] = base[i + 2] * scale;
  }
}

function rotateEntire(arr, base, angle, axis) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  if (axis === 'y') {
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i];
      const z = base[i + 2];
      arr[i] = x * cos - z * sin;
      arr[i + 2] = x * sin + z * cos;
    }
  } else {
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i];
      const y = base[i + 1];
      arr[i] = x * cos - y * sin;
      arr[i + 1] = x * sin + y * cos;
    }
  }
}

// ---- Color Palettes ----

const COLOR_THEMES = {
  warm: [0xff6b35, 0xffd23f, 0xff1744, 0xff9100, 0xfff176],
  cool: [0x06b6d4, 0x3b82f6, 0x8b5cf6, 0x67e8f9, 0x22d3ee],
  vibrant: [0xff006e, 0x8338ec, 0x3a86ff, 0xffbe0b, 0xfb5607],
  mono: [0xe2e8f0, 0xcbd5e1, 0x94a3b8, 0x64748b, 0x475569],
  nature: [0x66bb6a, 0x43a047, 0x9ccc65, 0x7cb342, 0xaed581],
  cosmic: [0x6366f1, 0x8b5cf6, 0xa855f7, 0xd946ef, 0xec4899],
  fire: [0xff6b35, 0xffd23f, 0xff1744, 0xff9100, 0xffea00],
  water: [0x0277bd, 0x0288d1, 0x039be5, 0x4fc3f7, 0x81d4fa],
  electric: [0x00e5ff, 0x18ffff, 0x76ff03, 0x00b0ff, 0xffea00],
  pastel: [0xfbcfe8, 0xc7d2fe, 0xbfdbfe, 0xa7f3d0, 0xfde68a],
  earth: [0x8d6e63, 0xa1887f, 0xbcaaa4, 0xd7ccc8, 0x6d4c41],
  metallic: [0xe2e8f0, 0x94a3b8, 0xcd7f32, 0xc0c0c0, 0xb87333],
};

// ---- Variation System ----

function generateVariationSeed() {
  return {
    colorRotation: Math.floor(Math.random() * 5),
    motionAmp: 0.5 + Math.random() * 0.5,
    motionScale: 0.7 + Math.random() * 0.6,
    motionComplexity: Math.random(),
    rotationSpeed: 0.2 + Math.random() * 0.4,
    hueShift: (Math.random() - 0.5) * 0.15,
  };
}

function applyColorVariation(colors, seed) {
  let result = [...colors];
  result = [...result.slice(seed.colorRotation), ...result.slice(0, seed.colorRotation)];
  if (Math.abs(seed.hueShift) > 0.01) {
    result = result.map(hex => {
      const c = new THREE.Color(hex);
      const hsl = {};
      c.getHSL(hsl);
      c.setHSL((hsl.h + seed.hueShift + 1) % 1, hsl.s, hsl.l);
      return c.getHex();
    });
  }
  return result;
}

// ---- Point Cloud Builder from LLM Spec ----

function buildCloudFromSpec(spec) {
  const clouds = (spec.parts || []).map(part => {
    const count = Math.max(5, Math.min(300, Math.floor(part.count || 30)));
    const cx = part.cx || 0;
    const cy = part.cy || 0;
    const cz = part.cz || 0;
    const rx = Math.max(0.01, part.rx || 0.1);
    const ry = Math.max(0.01, part.ry || 0.1);
    const rz = Math.max(0.01, part.rz || 0.1);

    switch (part.shape) {
      case 'ellipsoid':
        return { name: part.name, points: sampleEllipsoid(cx, cy, cz, rx, ry, rz, count, 0.01) };
      case 'box':
        return { name: part.name, points: sampleBox(cx, cy, cz, rx * 2, ry * 2, rz * 2, count) };
      case 'cylinder':
        return { name: part.name, points: sampleCylinderY(cx, cy, cz, rx, ry * 2, count) };
      case 'torus':
        return { name: part.name, points: sampleTorusXY(cx, cy, cz, rx, rz, count) };
      case 'cone':
        return { name: part.name, points: sampleCone(cx, cy, cz, rx, ry * 2, count) };
      default:
        return { name: part.name, points: sampleEllipsoid(cx, cy, cz, rx, ry, rz, count, 0.01) };
    }
  });
  if (clouds.length === 0) {
    clouds.push({ name: 'body', points: sampleEllipsoid(0, 0, 0, 0.3, 0.3, 0.3, 150, 0.02) });
  }
  return combine(clouds);
}

// ---- Generic Motion Keyframe Generator ----

function generateMotionKeyframes(sil, spec, seed) {
  const base = sil.points;
  const pattern = spec.motionPattern || 'float';
  const movableParts = (spec.movableParts || []).filter(name => sil.parts[name]);
  const amplitude = (0.03 + seed.motionAmp * 0.05) * seed.motionScale;
  const numFrames = 2 + Math.floor(seed.motionComplexity * 2);
  const kfs = [];

  for (let f = 0; f < numFrames; f++) {
    const kf = new Float32Array(base);
    const phase = (f / numFrames) * Math.PI * 2;

    if (movableParts.length > 0) {
      for (const partName of movableParts) {
        const range = sil.parts[partName];
        if (!range) continue;
        applyMotionToPart(kf, range, base, pattern, phase, amplitude);
      }
    } else {
      applyGlobalMotion(kf, base, pattern, phase, amplitude);
    }
    kfs.push(kf);
  }
  return kfs;
}

function applyMotionToPart(kf, range, base, pattern, phase, amplitude) {
  switch (pattern) {
    case 'oscillate':
      offsetPart(kf, range, Math.sin(phase) * amplitude, 0, 0);
      break;
    case 'sway':
      offsetPart(kf, range, Math.sin(phase) * amplitude, 0, 0);
      offsetPart(kf, range, 0, Math.sin(phase * 0.5) * amplitude * 0.3, 0);
      break;
    case 'pulse':
      scalePart(kf, range, 1 + Math.sin(phase) * amplitude * 2, base);
      break;
    case 'wave':
      offsetPart(kf, range, Math.sin(phase) * amplitude, Math.cos(phase) * amplitude * 0.5, 0);
      break;
    case 'bounce':
      offsetPart(kf, range, 0, Math.abs(Math.sin(phase)) * amplitude, 0);
      break;
    case 'rotate':
      rotatePartY(kf, range, phase * 0.5, base, 0, 0);
      break;
    case 'spiral':
      rotatePartY(kf, range, phase, base, 0, 0);
      offsetPart(kf, range, 0, Math.sin(phase) * amplitude, 0);
      break;
    case 'expand':
      scalePart(kf, range, 1 + Math.sin(phase) * amplitude * 3, base);
      break;
    case 'float':
    default:
      offsetPart(kf, range, 0, Math.sin(phase) * amplitude * 0.5, 0);
      break;
  }
}

function applyGlobalMotion(kf, base, pattern, phase, amplitude) {
  switch (pattern) {
    case 'rotate':
      rotateEntire(kf, base, phase * 0.3, 'y');
      break;
    case 'bounce':
      offsetEntire(kf, base, 0, Math.abs(Math.sin(phase)) * amplitude, 0);
      break;
    case 'expand':
      scaleEntire(kf, base, 1 + Math.sin(phase) * amplitude);
      break;
    case 'pulse':
      scaleEntire(kf, base, 1 + Math.sin(phase) * amplitude * 0.5);
      break;
    case 'spiral':
      rotateEntire(kf, base, phase * 0.3, 'y');
      offsetEntire(kf, base, 0, Math.sin(phase) * amplitude * 0.5, 0);
      break;
    case 'sway':
      offsetEntire(kf, base, Math.sin(phase) * amplitude * 0.5, 0, 0);
      break;
    case 'float':
    default:
      offsetEntire(kf, base, 0, Math.sin(phase) * amplitude * 0.5, 0);
      break;
  }
}

// ---- Assemble Final Swarm Data ----

function buildSwarmFromSpec(spec, seed) {
  const sil = buildCloudFromSpec(spec);
  const keyframes = generateMotionKeyframes(sil, spec, seed);
  const baseColors = COLOR_THEMES[spec.colorTheme] || COLOR_THEMES.cool;
  const colors = applyColorVariation(baseColors, seed);
  return {
    keyframes,
    particleCount: sil.count,
    colors,
    silhouetteType: spec.colorTheme || 'cool',
    motionType: spec.motionPattern || 'float',
    rotationSpeed: seed.rotationSpeed,
  };
}

// ---- LLM-Driven Universal Generation ----

const LLM_PROMPT_TEMPLATE = (subject, query) => `You are a 3D shape decomposition engine. Describe the subject as geometric primitives for a particle swarm visualization.

Subject: "${subject}"
Request context: "${query}"

Decompose this subject into 3D primitive shapes. Think about what it physically looks like, or what shape/feeling it evokes for abstract concepts.

COORDINATE SYSTEM: Y=up, X=left-right, Z=forward-back. Range -1 to 1. Origin is center.

PRIMITIVES (all use cx,cy,cz center + rx,ry,rz sizes):
- "ellipsoid": rounded/organic shapes (bodies, heads, spheres). rx,ry,rz = radii on each axis
- "box": rectangular shapes (buildings, fins, panels). rx,ry,rz = half-extents
- "cylinder": tubes/rods/legs (circular cross-section, Y-axis). rx=radius, ry=half-height, rz=unused
- "torus": rings/wheels (donut in XY plane). rx=ring radius, rz=tube radius
- "cone": pointed shapes (nose cones, tips, tops). rx=base radius, ry=half-height

RULES:
- Use 3-10 parts total
- Particle count per part: 10-200 (larger parts get more)
- Proportions matter — a rocket is tall/thin, a dog is long/low
- For abstract concepts: create arrangements that evoke the feeling
  - "happiness" → expanding cluster of bright spheres and rings
  - "chaos" → scattered irregular shapes
  - "energy" → radiating spokes from center

MOTION PATTERNS: oscillate, rotate, pulse, wave, bounce, spiral, expand, sway, float
Choose one that fits how the subject naturally moves. List which parts should articulate.

COLOR THEMMES: warm, cool, vibrant, mono, nature, cosmic, fire, water, electric, pastel, earth, metallic`;

const LLM_SCHEMA = {
  type: 'object',
  properties: {
    parts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          shape: { type: 'string', enum: ['ellipsoid', 'box', 'cylinder', 'torus', 'cone'] },
          cx: { type: 'number' },
          cy: { type: 'number' },
          cz: { type: 'number' },
          rx: { type: 'number' },
          ry: { type: 'number' },
          rz: { type: 'number' },
          count: { type: 'number' }
        },
        required: ['name', 'shape', 'cx', 'cy', 'cz', 'rx', 'ry', 'rz', 'count']
      }
    },
    movableParts: { type: 'array', items: { type: 'string' } },
    motionPattern: { type: 'string', enum: ['oscillate', 'rotate', 'pulse', 'wave', 'bounce', 'spiral', 'expand', 'sway', 'float'] },
    colorTheme: { type: 'string', enum: ['warm', 'cool', 'vibrant', 'mono', 'nature', 'cosmic', 'fire', 'water', 'electric', 'pastel', 'earth', 'metallic'] }
  },
  required: ['parts', 'motionPattern', 'colorTheme']
};

/**
 * Universal async swarm generation — LLM infers the subject's shape and
 * returns a primitive spec, which is assembled into point cloud + motion keyframes.
 * Falls back to a local geometric approximation on any error.
 */
export async function generateSwarmTargetsAsync(subject, fullQuery) {
  const seed = generateVariationSeed();

  // === STAGE 0: Reference silhouette library — check FIRST ===
  // Known subjects (bird, dog, cat, car, tree, etc.) use hand-crafted specs
  // that produce clearly recognizable shapes, avoiding LLM guesswork.
  const refSpec = matchReferenceSilhouette(subject, fullQuery);
  if (refSpec) {
    return applyCreativeToSwarm(buildSwarmFromSpec(refSpec, seed), _pendingCreativeDirection);
  }

  // === STAGE 0.5: Self-evolving learned spec cache ===
  // If we've previously generated a spec for this subject via LLM,
  // reuse it — but apply creative mutations so the SAME subject renders
  // DIFFERENTLY each time. Abstract subjects are never cached (always fresh).
  const learnedSpec = getLearnedSpec(subject);
  if (learnedSpec && !isAbstractSubject(subject)) {
    return applyCreativeToSwarm(buildSwarmFromSpec(mutateSpecCreative(learnedSpec), seed), _pendingCreativeDirection);
  }

  // === STAGE 1: LLM-driven shape inference for novel subjects ===
  try {
    const result = await Promise.race([
      base44.integrations.Core.InvokeLLM({
        prompt: LLM_PROMPT_TEMPLATE(subject, fullQuery || ''),
        response_json_schema: LLM_SCHEMA,
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('LLM timeout')), 8000)),
    ]);

    if (!result || !result.parts || result.parts.length === 0) {
      throw new Error('Empty LLM response');
    }

    // === Self-evolving: cache the LLM-generated spec so future requests
    // for this subject reuse it instantly. Abstract subjects are NOT cached
    // — they always get fresh LLM generation for maximum creative variety. ===
    if (!isAbstractSubject(subject)) {
      cacheLearnedSpec(subject, result);
    }

    return applyCreativeToSwarm(buildSwarmFromSpec(result, seed), _pendingCreativeDirection);
  } catch (e) {
    // === STAGE 2: Procedural fallback for abstract/novel subjects ===
    return applyCreativeToSwarm(generateGenericSwarm(subject, fullQuery, seed), _pendingCreativeDirection);
  }
}

// === Creative direction injection point ===
// The nanotech engine sets this before calling generateSwarmTargetsAsync
// so the creative specialists' recommendations get applied to the swarm data.
let _pendingCreativeDirection = null;
export function setCreativeDirection(direction) {
  _pendingCreativeDirection = direction;
}

// ---- Local Fallback: Best-Effort Geometric Approximation ----

function generateAbstractSpec() {
  const partCount = 3 + Math.floor(Math.random() * 4);
  const parts = [];
  const shapes = ['ellipsoid', 'box', 'cylinder', 'torus', 'cone'];
  for (let i = 0; i < partCount; i++) {
    const angle = (i / partCount) * Math.PI * 2;
    const r = 0.2 + Math.random() * 0.3;
    parts.push({
      name: `part${i}`,
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      cx: Math.cos(angle) * r,
      cy: Math.sin(angle) * r * 0.7,
      cz: (Math.random() - 0.5) * 0.3,
      rx: 0.08 + Math.random() * 0.12,
      ry: 0.08 + Math.random() * 0.12,
      rz: 0.08 + Math.random() * 0.12,
      count: 30 + Math.floor(Math.random() * 50),
    });
  }
  return {
    parts,
    movableParts: parts.map(p => p.name),
    motionPattern: ['float', 'pulse', 'wave', 'spiral'][Math.floor(Math.random() * 4)],
    colorTheme: ['cosmic', 'vibrant', 'electric', 'cool'][Math.floor(Math.random() * 4)],
  };
}

function generateGenericSwarm(subject, fullQuery, seed) {
  const q = (subject + ' ' + (fullQuery || '')).toLowerCase();
  let spec;

  if (/tree|plant|flower|bush/.test(q)) {
    spec = {
      parts: [
        { name: 'trunk', shape: 'cylinder', cx: 0, cy: -0.3, cz: 0, rx: 0.05, ry: 0.3, rz: 0.05, count: 40 },
        { name: 'canopy', shape: 'ellipsoid', cx: 0, cy: 0.3, cz: 0, rx: 0.35, ry: 0.3, rz: 0.35, count: 150 },
        { name: 'branch1', shape: 'cylinder', cx: 0.15, cy: 0.15, cz: 0, rx: 0.02, ry: 0.12, rz: 0.02, count: 12 },
        { name: 'branch2', shape: 'cylinder', cx: -0.12, cy: 0.2, cz: 0.05, rx: 0.02, ry: 0.1, rz: 0.02, count: 10 },
      ],
      movableParts: ['canopy', 'branch1', 'branch2'],
      motionPattern: 'sway',
      colorTheme: 'nature',
    };
  } else if (/rocket|missile|shuttle|spaceship/.test(q)) {
    spec = {
      parts: [
        { name: 'body', shape: 'cylinder', cx: 0, cy: 0, cz: 0, rx: 0.08, ry: 0.4, rz: 0.08, count: 100 },
        { name: 'nose', shape: 'cone', cx: 0, cy: 0.5, cz: 0, rx: 0.08, ry: 0.15, rz: 0.08, count: 40 },
        { name: 'finL', shape: 'box', cx: -0.12, cy: -0.3, cz: 0, rx: 0.04, ry: 0.1, rz: 0.02, count: 15 },
        { name: 'finR', shape: 'box', cx: 0.12, cy: -0.3, cz: 0, rx: 0.04, ry: 0.1, rz: 0.02, count: 15 },
        { name: 'flame', shape: 'cone', cx: 0, cy: -0.55, cz: 0, rx: 0.06, ry: 0.12, rz: 0.06, count: 25 },
      ],
      movableParts: ['flame'],
      motionPattern: 'expand',
      colorTheme: 'fire',
    };
  } else if (/top|spin|gyro|spinning/.test(q)) {
    spec = {
      parts: [
        { name: 'body', shape: 'cone', cx: 0, cy: 0.1, cz: 0, rx: 0.2, ry: 0.25, rz: 0.2, count: 100 },
        { name: 'tip', shape: 'cone', cx: 0, cy: -0.25, cz: 0, rx: 0.03, ry: 0.1, rz: 0.03, count: 20 },
        { name: 'handle', shape: 'cylinder', cx: 0, cy: 0.4, cz: 0, rx: 0.015, ry: 0.08, rz: 0.015, count: 10 },
      ],
      movableParts: [],
      motionPattern: 'rotate',
      colorTheme: 'metallic',
    };
  } else if (/happy|joy|love|peace|calm|bliss/.test(q)) {
    spec = {
      parts: [
        { name: 'core', shape: 'ellipsoid', cx: 0, cy: 0, cz: 0, rx: 0.15, ry: 0.15, rz: 0.15, count: 60 },
        { name: 'ring1', shape: 'torus', cx: 0, cy: 0, cz: 0, rx: 0.3, ry: 0.3, rz: 0.02, count: 40 },
        { name: 'ring2', shape: 'torus', cx: 0, cy: 0, cz: 0, rx: 0.45, ry: 0.45, rz: 0.015, count: 30 },
        { name: 'spark1', shape: 'ellipsoid', cx: 0.35, cy: 0.2, cz: 0, rx: 0.04, ry: 0.04, rz: 0.04, count: 10 },
        { name: 'spark2', shape: 'ellipsoid', cx: -0.3, cy: -0.15, cz: 0.1, rx: 0.035, ry: 0.035, rz: 0.035, count: 8 },
        { name: 'spark3', shape: 'ellipsoid', cx: 0.1, cy: 0.35, cz: -0.1, rx: 0.03, ry: 0.03, rz: 0.03, count: 6 },
      ],
      movableParts: ['ring1', 'ring2', 'spark1', 'spark2', 'spark3'],
      motionPattern: 'pulse',
      colorTheme: 'warm',
    };
  } else if (/sad|grief|sorrow|melanchol/.test(q)) {
    spec = {
      parts: [
        { name: 'core', shape: 'ellipsoid', cx: 0, cy: -0.1, cz: 0, rx: 0.2, ry: 0.15, rz: 0.2, count: 80 },
        { name: 'drop1', shape: 'ellipsoid', cx: 0.08, cy: 0.2, cz: 0, rx: 0.02, ry: 0.04, rz: 0.02, count: 8 },
        { name: 'drop2', shape: 'ellipsoid', cx: -0.08, cy: 0.15, cz: 0, rx: 0.018, ry: 0.035, rz: 0.018, count: 7 },
      ],
      movableParts: ['drop1', 'drop2'],
      motionPattern: 'float',
      colorTheme: 'water',
    };
  } else if (/star|sun|planet|moon|orbit|solar|galaxy/.test(q)) {
    spec = {
      parts: [
        { name: 'core', shape: 'ellipsoid', cx: 0, cy: 0, cz: 0, rx: 0.2, ry: 0.2, rz: 0.2, count: 80 },
        { name: 'orbit1', shape: 'torus', cx: 0, cy: 0, cz: 0, rx: 0.4, ry: 0.4, rz: 0.008, count: 30 },
        { name: 'orbit2', shape: 'torus', cx: 0, cy: 0, cz: 0, rx: 0.55, ry: 0.55, rz: 0.006, count: 25 },
        { name: 'satellite', shape: 'ellipsoid', cx: 0.4, cy: 0, cz: 0, rx: 0.03, ry: 0.03, rz: 0.03, count: 8 },
      ],
      movableParts: ['satellite'],
      motionPattern: 'rotate',
      colorTheme: 'cosmic',
    };
  } else if (/build|tower|skyscraper|castle|house/.test(q)) {
    spec = {
      parts: [
        { name: 'base', shape: 'box', cx: 0, cy: -0.4, cz: 0, rx: 0.3, ry: 0.1, rz: 0.3, count: 80 },
        { name: 'tower', shape: 'box', cx: 0, cy: 0, cz: 0, rx: 0.15, ry: 0.4, rz: 0.15, count: 100 },
        { name: 'spire', shape: 'cone', cx: 0, cy: 0.5, cz: 0, rx: 0.1, ry: 0.2, rz: 0.1, count: 30 },
      ],
      movableParts: [],
      motionPattern: 'float',
      colorTheme: 'metallic',
    };
  } else {
    spec = generateAbstractSpec();
  }

  return buildSwarmFromSpec(spec, seed);
}

/**
 * Synchronous fallback — used when async LLM generation fails or is unavailable.
 * Produces a best-effort geometric approximation from keyword heuristics.
 */
export function generateSwarmTargets(subject, fullQuery) {
  const seed = generateVariationSeed();
  // Check reference library first — known shapes always use the curated spec
  const refSpec = matchReferenceSilhouette(subject, fullQuery);
  if (refSpec) {
    return applyCreativeToSwarm(buildSwarmFromSpec(refSpec, seed), _pendingCreativeDirection);
  }
  // Check learned spec cache — shapes the library taught itself.
  // Apply creative mutations so the same subject renders differently each time.
  const learnedSpec = getLearnedSpec(subject);
  if (learnedSpec && !isAbstractSubject(subject)) {
    return applyCreativeToSwarm(buildSwarmFromSpec(mutateSpecCreative(learnedSpec), seed), _pendingCreativeDirection);
  }
  return applyCreativeToSwarm(generateGenericSwarm(subject, fullQuery, seed), _pendingCreativeDirection);
}
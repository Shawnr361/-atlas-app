/**
 * ATLAS Creative Specialist Engine
 *
 * A team of virtual creative specialists that review and enhance every
 * nanobot render. Each specialist contributes a layer of creative
 * improvement — color grading, particle effects, composition, and
 * motion design — so renders get progressively more innovative with
 * every response.
 *
 * Specialists:
 *  - Creative Director: picks the overall visual theme and mood
 *  - Colorist: applies harmonized color grading and accent shifts
 *  - FX Artist: adds particle trails, glow blooms, and ambient sparkles
 *  - Composition Designer: adjusts camera framing, depth, and scale
 *  - Motion Designer: enhances movement dynamics and rhythm
 *
 * The engine is deterministic-per-session but varied — each response
 * gets a fresh creative direction that builds on the last.
 */

import * as THREE from 'three';
import { base44 } from '@/api/base44Client';

// === Specialist definitions ===
const SPECIALISTS = [
  {
    name: 'Creative Director',
    role: 'Visual Theme & Mood',
    description: 'Selects the creative direction for each render — cinematic, ethereal, cyberpunk, organic, etc.',
    palettes: ['cinematic', 'ethereal', 'cyberpunk', 'organic', 'monochrome', 'sunset', 'aurora', 'deep-space', 'neon', 'crystal'],
    moods: ['contemplative', 'energetic', 'serene', 'dramatic', 'playful', 'mysterious', 'triumphant', 'melancholic'],
  },
  {
    name: 'Colorist',
    role: 'Color Grading',
    description: 'Applies harmonized color grading, accent shifts, and tonal balance.',
    shifts: [-0.12, -0.06, -0.03, 0, 0.03, 0.06, 0.12],
    saturations: [0.85, 0.95, 1.0, 1.1, 1.2, 1.35],
  },
  {
    name: 'FX Artist',
    role: 'Particle Effects',
    description: 'Adds glow blooms, trailing particles, ambient sparkles, and depth haze.',
    effects: ['bloom', 'trails', 'sparkles', 'depth-haze', 'rim-glow', 'pulse-aura'],
  },
  {
    name: 'Composition Designer',
    role: 'Camera & Framing',
    description: 'Adjusts camera angle, zoom, depth of field, and framing.',
    scales: [0.85, 0.92, 1.0, 1.08, 1.15],
    tilts: [-0.15, -0.08, 0, 0.08, 0.15],
  },
  {
    name: 'Motion Designer',
    role: 'Movement Dynamics',
    description: 'Enhances motion rhythm, rotation speed, and particle flow dynamics.',
    speeds: [0.7, 0.85, 1.0, 1.15, 1.3, 1.5],
    dynamics: ['gentle', 'flowing', 'rhythmic', 'dynamic', 'kinetic', 'explosive'],
  },
];

// === Session state — tracks creative progression ===
let sessionState = {
  renderCount: 0,
  lastPalette: null,
  lastMood: null,
  creativeDirection: null,
  llmDirectionPending: false,
};

// === Pick a fresh value that differs from last ===
function pickFresh(arr, last) {
  const fresh = arr.filter(v => v !== last);
  return fresh[Math.floor(Math.random() * fresh.length)];
}

// === Local creative direction (instant, no LLM needed) ===
function generateLocalDirection() {
  const director = SPECIALISTS[0];
  const palette = pickFresh(director.palettes, sessionState.lastPalette);
  const mood = pickFresh(director.moods, sessionState.lastMood);

  const colorist = SPECIALISTS[1];
  const hueShift = colorist.shifts[Math.floor(Math.random() * colorist.shifts.length)];
  const saturation = colorist.saturations[Math.floor(Math.random() * colorist.saturations.length)];

  const fx = SPECIALISTS[2];
  const effectCount = 2 + Math.floor(Math.random() * 2);
  const effects = [...fx.effects].sort(() => Math.random() - 0.5).slice(0, effectCount);

  const comp = SPECIALISTS[3];
  const scale = comp.scales[Math.floor(Math.random() * comp.scales.length)];
  const tilt = comp.tilts[Math.floor(Math.random() * comp.tilts.length)];

  const motion = SPECIALISTS[4];
  const speed = motion.speeds[Math.floor(Math.random() * motion.speeds.length)];
  const dynamic = motion.dynamics[Math.floor(Math.random() * motion.dynamics.length)];

  sessionState.lastPalette = palette;
  sessionState.lastMood = mood;

  return {
    palette,
    mood,
    hueShift,
    saturation,
    effects,
    scale,
    tilt,
    motionSpeed: speed,
    motionDynamic: dynamic,
    specialistNames: SPECIALISTS.map(s => s.name),
    renderNumber: ++sessionState.renderCount,
    source: 'local',
  };
}

// === LLM-driven creative direction (periodic, for fresh innovation) ===
async function generateLLMDirection(subject, responseText) {
  if (sessionState.llmDirectionPending) return null;
  sessionState.llmDirectionPending = true;

  try {
    const result = await Promise.race([
      base44.integrations.Core.InvokeLLM({
        prompt: `You are ATLAS's team of 5 creative specialists — a Creative Director, Colorist, FX Artist, Composition Designer, and Motion Designer.

A nanobot swarm render is being prepared for: "${subject}"
Response context: "${(responseText || '').substring(0, 300)}"

Generate a CREATIVE DIRECTION that is innovative and visually striking. Think like a world-class VFX supervisor.

Choose from these fields:
- palette: one of cinematic, ethereal, cyberpunk, organic, monochrome, sunset, aurora, deep-space, neon, crystal, ember, frost, bioluminescent, holographic, volcanic
- mood: one of contemplative, energetic, serene, dramatic, playful, mysterious, triumphant, melancholic, electric, dreamlike, cosmic, primal
- hueShift: number between -0.15 and 0.15 (color temperature shift)
- saturation: number between 0.8 and 1.4 (color intensity multiplier)
- effects: array of 2-4 from: bloom, trails, sparkles, depth-haze, rim-glow, pulse-aura, vortex-trail, light-shaft, particle-drift, energy-ring
- scale: number between 0.85 and 1.2 (overall render scale)
- tilt: number between -0.15 and 0.15 (camera tilt angle)
- motionSpeed: number between 0.7 and 1.5 (animation speed multiplier)
- motionDynamic: one of gentle, flowing, rhythmic, dynamic, kinetic, explosive, liquid, elastic, magnetic
- creativeNote: a one-sentence creative rationale for the direction`,
        response_json_schema: {
          type: 'object',
          properties: {
            palette: { type: 'string' },
            mood: { type: 'string' },
            hueShift: { type: 'number' },
            saturation: { type: 'number' },
            effects: { type: 'array', items: { type: 'string' } },
            scale: { type: 'number' },
            tilt: { type: 'number' },
            motionSpeed: { type: 'number' },
            motionDynamic: { type: 'string' },
            creativeNote: { type: 'string' },
          },
          required: ['palette', 'mood', 'hueShift', 'saturation', 'effects', 'scale', 'motionSpeed', 'motionDynamic'],
        },
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('creative direction timeout')), 5000)),
    ]);

    sessionState.lastPalette = result.palette;
    sessionState.lastMood = result.mood;
    result.renderNumber = ++sessionState.renderCount;
    result.specialistNames = SPECIALISTS.map(s => s.name);
    result.source = 'llm';
    sessionState.creativeDirection = result;
    return result;
  } catch {
    return null;
  } finally {
    sessionState.llmDirectionPending = false;
  }
}

/**
 * Main entry — called on every render to get creative enhancements.
 * Returns a creative direction object that simParams/vizType can use.
 *
 * @param {string} subject - the render subject
 * @param {string} responseText - the AI response text
 * @returns {object} creative direction with palette, mood, effects, etc.
 */
export function getCreativeDirection(subject, responseText) {
  // Use cached LLM direction if fresh enough (within last 5 renders)
  if (sessionState.creativeDirection &&
      sessionState.renderCount - sessionState.creativeDirection.renderNumber < 5) {
    // Apply local mutations on top for variety
    const base = sessionState.creativeDirection;
    return {
      ...base,
      hueShift: base.hueShift + (Math.random() - 0.5) * 0.04,
      motionSpeed: base.motionSpeed * (0.95 + Math.random() * 0.1),
      renderNumber: sessionState.renderCount,
      mutated: true,
    };
  }

  // Generate fresh local direction (instant)
  const direction = generateLocalDirection();

  // Kick off LLM direction in background (non-blocking, for next render)
  if (!sessionState.llmDirectionPending) {
    generateLLMDirection(subject, responseText).catch(() => {});
  }

  return direction;
}

/**
 * Applies creative direction to swarm simParams — modifies colors,
 * motion, and scale based on the creative specialist recommendations.
 */
export function applyCreativeToSwarm(swarmData, direction) {
  if (!swarmData || !direction) return swarmData;

  let colors = [...(swarmData.colors || [])];

  // === Colorist: hue shift + saturation ===
  if (direction.hueShift || direction.saturation) {
    colors = colors.map(hex => {
      const c = new THREE.Color(hex);
      const hsl = {};
      c.getHSL(hsl);
      c.setHSL(
        (hsl.h + (direction.hueShift || 0) + 1) % 1,
        Math.min(1, hsl.s * (direction.saturation || 1)),
        hsl.l
      );
      return c.getHex();
    });
  }

  // === Motion Designer: speed adjustment ===
  const rotationSpeed = (swarmData.rotationSpeed || 0.3) * (direction.motionSpeed || 1);

  // === Composition Designer: scale (reflected in particle density perception) ===
  const adjustedScale = direction.scale || 1;

  return {
    ...swarmData,
    colors,
    rotationSpeed,
    creativeScale: adjustedScale,
    creativeTilt: direction.tilt || 0,
    creativeDirection: direction,
  };
}

/**
 * Returns the list of specialist profiles — used for display in vitals.
 */
export function getSpecialists() {
  return SPECIALISTS.map(s => ({ ...s }));
}

/**
 * Returns current session state — render count, current palette/mood.
 */
export function getCreativeSessionState() {
  return {
    renderCount: sessionState.renderCount,
    currentPalette: sessionState.lastPalette,
    currentMood: sessionState.lastMood,
    hasLLMDirection: !!sessionState.creativeDirection,
  };
}
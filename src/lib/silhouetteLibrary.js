/**
 * Reference Silhouette Library
 *
 * Hand-crafted point cloud specs for common simulation subjects. These produce
 * clearly recognizable shapes — used BEFORE falling back to LLM inference or
 * procedural generation. Each spec is tuned so the assembled particle swarm
 * forms a distinct, recognizable silhouette.
 *
 * Returns a spec object compatible with buildSwarmFromSpec() in swarmSilhouette.js.
 */

// ============================================================
// ANIMALS
// ============================================================

const BIRD = {
  parts: [
    // Body — elongated horizontally (front-to-back on Z axis)
    { name: 'body', shape: 'ellipsoid', cx: 0, cy: 0, cz: 0, rx: 0.10, ry: 0.08, rz: 0.18, count: 120 },
    // Head — smaller sphere, front-top
    { name: 'head', shape: 'ellipsoid', cx: 0, cy: 0.08, cz: 0.18, rx: 0.055, ry: 0.055, rz: 0.055, count: 50 },
    // Beak — small cone pointing forward
    { name: 'beak', shape: 'cone', cx: 0, cy: 0.08, cz: 0.27, rx: 0.015, ry: 0.04, rz: 0.015, count: 15 },
    // Tail — flat fan extending backward
    { name: 'tail', shape: 'box', cx: 0, cy: 0.03, cz: -0.22, rx: 0.07, ry: 0.008, rz: 0.06, count: 30 },
    // Left wing — flat, wide, extending left
    { name: 'wingL', shape: 'ellipsoid', cx: -0.28, cy: 0.04, cz: 0, rx: 0.28, ry: 0.015, rz: 0.10, count: 80 },
    // Right wing — flat, wide, extending right
    { name: 'wingR', shape: 'ellipsoid', cx: 0.28, cy: 0.04, cz: 0, rx: 0.28, ry: 0.015, rz: 0.10, count: 80 },
  ],
  movableParts: ['wingL', 'wingR', 'body'],
  motionPattern: 'wave',
  colorTheme: 'cool',
};

const DOG = {
  parts: [
    // Body — elongated horizontally
    { name: 'body', shape: 'ellipsoid', cx: 0, cy: 0.05, cz: 0, rx: 0.12, ry: 0.09, rz: 0.20, count: 120 },
    // Head — front-top
    { name: 'head', shape: 'ellipsoid', cx: 0, cy: 0.12, cz: 0.22, rx: 0.08, ry: 0.08, rz: 0.08, count: 60 },
    // Snout — cone extending forward
    { name: 'snout', shape: 'cone', cx: 0, cy: 0.10, cz: 0.33, rx: 0.035, ry: 0.06, rz: 0.035, count: 20 },
    // Front legs
    { name: 'legFL', shape: 'cylinder', cx: -0.07, cy: -0.20, cz: 0.14, rx: 0.025, ry: 0.14, rz: 0.025, count: 15 },
    { name: 'legFR', shape: 'cylinder', cx: 0.07, cy: -0.20, cz: 0.14, rx: 0.025, ry: 0.14, rz: 0.025, count: 15 },
    // Back legs
    { name: 'legBL', shape: 'cylinder', cx: -0.07, cy: -0.20, cz: -0.14, rx: 0.025, ry: 0.14, rz: 0.025, count: 15 },
    { name: 'legBR', shape: 'cylinder', cx: 0.07, cy: -0.20, cz: -0.14, rx: 0.025, ry: 0.14, rz: 0.025, count: 15 },
    // Tail — back, wagging
    { name: 'tail', shape: 'cylinder', cx: 0, cy: 0.10, cz: -0.25, rx: 0.015, ry: 0.12, rz: 0.015, count: 12 },
    // Ears — two small ellipsoids on head sides
    { name: 'earL', shape: 'ellipsoid', cx: -0.06, cy: 0.20, cz: 0.22, rx: 0.02, ry: 0.04, rz: 0.03, count: 8 },
    { name: 'earR', shape: 'ellipsoid', cx: 0.06, cy: 0.20, cz: 0.22, rx: 0.02, ry: 0.04, rz: 0.03, count: 8 },
  ],
  movableParts: ['tail', 'legFL', 'legFR', 'legBL', 'legBR'],
  motionPattern: 'sway',
  colorTheme: 'warm',
};

const CAT = {
  parts: [
    // Body — sleek, elongated
    { name: 'body', shape: 'ellipsoid', cx: 0, cy: 0.05, cz: 0, rx: 0.10, ry: 0.08, rz: 0.18, count: 100 },
    // Head — rounder than dog
    { name: 'head', shape: 'ellipsoid', cx: 0, cy: 0.14, cz: 0.20, rx: 0.07, ry: 0.07, rz: 0.07, count: 55 },
    // Snout — smaller, shorter
    { name: 'snout', shape: 'cone', cx: 0, cy: 0.12, cz: 0.28, rx: 0.025, ry: 0.04, rz: 0.025, count: 12 },
    // Pointed ears — cones on top of head
    { name: 'earL', shape: 'cone', cx: -0.05, cy: 0.24, cz: 0.20, rx: 0.02, ry: 0.05, rz: 0.02, count: 10 },
    { name: 'earR', shape: 'cone', cx: 0.05, cy: 0.24, cz: 0.20, rx: 0.02, ry: 0.05, rz: 0.02, count: 10 },
    // Front legs
    { name: 'legFL', shape: 'cylinder', cx: -0.06, cy: -0.18, cz: 0.12, rx: 0.022, ry: 0.12, rz: 0.022, count: 12 },
    { name: 'legFR', shape: 'cylinder', cx: 0.06, cy: -0.18, cz: 0.12, rx: 0.022, ry: 0.12, rz: 0.022, count: 12 },
    // Back legs
    { name: 'legBL', shape: 'cylinder', cx: -0.06, cy: -0.18, cz: -0.12, rx: 0.022, ry: 0.12, rz: 0.022, count: 12 },
    { name: 'legBR', shape: 'cylinder', cx: 0.06, cy: -0.18, cz: -0.12, rx: 0.022, ry: 0.12, rz: 0.022, count: 12 },
    // Long tail — curving up
    { name: 'tail', shape: 'cylinder', cx: 0, cy: 0.08, cz: -0.22, rx: 0.012, ry: 0.16, rz: 0.012, count: 14 },
  ],
  movableParts: ['tail', 'earL', 'earR'],
  motionPattern: 'sway',
  colorTheme: 'warm',
};

const HORSE = {
  parts: [
    // Body — large, elongated
    { name: 'body', shape: 'ellipsoid', cx: 0, cy: 0.08, cz: 0, rx: 0.14, ry: 0.10, rz: 0.24, count: 130 },
    // Neck — angled up-forward
    { name: 'neck', shape: 'cylinder', cx: 0, cy: 0.22, cz: 0.18, rx: 0.06, ry: 0.14, rz: 0.06, count: 35 },
    // Head — long
    { name: 'head', shape: 'ellipsoid', cx: 0, cy: 0.32, cz: 0.28, rx: 0.05, ry: 0.08, rz: 0.10, count: 40 },
    // Mane — along neck top
    { name: 'mane', shape: 'box', cx: 0, cy: 0.24, cz: 0.16, rx: 0.02, ry: 0.10, rz: 0.06, count: 15 },
    // Front legs
    { name: 'legFL', shape: 'cylinder', cx: -0.08, cy: -0.22, cz: 0.16, rx: 0.03, ry: 0.18, rz: 0.03, count: 18 },
    { name: 'legFR', shape: 'cylinder', cx: 0.08, cy: -0.22, cz: 0.16, rx: 0.03, ry: 0.18, rz: 0.03, count: 18 },
    // Back legs
    { name: 'legBL', shape: 'cylinder', cx: -0.08, cy: -0.22, cz: -0.16, rx: 0.03, ry: 0.18, rz: 0.03, count: 18 },
    { name: 'legBR', shape: 'cylinder', cx: 0.08, cy: -0.22, cz: -0.16, rx: 0.03, ry: 0.18, rz: 0.03, count: 18 },
    // Tail — long, flowing
    { name: 'tail', shape: 'cylinder', cx: 0, cy: 0.05, cz: -0.28, rx: 0.02, ry: 0.18, rz: 0.02, count: 16 },
    // Ears
    { name: 'earL', shape: 'cone', cx: -0.03, cy: 0.42, cz: 0.26, rx: 0.012, ry: 0.03, rz: 0.012, count: 5 },
    { name: 'earR', shape: 'cone', cx: 0.03, cy: 0.42, cz: 0.26, rx: 0.012, ry: 0.03, rz: 0.012, count: 5 },
  ],
  movableParts: ['tail', 'mane', 'legFL', 'legFR', 'legBL', 'legBR'],
  motionPattern: 'sway',
  colorTheme: 'earth',
};

const FISH = {
  parts: [
    // Body — torpedo shape, elongated on Z
    { name: 'body', shape: 'ellipsoid', cx: 0, cy: 0, cz: 0, rx: 0.08, ry: 0.10, rz: 0.18, count: 100 },
    // Tail fin — flat, vertical, back
    { name: 'tail', shape: 'box', cx: 0, cy: 0, cz: -0.22, rx: 0.008, ry: 0.10, rz: 0.05, count: 25 },
    // Dorsal fin — top
    { name: 'dorsal', shape: 'box', cx: 0, cy: 0.12, cz: -0.05, rx: 0.008, ry: 0.05, rz: 0.06, count: 15 },
    // Pectoral fins — sides
    { name: 'finL', shape: 'box', cx: -0.08, cy: 0.02, cz: 0.05, rx: 0.04, ry: 0.008, rz: 0.04, count: 10 },
    { name: 'finR', shape: 'box', cx: 0.08, cy: 0.02, cz: 0.05, rx: 0.04, ry: 0.008, rz: 0.04, count: 10 },
    // Eye — small
    { name: 'eye', shape: 'ellipsoid', cx: 0.05, cy: 0.03, cz: 0.15, rx: 0.012, ry: 0.012, rz: 0.012, count: 6 },
  ],
  movableParts: ['tail', 'dorsal', 'finL', 'finR'],
  motionPattern: 'wave',
  colorTheme: 'water',
};

const BUTTERFLY = {
  parts: [
    // Body — thin, vertical
    { name: 'body', shape: 'ellipsoid', cx: 0, cy: 0, cz: 0, rx: 0.015, ry: 0.12, rz: 0.015, count: 25 },
    // Upper left wing — large
    { name: 'wingUL', shape: 'ellipsoid', cx: -0.22, cy: 0.05, cz: 0, rx: 0.22, ry: 0.14, rz: 0.008, count: 80 },
    // Upper right wing
    { name: 'wingUR', shape: 'ellipsoid', cx: 0.22, cy: 0.05, cz: 0, rx: 0.22, ry: 0.14, rz: 0.008, count: 80 },
    // Lower left wing — smaller
    { name: 'wingLL', shape: 'ellipsoid', cx: -0.15, cy: -0.10, cz: 0, rx: 0.15, ry: 0.10, rz: 0.008, count: 50 },
    // Lower right wing
    { name: 'wingLR', shape: 'ellipsoid', cx: 0.15, cy: -0.10, cz: 0, rx: 0.15, ry: 0.10, rz: 0.008, count: 50 },
    // Antennae
    { name: 'antL', shape: 'cylinder', cx: -0.02, cy: 0.16, cz: 0, rx: 0.003, ry: 0.04, rz: 0.003, count: 4 },
    { name: 'antR', shape: 'cylinder', cx: 0.02, cy: 0.16, cz: 0, rx: 0.003, ry: 0.04, rz: 0.003, count: 4 },
  ],
  movableParts: ['wingUL', 'wingUR', 'wingLL', 'wingLR'],
  motionPattern: 'pulse',
  colorTheme: 'vibrant',
};

// ============================================================
// VEHICLES
// ============================================================

const CAR = {
  parts: [
    // Lower body — wide, flat-ish
    { name: 'lowerBody', shape: 'box', cx: 0, cy: -0.05, cz: 0, rx: 0.30, ry: 0.08, rz: 0.16, count: 100 },
    // Upper cabin — smaller, on top
    { name: 'cabin', shape: 'box', cx: 0, cy: 0.08, cz: -0.02, rx: 0.18, ry: 0.07, rz: 0.12, count: 60 },
    // Wheels — 4 tori
    { name: 'wheelFL', shape: 'torus', cx: -0.26, cy: -0.14, cz: 0.12, rx: 0.05, ry: 0.05, rz: 0.015, count: 20 },
    { name: 'wheelFR', shape: 'torus', cx: 0.26, cy: -0.14, cz: 0.12, rx: 0.05, ry: 0.05, rz: 0.015, count: 20 },
    { name: 'wheelBL', shape: 'torus', cx: -0.26, cy: -0.14, cz: -0.12, rx: 0.05, ry: 0.05, rz: 0.015, count: 20 },
    { name: 'wheelBR', shape: 'torus', cx: 0.26, cy: -0.14, cz: -0.12, rx: 0.05, ry: 0.05, rz: 0.015, count: 20 },
    // Headlights
    { name: 'lightL', shape: 'ellipsoid', cx: -0.12, cy: -0.05, cz: 0.18, rx: 0.02, ry: 0.02, rz: 0.01, count: 6 },
    { name: 'lightR', shape: 'ellipsoid', cx: 0.12, cy: -0.05, cz: 0.18, rx: 0.02, ry: 0.02, rz: 0.01, count: 6 },
  ],
  movableParts: ['wheelFL', 'wheelFR', 'wheelBL', 'wheelBR'],
  motionPattern: 'rotate',
  colorTheme: 'metallic',
};

// ============================================================
// NATURE / PLANTS
// ============================================================

const TREE = {
  parts: [
    // Trunk — thick cylinder
    { name: 'trunk', shape: 'cylinder', cx: 0, cy: -0.35, cz: 0, rx: 0.06, ry: 0.35, rz: 0.06, count: 50 },
    // Main canopy — large ellipsoid
    { name: 'canopy', shape: 'ellipsoid', cx: 0, cy: 0.25, cz: 0, rx: 0.35, ry: 0.30, rz: 0.35, count: 150 },
    // Branches
    { name: 'branchL', shape: 'cylinder', cx: 0.15, cy: 0.10, cz: 0, rx: 0.02, ry: 0.12, rz: 0.02, count: 12 },
    { name: 'branchR', shape: 'cylinder', cx: -0.14, cy: 0.15, cz: 0.05, rx: 0.02, ry: 0.10, rz: 0.02, count: 10 },
    // Small canopy clusters
    { name: 'canopyL', shape: 'ellipsoid', cx: 0.22, cy: 0.15, cz: 0, rx: 0.12, ry: 0.10, rz: 0.12, count: 40 },
    { name: 'canopyR', shape: 'ellipsoid', cx: -0.20, cy: 0.20, cz: 0.05, rx: 0.10, ry: 0.09, rz: 0.10, count: 35 },
  ],
  movableParts: ['canopy', 'canopyL', 'canopyR', 'branchL', 'branchR'],
  motionPattern: 'sway',
  colorTheme: 'nature',
};

const FLOWER = {
  parts: [
    // Stem
    { name: 'stem', shape: 'cylinder', cx: 0, cy: -0.30, cz: 0, rx: 0.015, ry: 0.30, rz: 0.015, count: 20 },
    // Center
    { name: 'center', shape: 'ellipsoid', cx: 0, cy: 0.15, cz: 0, rx: 0.06, ry: 0.06, rz: 0.06, count: 30 },
    // Petals — 6 arranged radially
    { name: 'petal1', shape: 'ellipsoid', cx: 0.16, cy: 0.15, cz: 0, rx: 0.10, ry: 0.04, rz: 0.06, count: 25 },
    { name: 'petal2', shape: 'ellipsoid', cx: -0.16, cy: 0.15, cz: 0, rx: 0.10, ry: 0.04, rz: 0.06, count: 25 },
    { name: 'petal3', shape: 'ellipsoid', cx: 0.08, cy: 0.15, cz: 0.14, rx: 0.10, ry: 0.04, rz: 0.06, count: 25 },
    { name: 'petal4', shape: 'ellipsoid', cx: -0.08, cy: 0.15, cz: 0.14, rx: 0.10, ry: 0.04, rz: 0.06, count: 25 },
    { name: 'petal5', shape: 'ellipsoid', cx: 0.08, cy: 0.15, cz: -0.14, rx: 0.10, ry: 0.04, rz: 0.06, count: 25 },
    { name: 'petal6', shape: 'ellipsoid', cx: -0.08, cy: 0.15, cz: -0.14, rx: 0.10, ry: 0.04, rz: 0.06, count: 25 },
    // Leaves
    { name: 'leafL', shape: 'ellipsoid', cx: -0.10, cy: -0.15, cz: 0, rx: 0.06, ry: 0.03, rz: 0.04, count: 12 },
    { name: 'leafR', shape: 'ellipsoid', cx: 0.10, cy: -0.05, cz: 0, rx: 0.06, ry: 0.03, rz: 0.04, count: 12 },
  ],
  movableParts: ['petal1', 'petal2', 'petal3', 'petal4', 'petal5', 'petal6'],
  motionPattern: 'sway',
  colorTheme: 'pastel',
};

// ============================================================
// PEOPLE
// ============================================================

const PERSON = {
  parts: [
    // Head
    { name: 'head', shape: 'ellipsoid', cx: 0, cy: 0.35, cz: 0, rx: 0.08, ry: 0.09, rz: 0.08, count: 50 },
    // Torso
    { name: 'torso', shape: 'box', cx: 0, cy: 0.05, cz: 0, rx: 0.12, ry: 0.18, rz: 0.07, count: 80 },
    // Arms — hanging at sides
    { name: 'armL', shape: 'cylinder', cx: -0.16, cy: 0.05, cz: 0, rx: 0.03, ry: 0.16, rz: 0.03, count: 20 },
    { name: 'armR', shape: 'cylinder', cx: 0.16, cy: 0.05, cz: 0, rx: 0.03, ry: 0.16, rz: 0.03, count: 20 },
    // Legs
    { name: 'legL', shape: 'cylinder', cx: -0.06, cy: -0.25, cz: 0, rx: 0.035, ry: 0.20, rz: 0.035, count: 25 },
    { name: 'legR', shape: 'cylinder', cx: 0.06, cy: -0.25, cz: 0, rx: 0.035, ry: 0.20, rz: 0.035, count: 25 },
  ],
  movableParts: ['armL', 'armR', 'legL', 'legR'],
  motionPattern: 'sway',
  colorTheme: 'cool',
};

// ============================================================
// ATLAS HERSELF — her own avatar/form
// ============================================================

const ATLAS_AVATAR = {
  parts: [
    // === Head — elongated, crystalline ===
    { name: 'head', shape: 'ellipsoid', cx: 0, cy: 0.42, cz: 0, rx: 0.09, ry: 0.11, rz: 0.09, count: 80 },
    // === Glowing brain core inside head ===
    { name: 'brainCore', shape: 'ellipsoid', cx: 0, cy: 0.42, cz: 0, rx: 0.04, ry: 0.05, rz: 0.04, count: 40 },
    // === Energy halo/ring around head ===
    { name: 'halo', shape: 'torus', cx: 0, cy: 0.55, cz: 0, rx: 0.16, ry: 0.16, rz: 0.008, count: 50 },
    // === Neck ===
    { name: 'neck', shape: 'cylinder', cx: 0, cy: 0.28, cz: 0, rx: 0.03, ry: 0.05, rz: 0.03, count: 12 },
    // === Torso — sleek, angular ===
    { name: 'torso', shape: 'box', cx: 0, cy: 0.05, cz: 0, rx: 0.11, ry: 0.18, rz: 0.06, count: 100 },
    // === Chest core — glowing heart ===
    { name: 'heartCore', shape: 'ellipsoid', cx: 0, cy: 0.08, cz: 0.04, rx: 0.04, ry: 0.04, rz: 0.04, count: 35 },
    // === Energy rings around torso ===
    { name: 'torsoRing1', shape: 'torus', cx: 0, cy: 0.05, cz: 0, rx: 0.15, ry: 0.15, rz: 0.005, count: 25 },
    { name: 'torsoRing2', shape: 'torus', cx: 0, cy: 0.15, cz: 0, rx: 0.13, ry: 0.13, rz: 0.005, count: 20 },
    // === Arms — slightly raised, reaching outward ===
    { name: 'armL', shape: 'cylinder', cx: -0.18, cy: 0.08, cz: 0, rx: 0.025, ry: 0.14, rz: 0.025, count: 25 },
    { name: 'armR', shape: 'cylinder', cx: 0.18, cy: 0.08, cz: 0, rx: 0.025, ry: 0.14, rz: 0.025, count: 25 },
    // === Hands — energy orbs at fingertips ===
    { name: 'handL', shape: 'ellipsoid', cx: -0.22, cy: -0.08, cz: 0, rx: 0.025, ry: 0.025, rz: 0.025, count: 15 },
    { name: 'handR', shape: 'ellipsoid', cx: 0.22, cy: -0.08, cz: 0, rx: 0.025, ry: 0.025, rz: 0.025, count: 15 },
    // === Legs — standing pose ===
    { name: 'legL', shape: 'cylinder', cx: -0.05, cy: -0.25, cz: 0, rx: 0.03, ry: 0.18, rz: 0.03, count: 25 },
    { name: 'legR', shape: 'cylinder', cx: 0.05, cy: -0.25, cz: 0, rx: 0.03, ry: 0.18, rz: 0.03, count: 25 },
    // === Energy aura particles — floating around the body ===
    { name: 'aura1', shape: 'ellipsoid', cx: -0.28, cy: 0.15, cz: 0.1, rx: 0.02, ry: 0.02, rz: 0.02, count: 10 },
    { name: 'aura2', shape: 'ellipsoid', cx: 0.30, cy: 0.20, cz: -0.05, rx: 0.02, ry: 0.02, rz: 0.02, count: 10 },
    { name: 'aura3', shape: 'ellipsoid', cx: -0.18, cy: -0.10, cz: 0.12, rx: 0.015, ry: 0.015, rz: 0.015, count: 8 },
    { name: 'aura4', shape: 'ellipsoid', cx: 0.20, cy: -0.15, cz: -0.1, rx: 0.015, ry: 0.015, rz: 0.015, count: 8 },
    { name: 'aura5', shape: 'ellipsoid', cx: 0, cy: 0.62, cz: 0.15, rx: 0.02, ry: 0.02, rz: 0.02, count: 10 },
    { name: 'aura6', shape: 'ellipsoid', cx: -0.15, cy: 0.35, cz: -0.15, rx: 0.018, ry: 0.018, rz: 0.018, count: 8 },
    { name: 'aura7', shape: 'ellipsoid', cx: 0.16, cy: 0.30, cz: 0.15, rx: 0.018, ry: 0.018, rz: 0.018, count: 8 },
    // === Base platform — energy disc ===
    { name: 'base', shape: 'torus', cx: 0, cy: -0.42, cz: 0, rx: 0.22, ry: 0.22, rz: 0.008, count: 40 },
  ],
  movableParts: ['halo', 'brainCore', 'heartCore', 'torsoRing1', 'torsoRing2', 'aura1', 'aura2', 'aura3', 'aura4', 'aura5', 'aura6', 'aura7', 'armL', 'armR'],
  motionPattern: 'pulse',
  colorTheme: 'electric',
};

// ============================================================
// KEYWORD → SPEC MAPPING
//
// Order matters — more specific patterns first so "bird" doesn't
// match before "butterfly" etc. Each entry has a list of keyword
// patterns; first match wins.
// ============================================================

const SILHOUETTE_ENTRIES = [
  // ATLAS herself — placed FIRST so "her own" / "herself" always
  // routes to her avatar before any other shape matches.
  { patterns: [
    /\batlas\s*(?:herself|self|own|avatar|form)/,
    /\bher\s+own\b/,
    /\bherself\b/,
    /\byour\s+own\b/,
    /\byourself\b/,
    /\bher\s+(?:avatar|form|self)\b/,
    /\bof\s+her\s+own\b/,
    /\batlas\s+own\b/,
    /\bmy\s+own\s+(?:form|avatar|self|body)\b/,
    /\brender\s+(?:her|your|atlas|herself|yourself)\b/,
  ], spec: ATLAS_AVATAR },
  { patterns: [/butterfly/, /moth/], spec: BUTTERFLY },
  { patterns: [/bird/, /fly(ing)?/, /sparrow/, /eagle/, /hawk/, /crow/, /pigeon/, /owl/], spec: BIRD },
  { patterns: [/dog/, /puppy/, /wolf/, /fox/], spec: DOG },
  { patterns: [/cat/, /kitten/, /kitty/, /feline/, /lion/, /tiger/, /leopard/, /cheetah/, /panther/], spec: CAT },
  { patterns: [/horse/, /pony/, /stallion/, /mare/, /donkey/, /zebra/], spec: HORSE },
  { patterns: [/fish/, /shark/, /whale/, /dolphin/, /salmon/, /tuna/], spec: FISH },
  { patterns: [/car/, /vehicle/, /automobile/, /sedan/, /truck/, /lorry/], spec: CAR },
  { patterns: [/tree/, /oak/, /pine/, /maple/, /birch/, /palm/], spec: TREE },
  { patterns: [/flower/, /rose/, /tulip/, /daisy/, /sunflower/, /blossom/, /bloom/], spec: FLOWER },
  { patterns: [/person/, /human/, /man\b/, /woman/, /boy/, /girl/, /people/, /walker/, /runner/, /standing/], spec: PERSON },
];

/**
 * Checks if the subject/query matches a known reference silhouette.
 * Returns the matching spec or null if no reference is available.
 *
 * @param {string} subject - The core subject extracted from the query
 * @param {string} fullQuery - The full original query
 * @returns {object|null} - A spec object compatible with buildSwarmFromSpec
 */
export function matchReferenceSilhouette(subject, fullQuery) {
  const q = ((subject || '') + ' ' + (fullQuery || '')).toLowerCase();

  for (const entry of SILHOUETTE_ENTRIES) {
    for (const pattern of entry.patterns) {
      if (pattern.test(q)) {
        return entry.spec;
      }
    }
  }
  return null;
}

/**
 * Returns the list of known subject names — useful for debugging or
 * showing the user what reference shapes are available.
 */
export function getKnownSubjects() {
  return SILHOUETTE_ENTRIES.map(e => e.spec.silhouetteType || e.patterns[0].source).filter(Boolean);
}
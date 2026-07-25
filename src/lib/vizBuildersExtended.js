import * as THREE from 'three';

const CYAN = 0x06b6d4;
const PURPLE = 0x8b5cf6;
const GREEN = 0x10b981;
const ORANGE = 0xf97316;
const GOLD = 0xfbbf24;
const PINK = 0xec4899;
const TEAL = 0x14b8a6;

function glowSphere(radius, color, opacity = 0.9) {
  const r = Math.max(0.001, radius);
  return new THREE.Mesh(
    new THREE.SphereGeometry(r, 12, 12),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending })
  );
}

function glowRing(innerR, outerR, color, opacity = 0.3) {
  const i = Math.max(0.001, innerR);
  const o = Math.max(i + 0.001, outerR);
  return new THREE.Mesh(
    new THREE.RingGeometry(i, o, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide })
  );
}

/* ===== Abstract / Particle Effects ===== */

export function buildNebula() {
  const group = new THREE.Group();
  const colors = [CYAN, PURPLE, PINK, TEAL];
  for (let i = 0; i < 200; i++) {
    const r = 0.2 + Math.random() * 0.8;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const p = glowSphere(0.015 + Math.random() * 0.02, colors[i % colors.length], 0.5 + Math.random() * 0.3);
    p.position.set(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.7, r * Math.sin(phi) * Math.sin(theta));
    p.userData = { type: 'nebula-particle', basePos: p.position.clone(), offset: Math.random() * Math.PI * 2, speed: 0.3 + Math.random() * 0.4 };
    p.scale.setScalar(0.001);
    group.add(p);
  }
  const core = glowSphere(0.08, PURPLE, 0.6);
  core.userData = { type: 'nebula-core', delay: 0 };
  core.scale.setScalar(0.001);
  group.add(core);
  return group;
}

export function buildSpiral() {
  const group = new THREE.Group();
  const arms = 3;
  const pointsPerArm = 50;
  for (let a = 0; a < arms; a++) {
    const armOffset = (a / arms) * Math.PI * 2;
    for (let i = 0; i < pointsPerArm; i++) {
      const t = i / pointsPerArm;
      const angle = t * Math.PI * 3 + armOffset;
      const r = t * 0.8;
      const p = glowSphere(0.02 - t * 0.01, a === 0 ? CYAN : a === 1 ? PURPLE : TEAL, 0.8 - t * 0.3);
      p.position.set(Math.cos(angle) * r, (Math.random() - 0.5) * 0.05, Math.sin(angle) * r);
      p.userData = { type: 'spiral-particle', baseAngle: angle, baseR: r, arm: a, offset: t };
      p.scale.setScalar(0.001);
      group.add(p);
    }
  }
  const core = glowSphere(0.06, GOLD, 0.9);
  core.userData = { type: 'spiral-core', delay: 0 };
  core.scale.setScalar(0.001);
  group.add(core);
  return group;
}

export function buildBloom() {
  const group = new THREE.Group();
  const petalCount = 8;
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    for (let j = 0; j < 5; j++) {
      const dist = 0.15 + j * 0.12;
      const size = 0.06 - j * 0.008;
      const p = glowSphere(size, j < 2 ? PINK : CYAN, 0.7 - j * 0.1);
      p.position.set(Math.cos(angle) * dist, Math.sin(angle) * dist, 0);
      p.userData = { type: 'bloom-petal', baseAngle: angle, dist, petalIdx: j, offset: i * 0.1 + j * 0.05 };
      p.scale.setScalar(0.001);
      group.add(p);
    }
  }
  const core = glowSphere(0.08, GOLD, 0.9);
  core.userData = { type: 'bloom-core', delay: 0 };
  core.scale.setScalar(0.001);
  group.add(core);
  return group;
}

export function buildConstellation() {
  const group = new THREE.Group();
  const starCount = 35;
  const stars = [];
  const colors = [CYAN, PURPLE, GOLD, 0xffffff];
  for (let i = 0; i < starCount; i++) {
    const r = 0.3 + Math.random() * 0.6;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const pos = new THREE.Vector3(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi)
    );
    stars.push(pos);
    const s = glowSphere(0.02 + Math.random() * 0.02, colors[i % colors.length], 0.8);
    s.position.copy(pos);
    s.userData = { type: 'constellation-star', basePos: pos.clone(), offset: Math.random() * Math.PI * 2 };
    s.scale.setScalar(0.001);
    group.add(s);
  }
  // Connect nearby stars
  for (let i = 0; i < stars.length; i++) {
    for (let j = i + 1; j < stars.length; j++) {
      if (stars[i].distanceTo(stars[j]) < 0.35) {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([stars[i], stars[j]]),
          new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0 })
        );
        line.userData = { type: 'connection', delay: 0.3 + Math.random() * 0.5, targetOpacity: 0.15 };
        group.add(line);
      }
    }
  }
  return group;
}

export function buildAurora() {
  const group = new THREE.Group();
  const colors = [GREEN, TEAL, CYAN, PURPLE];
  for (let layer = 0; layer < 4; layer++) {
    const points = [];
    const segs = 30;
    for (let i = 0; i <= segs; i++) {
      const x = (i / segs - 0.5) * 2.2;
      const y = Math.sin(i * 0.4 + layer) * 0.15 + layer * 0.15 - 0.3;
      points.push(new THREE.Vector3(x, y, (layer - 1.5) * 0.15));
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: colors[layer], transparent: true, opacity: 0.6 })
    );
    line.userData = { type: 'aurora-layer', layerIdx: layer, offset: layer * 0.5 };
    group.add(line);
    // Add particles along the line
    points.forEach((p, i) => {
      if (i % 3 !== 0) return;
      const dot = glowSphere(0.02, colors[layer], 0.7);
      dot.position.copy(p);
      dot.userData = { type: 'aurora-particle', basePos: p.clone(), layerIdx: layer, offset: i * 0.2 + layer * 0.5 };
      dot.scale.setScalar(0.001);
      group.add(dot);
    });
  }
  return group;
}

export function buildPulseGrid() {
  const group = new THREE.Group();
  const size = 7;
  const spacing = 0.22;
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      const x = (i - (size - 1) / 2) * spacing;
      const z = (j - (size - 1) / 2) * spacing;
      const dot = glowSphere(0.018, CYAN, 0.6);
      dot.position.set(x, 0, z);
      dot.userData = { type: 'pulse-grid-dot', gridX: x, gridZ: z, offset: Math.sqrt(x * x + z * z) };
      dot.scale.setScalar(0.001);
      group.add(dot);
    }
  }
  return group;
}

export function buildTunnel() {
  const group = new THREE.Group();
  const ringCount = 12;
  for (let i = 0; i < ringCount; i++) {
    const z = -(i / ringCount) * 1.5;
    const r = 0.15 + i * 0.06;
    const ring = glowRing(r - 0.01, r + 0.01, i % 3 === 0 ? PURPLE : CYAN, 0.5);
    ring.position.z = z;
    ring.userData = { type: 'tunnel-ring', ringIdx: i, baseZ: z, offset: i * 0.2 };
    ring.scale.setScalar(0.001);
    group.add(ring);
  }
  return group;
}

/* ===== Geometric ===== */

export function buildFractal() {
  const group = new THREE.Group();
  function branch(start, dir, len, depth) {
    if (depth <= 0 || len < 0.03) return;
    const end = start.clone().add(dir.clone().multiplyScalar(len));
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([start, end]),
      new THREE.LineBasicMaterial({ color: depth > 1 ? CYAN : PURPLE, transparent: true, opacity: 0.5 + depth * 0.1 })
    );
    line.userData = { type: 'fractal-line', depth, offset: (3 - depth) * 0.3 };
    group.add(line);
    const dot = glowSphere(0.02 * depth, depth > 1 ? CYAN : PURPLE, 0.8);
    dot.position.copy(end);
    dot.userData = { type: 'fractal-node', delay: (3 - depth) * 0.2, basePos: end.clone() };
    dot.scale.setScalar(0.001);
    group.add(dot);
    const angle1 = 0.4 + Math.random() * 0.2;
    const angle2 = -(0.4 + Math.random() * 0.2);
    const rotAxis = new THREE.Vector3(0, 0, 1);
    const d1 = dir.clone().applyAxisAngle(rotAxis, angle1).multiplyScalar(0.7);
    const d2 = dir.clone().applyAxisAngle(rotAxis, angle2).multiplyScalar(0.7);
    branch(end, d1, len * 0.7, depth - 1);
    branch(end, d2, len * 0.7, depth - 1);
  }
  branch(new THREE.Vector3(0, -0.6, 0), new THREE.Vector3(0, 1, 0), 0.5, 4);
  return group;
}

export function buildMandala() {
  const group = new THREE.Group();
  const rings = 4;
  const colors = [CYAN, PURPLE, TEAL, GOLD];
  for (let r = 0; r < rings; r++) {
    const radius = 0.2 + r * 0.2;
    const nodeCount = 6 + r * 2;
    for (let i = 0; i < nodeCount; i++) {
      const angle = (i / nodeCount) * Math.PI * 2;
      const node = glowSphere(0.035 - r * 0.005, colors[r], 0.7);
      node.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      node.userData = { type: 'mandala-node', baseAngle: angle, radius, ringIdx: r, offset: r * 0.3 + i * 0.1 };
      node.scale.setScalar(0.001);
      group.add(node);
    }
    const ring = glowRing(radius - 0.005, radius + 0.005, colors[r], 0.15);
    group.add(ring);
  }
  const center = glowSphere(0.06, GOLD, 0.9);
  center.userData = { type: 'mandala-center', delay: 0 };
  center.scale.setScalar(0.001);
  group.add(center);
  return group;
}

export function buildLissajous() {
  const group = new THREE.Group();
  const points = 200;
  const a = 3, b = 2, delta = Math.PI / 2;
  const pts = [];
  for (let i = 0; i <= points; i++) {
    const t = (i / points) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.sin(a * t + delta) * 0.6, Math.sin(b * t) * 0.6, 0));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.7 })
  );
  line.userData = { type: 'lissajous-line' };
  group.add(line);
  // Moving dot along the curve
  const dot = glowSphere(0.04, PURPLE, 0.9);
  dot.userData = { type: 'lissajous-dot', delay: 0.3 };
  dot.scale.setScalar(0.001);
  group.add(dot);
  return group;
}

export function buildFibonacci() {
  const group = new THREE.Group();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const count = 80;
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(i / count) * 0.7;
    const theta = i * goldenAngle;
    const dot = glowSphere(0.025 - (i / count) * 0.01, i % 3 === 0 ? PURPLE : CYAN, 0.8);
    dot.position.set(Math.cos(theta) * r, Math.sin(theta) * r, 0);
    dot.userData = { type: 'fibonacci-dot', baseR: r, baseTheta: theta, idx: i, offset: i * 0.05 };
    dot.scale.setScalar(0.001);
    group.add(dot);
  }
  return group;
}

export function buildPerlin() {
  const group = new THREE.Group();
  const size = 8;
  const spacing = 0.2;
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      const x = (i - (size - 1) / 2) * spacing;
      const z = (j - (size - 1) / 2) * spacing;
      const dot = glowSphere(0.018, CYAN, 0.6);
      dot.position.set(x, 0, z);
      dot.userData = { type: 'perlin-dot', gridX: x, gridZ: z, offset: (i + j) * 0.3 };
      dot.scale.setScalar(0.001);
      group.add(dot);
    }
  }
  return group;
}

/* ===== Data Visuals ===== */

export function buildScatter() {
  const group = new THREE.Group();
  const pointCount = 30;
  for (let i = 0; i < pointCount; i++) {
    const x = (Math.random() - 0.5) * 1.4;
    const y = (Math.random() - 0.5) * 1.0;
    const z = (Math.random() - 0.5) * 0.5;
    const size = 0.02 + Math.random() * 0.03;
    const color = y > 0 ? CYAN : PURPLE;
    const dot = glowSphere(size, color, 0.8);
    dot.position.set(x, y, z);
    dot.userData = { type: 'scatter-dot', basePos: dot.position.clone(), offset: Math.random() * Math.PI * 2 };
    dot.scale.setScalar(0.001);
    group.add(dot);
  }
  // Axis lines
  group.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.8, -0.5, 0), new THREE.Vector3(0.8, -0.5, 0)]),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.2 })
  ));
  group.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.8, -0.5, 0), new THREE.Vector3(-0.8, 0.5, 0)]),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.2 })
  ));
  return group;
}

export function buildDonut() {
  const group = new THREE.Group();
  const segments = [
    { value: 0.35, color: CYAN }, { value: 0.25, color: PURPLE },
    { value: 0.20, color: TEAL }, { value: 0.20, color: GOLD },
  ];
  const innerR = 0.35;
  const outerR = 0.65;
  let angle = 0;
  segments.forEach((seg, i) => {
    const segAngle = seg.value * Math.PI * 2;
    const ringGeo = new THREE.RingGeometry(innerR, outerR, 32, 1, angle, Math.max(0.01, segAngle - 0.03));
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: seg.color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    }));
    ring.userData = { type: 'donut-seg', delay: i * 0.12 };
    ring.scale.setScalar(0.001);
    group.add(ring);
    angle += segAngle;
  });
  const center = glowSphere(0.08, CYAN, 0.5);
  center.userData = { type: 'dot', delay: 0.5 };
  center.scale.setScalar(0.001);
  group.add(center);
  return group;
}

/* ===== Contextual ===== */

export function buildCompass() {
  const group = new THREE.Group();
  // Outer ring
  group.add(new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.6, 64),
    new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  ));
  // Cardinal points
  const cardinals = [
    { angle: 0, label: 'E', color: CYAN },
    { angle: Math.PI / 2, label: 'N', color: PURPLE },
    { angle: Math.PI, label: 'W', color: CYAN },
    { angle: -Math.PI / 2, label: 'S', color: CYAN },
  ];
  cardinals.forEach((c, i) => {
    const dot = glowSphere(0.05, c.color, 0.9);
    dot.position.set(Math.cos(c.angle) * 0.58, Math.sin(c.angle) * 0.58, 0);
    dot.userData = { type: 'compass-cardinal', delay: i * 0.1, baseAngle: c.angle };
    dot.scale.setScalar(0.001);
    group.add(dot);
  });
  // Needle
  const needle = new THREE.Mesh(
    new THREE.ConeGeometry(0.03, 0.4, 4),
    new THREE.MeshBasicMaterial({ color: PURPLE, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending })
  );
  needle.geometry.translate(0, 0.2, 0);
  needle.userData = { type: 'compass-needle', delay: 0.4 };
  needle.scale.setScalar(0.001);
  group.add(needle);
  const hub = glowSphere(0.04, CYAN, 0.9);
  hub.userData = { type: 'dot', delay: 0.1 };
  hub.scale.setScalar(0.001);
  group.add(hub);
  // Tick marks
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const isMain = i % 3 === 0;
    const tick = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(Math.cos(angle) * 0.5, Math.sin(angle) * 0.5, 0),
        new THREE.Vector3(Math.cos(angle) * 0.55, Math.sin(angle) * 0.55, 0),
      ]),
      new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: isMain ? 0.5 : 0.2 })
    );
    group.add(tick);
  }
  return group;
}

/* ===== Exports for registration ===== */

export const EXTENDED_BUILDERS = {
  nebula: buildNebula,
  spiral: buildSpiral,
  bloom: buildBloom,
  constellation: buildConstellation,
  aurora: buildAurora,
  'pulse-grid': buildPulseGrid,
  tunnel: buildTunnel,
  fractal: buildFractal,
  mandala: buildMandala,
  lissajous: buildLissajous,
  fibonacci: buildFibonacci,
  perlin: buildPerlin,
  scatter: buildScatter,
  donut: buildDonut,
  compass: buildCompass,
};

export const EXTENDED_COLORS = {
  nebula: PURPLE,
  spiral: GOLD,
  bloom: PINK,
  constellation: 0xffffff,
  aurora: GREEN,
  'pulse-grid': CYAN,
  tunnel: PURPLE,
  fractal: GREEN,
  mandala: GOLD,
  lissajous: CYAN,
  fibonacci: PURPLE,
  perlin: TEAL,
  scatter: CYAN,
  donut: GOLD,
  compass: CYAN,
};

export const EXTENDED_TYPES = new Set([
  'nebula-particle', 'nebula-core', 'spiral-particle', 'spiral-core',
  'bloom-petal', 'bloom-core', 'constellation-star', 'aurora-layer', 'aurora-particle',
  'pulse-grid-dot', 'tunnel-ring', 'fractal-line', 'fractal-node',
  'mandala-node', 'mandala-center', 'lissajous-line', 'lissajous-dot',
  'fibonacci-dot', 'perlin-dot', 'scatter-dot', 'donut-seg', 'compass-cardinal', 'compass-needle',
]);
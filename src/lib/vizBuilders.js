import * as THREE from 'three';
import { EXTENDED_BUILDERS, EXTENDED_COLORS, EXTENDED_TYPES } from './vizBuildersExtended';

const CYAN = 0x06b6d4;
const PURPLE = 0x8b5cf6;
const GREEN = 0x10b981;
const ORANGE = 0xf97316;
const RED = 0xef4444;
const GOLD = 0xfbbf24;
const GREY = 0xe2e8f0;
const DARK_GREY = 0x475569;
const YELLOW = 0xfde047;

/* ===== Helpers ===== */

function glowSphere(radius, color, opacity = 0.9) {
  const r = Math.max(0.001, radius);
  return new THREE.Mesh(
    new THREE.SphereGeometry(r, 24, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending })
  );
}

function glowRing(innerR, outerR, color, opacity = 0.3) {
  const i = Math.max(0.001, innerR);
  const o = Math.max(i + 0.001, outerR);
  return new THREE.Mesh(
    new THREE.RingGeometry(i, o, 64),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide })
  );
}

function entryScale(ud, t, duration = 0.4) {
  const localT = Math.max(0, t - (ud.delay || 0));
  const progress = Math.min(1, localT / duration);
  return 1 - Math.pow(1 - progress, 3);
}

function makeTextSprite(text, color = '#06b6d4') {
  const fontSize = 30;
  const padding = 30;
  const lineHeight = fontSize * 1.4;
  const maxWidth = 450;

  // Word-wrap text to fit maxWidth
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = `bold ${fontSize}px monospace`;
  const words = text.split(' ');
  const lines = [];
  let currentLine = '';
  for (const word of words) {
    const testLine = currentLine ? currentLine + ' ' + word : word;
    if (mctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  const displayLines = lines.slice(0, 4);

  const canvasWidth = maxWidth + padding * 2;
  const canvasHeight = displayLines.length * lineHeight + padding * 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  ctx.font = `bold ${fontSize}px monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;

  const startY = canvasHeight / 2 - ((displayLines.length - 1) * lineHeight) / 2;
  displayLines.forEach((line, i) => {
    ctx.fillText(line, canvasWidth / 2, startY + i * lineHeight);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  // Scale proportional to canvas — readable but not oversized
  const scaleUnit = 0.0028;
  sprite.scale.set(canvasWidth * scaleUnit, canvasHeight * scaleUnit, 1);
  return sprite;
}

/* ===== Existing Builders (kept & enhanced) ===== */

function buildBarChart() {
  const group = new THREE.Group();
  const values = [0.35, 0.6, 0.45, 0.85, 0.55, 0.7, 0.9];
  const colors = [CYAN, CYAN, PURPLE, CYAN, CYAN, PURPLE, CYAN];
  values.forEach((v, i) => {
    const h = Math.max(0.05, v * 1.4);
    const geo = new THREE.BoxGeometry(0.16, h, 0.16);
    const mat = new THREE.MeshBasicMaterial({ color: colors[i], transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending });
    const bar = new THREE.Mesh(geo, mat);
    bar.position.x = (i - (values.length - 1) / 2) * 0.28;
    bar.position.y = h / 2 - 0.4;
    bar.userData = { type: 'bar', delay: i * 0.08 };
    bar.scale.y = 0.001;
    group.add(bar);
    const wireMat = new THREE.MeshBasicMaterial({ color: colors[i], wireframe: true, transparent: true, opacity: 0.3 });
    const wire = new THREE.Mesh(geo.clone(), wireMat);
    wire.position.copy(bar.position);
    wire.userData = { type: 'bar-wire', delay: i * 0.08 };
    wire.scale.y = 0.001;
    group.add(wire);
  });
  return group;
}

function buildLineGraph() {
  const group = new THREE.Group();
  const pointCount = 14;
  const points = [];
  for (let i = 0; i < pointCount; i++) {
    const x = (i / (pointCount - 1) - 0.5) * 2.2;
    const y = Math.sin(i * 0.6) * 0.25 + (i / pointCount) * 0.6 - 0.2;
    points.push(new THREE.Vector3(x, y, 0));
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.8 }));
  line.userData = { type: 'line' };
  group.add(line);
  points.forEach((p, i) => {
    const dot = glowSphere(0.04, i === points.length - 1 ? PURPLE : CYAN, 0.9);
    dot.position.copy(p);
    dot.userData = { type: 'dot', delay: 0.3 + i * 0.06 };
    dot.scale.setScalar(0.001);
    group.add(dot);
  });
  return group;
}

function buildTimeline() {
  const group = new THREE.Group();
  const beamGeo = new THREE.BoxGeometry(2.6, 0.015, 0.015);
  group.add(new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.4 })));
  const nodeCount = 5;
  for (let i = 0; i < nodeCount; i++) {
    const x = (i / (nodeCount - 1) - 0.5) * 2.4;
    const node = glowSphere(0.07, i === nodeCount - 1 ? PURPLE : CYAN, 0.9);
    node.position.set(x, 0, 0);
    node.userData = { type: 'node', delay: i * 0.12, basePos: new THREE.Vector3(x, 0, 0) };
    node.scale.setScalar(0.001);
    group.add(node);
    const ring = glowRing(0.1, 0.13, CYAN, 0.3);
    ring.position.set(x, 0, 0);
    ring.userData = { type: 'ring', delay: i * 0.12 + 0.05, pulse: true };
    ring.scale.setScalar(0.001);
    group.add(ring);
  }
  return group;
}

function buildPieChart() {
  const group = new THREE.Group();
  const segments = [
    { value: 0.32, color: CYAN }, { value: 0.24, color: PURPLE },
    { value: 0.18, color: GREEN }, { value: 0.16, color: ORANGE }, { value: 0.10, color: RED },
  ];
  const radius = 0.65;
  let angle = 0;
  segments.forEach((seg, i) => {
    const segAngle = seg.value * Math.PI * 2;
    const ringGeo = new THREE.RingGeometry(Math.max(0.01, radius - 0.14), radius, 32, 1, angle, Math.max(0.01, segAngle - 0.03));
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: seg.color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    ring.userData = { type: 'pie-seg', delay: i * 0.12 };
    ring.scale.setScalar(0.001);
    group.add(ring);
    angle += segAngle;
  });
  const center = glowSphere(0.06, CYAN, 0.8);
  center.userData = { type: 'dot', delay: 0.5 };
  center.scale.setScalar(0.001);
  group.add(center);
  return group;
}

function buildNetwork() {
  // Note: Visualization relies on THREE.js builders. External diagram tools are not supported.
  const group = new THREE.Group();
  const group = new THREE.Group();
  const nodeCount = 9;
  const nodes = [];
  const radius = 0.75;
  for (let i = 0; i < nodeCount; i++) {
    const theta = (i / nodeCount) * Math.PI * 2;
    const phi = Math.PI / 2 + (Math.random() - 0.5) * 1.5;
    const pos = new THREE.Vector3(radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi) * 0.8, radius * Math.sin(phi) * Math.sin(theta));
    nodes.push(pos);
    const node = glowSphere(0.05, i === 0 ? PURPLE : CYAN, 0.9);
    node.position.copy(pos);
    node.userData = { type: 'node', delay: i * 0.08, basePos: pos.clone() };
    node.scale.setScalar(0.001);
    group.add(node);
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (Math.random() > 0.55) {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([nodes[i], nodes[j]]),
          new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0 })
        );
        line.userData = { type: 'connection', delay: 0.5 + Math.random() * 0.5, targetOpacity: 0.18 };
        group.add(line);
      }
    }
  }
  return group;
}

function buildRadar() {
  const group = new THREE.Group();
  const axes = 6;
  const radius = 0.7;
  for (let i = 0; i < axes; i++) {
    const angle = (i / axes) * Math.PI * 2;
    group.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)]),
      new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.2 })
    ));
  }
  for (let i = 1; i <= 3; i++) {
    group.add(new THREE.Mesh(
      new THREE.RingGeometry((radius * i) / 3 - 0.005, (radius * i) / 3 + 0.005, 64),
      new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.1, side: THREE.DoubleSide })
    ));
  }
  const values = [0.7, 0.5, 0.85, 0.6, 0.4, 0.75];
  const dataPts = values.map((v, i) => {
    const angle = (i / axes) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * radius * v, Math.sin(angle) * radius * v, 0);
  });
  const dataLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([...dataPts, dataPts[0]]),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.7 })
  );
  dataLine.userData = { type: 'radar-shape' };
  group.add(dataLine);
  dataPts.forEach((p, i) => {
    const dot = glowSphere(0.035, PURPLE, 0.9);
    dot.position.copy(p);
    dot.userData = { type: 'dot', delay: 0.5 + i * 0.08 };
    dot.scale.setScalar(0.001);
    group.add(dot);
  });
  return group;
}

function buildGauge() {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.65, 64, 1, Math.PI * 0.75, Math.PI * 1.5),
    new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  ));
  const fillPct = 0.68;
  const fill = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.65, 64, 1, Math.PI * 0.75, Math.PI * 1.5 * fillPct),
    new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
  );
  fill.userData = { type: 'gauge-fill', delay: 0.2 };
  fill.scale.setScalar(0.001);
  group.add(fill);
  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.5, 0.01),
    new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
  );
  needle.geometry.translate(0, 0.25, 0);
  needle.rotation.z = Math.PI * 0.75;
  needle.userData = { type: 'needle', delay: 0.5, targetRotation: Math.PI * 0.75 + Math.PI * 1.5 * fillPct, startRotation: Math.PI * 0.75 };
  group.add(needle);
  const hub = glowSphere(0.05, CYAN, 0.9);
  hub.userData = { type: 'dot', delay: 0.1 };
  hub.scale.setScalar(0.001);
  group.add(hub);
  return group;
}

/* ===== New Creative Builders ===== */

function buildShield() {
  const group = new THREE.Group();
  const shieldGeo = new THREE.CylinderGeometry(0.5, 0.6, 0.08, 6);
  const shield = new THREE.Mesh(shieldGeo, new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.15, side: THREE.DoubleSide }));
  shield.rotation.x = Math.PI / 2;
  group.add(shield);
  const wireShield = new THREE.Mesh(shieldGeo.clone(), new THREE.MeshBasicMaterial({ color: RED, wireframe: true, transparent: true, opacity: 0.6 }));
  wireShield.rotation.x = Math.PI / 2;
  wireShield.scale.setScalar(1.05);
  group.add(wireShield);
  for (let i = 0; i < 4; i++) {
    const ring = glowRing(0.6 + i * 0.15, 0.62 + i * 0.15, RED, 0.3 - i * 0.05);
    ring.userData = { type: 'pulse-ring', pulseOffset: i * 0.5 };
    group.add(ring);
  }
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const tri = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.12, 3),
      new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending })
    );
    tri.position.set(Math.cos(angle) * 0.75, Math.sin(angle) * 0.75, 0);
    tri.userData = { type: 'warning-indicator', delay: i * 0.2 };
    tri.scale.setScalar(0.001);
    group.add(tri);
  }
  return group;
}

function buildBranch() {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.03, 0.4, 8),
    new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.6 })
  );
  trunk.position.y = 0.2;
  group.add(trunk);
  const branches = [
    { angle: -0.6, color: CYAN }, { angle: 0, color: PURPLE }, { angle: 0.6, color: GREEN },
  ];
  branches.forEach((b, i) => {
    const endX = Math.sin(b.angle) * 0.6;
    const endY = 0.4 + Math.cos(b.angle) * 0.5;
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(endX, endY, 0)]),
      new THREE.LineBasicMaterial({ color: b.color, transparent: true, opacity: 0 })
    );
    line.userData = { type: 'connection', delay: 0.2 + i * 0.15, targetOpacity: 0.5 };
    group.add(line);
    const node = glowSphere(0.06, b.color, 0.9);
    node.position.set(endX, endY, 0);
    node.userData = { type: 'node', delay: 0.5 + i * 0.15, basePos: new THREE.Vector3(endX, endY, 0) };
    node.scale.setScalar(0.001);
    group.add(node);
    const ring = glowRing(0.08, 0.1, b.color, 0.3);
    ring.position.set(endX, endY, 0);
    ring.userData = { type: 'ring', delay: 0.7 + i * 0.15, pulse: true };
    ring.scale.setScalar(0.001);
    group.add(ring);
  });
  return group;
}

function buildFlow() {
  const group = new THREE.Group();
  const stageCount = 5;
  for (let i = 0; i < stageCount; i++) {
    const x = (i / (stageCount - 1) - 0.5) * 2.0;
    const color = i === stageCount - 1 ? PURPLE : CYAN;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending })
    );
    box.position.set(x, 0, 0);
    box.userData = { type: 'flow-stage', delay: i * 0.2 };
    box.scale.setScalar(0.001);
    group.add(box);
    const wire = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.4 })
    );
    wire.position.set(x, 0, 0);
    wire.userData = { type: 'flow-stage-wire', delay: i * 0.2 };
    wire.scale.setScalar(0.001);
    group.add(wire);
    if (i < stageCount - 1) {
      const nextX = ((i + 1) / (stageCount - 1) - 0.5) * 2.0;
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, 0), new THREE.Vector3(nextX, 0, 0)]),
        new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0 })
      );
      line.userData = { type: 'connection', delay: i * 0.2 + 0.1, targetOpacity: 0.3 };
      group.add(line);
    }
  }
  for (let i = 0; i < 20; i++) {
    const p = glowSphere(0.02, CYAN, 0.8);
    p.userData = { type: 'flow-particle', delay: 0, speed: 0.3 + Math.random() * 0.2, offset: Math.random() };
    group.add(p);
  }
  return group;
}

function buildWireframe() {
  const group = new THREE.Group();
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const size = 0.5 - i * 0.08;
    const y = (i - (layers - 1) / 2) * 0.35;
    const geo = new THREE.BoxGeometry(size, 0.3, size);
    const box = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: CYAN, wireframe: true, transparent: true, opacity: 0.5 }));
    box.position.y = y;
    box.userData = { type: 'wire-segment', wireOffset: i * 0.3, delay: i * 0.15 };
    box.scale.setScalar(0.001);
    group.add(box);
    const fill = new THREE.Mesh(geo.clone(), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.05 }));
    fill.position.y = y;
    fill.userData = { type: 'wire-segment', wireOffset: i * 0.3, delay: i * 0.15 };
    fill.scale.setScalar(0.001);
    group.add(fill);
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(angle) * 0.25;
    const z = Math.sin(angle) * 0.25;
    group.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, -0.7, z), new THREE.Vector3(x, 0.7, z)]),
      new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.4 })
    ));
  }
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.3, 4),
    new THREE.MeshBasicMaterial({ color: PURPLE, wireframe: true, transparent: true, opacity: 0.6 })
  );
  spire.position.y = 0.85;
  spire.userData = { type: 'wire-segment', wireOffset: 1.5, delay: 0.8 };
  spire.scale.setScalar(0.001);
  group.add(spire);
  return group;
}

function buildMindmap() {
  const group = new THREE.Group();
  const center = glowSphere(0.1, PURPLE, 0.9);
  center.userData = { type: 'mindmap-center', delay: 0 };
  center.scale.setScalar(0.001);
  group.add(center);
  const centerRing = glowRing(0.13, 0.16, PURPLE, 0.3);
  centerRing.userData = { type: 'pulse-ring', pulseOffset: 0 };
  group.add(centerRing);
  const branchCount = 6;
  const colors = [CYAN, CYAN, GREEN, CYAN, PURPLE, CYAN];
  for (let i = 0; i < branchCount; i++) {
    const angle = (i / branchCount) * Math.PI * 2;
    const dist = 0.6;
    const endPos = new THREE.Vector3(Math.cos(angle) * dist, Math.sin(angle) * dist, 0);
    const midPos = new THREE.Vector3(Math.cos(angle) * dist * 0.5, Math.sin(angle) * dist * 0.5, 0);
    group.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), midPos, endPos]),
      new THREE.LineBasicMaterial({ color: colors[i], transparent: true, opacity: 0.3 })
    ));
    const node = glowSphere(0.05, colors[i], 0.9);
    node.position.copy(endPos);
    node.userData = { type: 'node', delay: 0.3 + i * 0.1, basePos: endPos.clone() };
    node.scale.setScalar(0.001);
    group.add(node);
    const ring = glowRing(0.07, 0.09, colors[i], 0.25);
    ring.position.copy(endPos);
    ring.userData = { type: 'ring', delay: 0.5 + i * 0.1, pulse: true };
    ring.scale.setScalar(0.001);
    group.add(ring);
    for (let j = 0; j < 2; j++) {
      const subAngle = angle + (j - 0.5) * 0.5;
      const subDist = 0.22;
      const subPos = new THREE.Vector3(endPos.x + Math.cos(subAngle) * subDist, endPos.y + Math.sin(subAngle) * subDist, 0);
      group.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([endPos, subPos]),
        new THREE.LineBasicMaterial({ color: colors[i], transparent: true, opacity: 0.15 })
      ));
      const sub = glowSphere(0.025, colors[i], 0.7);
      sub.position.copy(subPos);
      sub.userData = { type: 'node', delay: 0.7 + i * 0.1 + j * 0.05, basePos: subPos.clone() };
      sub.scale.setScalar(0.001);
      group.add(sub);
    }
  }
  return group;
}

function buildOrbital() {
  const group = new THREE.Group();
  const sun = glowSphere(0.15, PURPLE, 0.9);
  sun.userData = { type: 'orbital-center', delay: 0 };
  sun.scale.setScalar(0.001);
  group.add(sun);
  const sunRing = glowRing(0.18, 0.22, PURPLE, 0.3);
  sunRing.userData = { type: 'pulse-ring', pulseOffset: 0 };
  group.add(sunRing);
  const planets = [
    { radius: 0.35, size: 0.04, color: CYAN, speed: 0.8, tilt: 0, offset: 0 },
    { radius: 0.5, size: 0.06, color: CYAN, speed: 0.5, tilt: 0.15, offset: 1.5 },
    { radius: 0.65, size: 0.05, color: GREEN, speed: 0.35, tilt: -0.1, offset: 3 },
    { radius: 0.8, size: 0.07, color: CYAN, speed: 0.25, tilt: 0.2, offset: 4.5 },
  ];
  planets.forEach((p, i) => {
    const orbit = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.001, p.radius - 0.003), p.radius + 0.003, 64),
      new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.1, side: THREE.DoubleSide })
    );
    orbit.rotation.x = Math.PI / 2 + p.tilt;
    group.add(orbit);
    const planet = glowSphere(p.size, p.color, 0.9);
    planet.userData = { type: 'orbital-planet', delay: 0.3 + i * 0.2, orbitRadius: p.radius, orbitSpeed: p.speed, orbitOffset: p.offset, orbitTilt: p.tilt };
    planet.scale.setScalar(0.001);
    group.add(planet);
  });
  return group;
}

function buildHelix() {
  const group = new THREE.Group();
  const turns = 3;
  const points = 40;
  const radius = 0.4;
  const height = 1.4;
  const aPts = [];
  const bPts = [];
  for (let i = 0; i <= points; i++) {
    const tt = (i / points) * turns * Math.PI * 2;
    const y = (i / points - 0.5) * height;
    const ax = Math.cos(tt) * radius, az = Math.sin(tt) * radius;
    const bx = Math.cos(tt + Math.PI) * radius, bz = Math.sin(tt + Math.PI) * radius;
    aPts.push(new THREE.Vector3(ax, y, az));
    bPts.push(new THREE.Vector3(bx, y, bz));
    if (i % 4 === 0) {
      const rung = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ax, y, az), new THREE.Vector3(bx, y, bz)]),
        new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.3 })
      );
      rung.userData = { type: 'helix-rung', helixOffset: i * 0.1 };
      group.add(rung);
    }
  }
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(aPts), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.7 })));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(bPts), new THREE.LineBasicMaterial({ color: PURPLE, transparent: true, opacity: 0.7 })));
  aPts.forEach((p, i) => {
    if (i % 3 !== 0) return;
    const dot = glowSphere(0.03, CYAN, 0.9);
    dot.position.copy(p);
    dot.userData = { type: 'helix-point', delay: i * 0.03, helixOffset: i * 0.15 };
    dot.scale.setScalar(0.001);
    group.add(dot);
  });
  bPts.forEach((p, i) => {
    if (i % 3 !== 0) return;
    const dot = glowSphere(0.03, PURPLE, 0.9);
    dot.position.copy(p);
    dot.userData = { type: 'helix-point', delay: i * 0.03, helixOffset: i * 0.15 + 0.5 };
    dot.scale.setScalar(0.001);
    group.add(dot);
  });
  return group;
}

function buildVortex() {
  const group = new THREE.Group();
  for (let i = 0; i < 150; i++) {
    const p = glowSphere(0.02, i % 3 === 0 ? PURPLE : CYAN, 0.7);
    p.userData = {
      type: 'vortex-particle',
      angleOffset: Math.random() * Math.PI * 2,
      heightOffset: Math.random() * 2,
      spinSpeed: 1.5 + Math.random() * 1,
      riseSpeed: 0.2 + Math.random() * 0.15,
    };
    group.add(p);
  }
  group.add(new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 1.6, 8),
    new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.1 })
  ));
  return group;
}

function buildNeural() {
  const group = new THREE.Group();
  const layers = [3, 5, 5, 3];
  const layerSpacing = 0.5;
  const nodeSpacing = 0.25;
  const allNodes = [];
  layers.forEach((count, layerIdx) => {
    const x = (layerIdx - (layers.length - 1) / 2) * layerSpacing;
    for (let i = 0; i < count; i++) {
      const y = (i - (count - 1) / 2) * nodeSpacing;
      const color = layerIdx === 0 || layerIdx === layers.length - 1 ? PURPLE : CYAN;
      const node = glowSphere(0.04, color, 0.8);
      node.position.set(x, y, 0);
      node.userData = { type: 'neural-node', delay: layerIdx * 0.2 + i * 0.05, fireOffset: layerIdx * 0.5 + i * 0.3 };
      node.scale.setScalar(0.001);
      group.add(node);
      allNodes.push({ pos: node.position.clone(), layer: layerIdx });
    }
  });
  for (let l = 0; l < layers.length - 1; l++) {
    const from = allNodes.filter(n => n.layer === l);
    const to = allNodes.filter(n => n.layer === l + 1);
    from.forEach((f) => {
      to.forEach((t) => {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([f.pos, t.pos]),
          new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0 })
        );
        line.userData = { type: 'neural-connection', delay: (l + 1) * 0.2, targetOpacity: 0.15 };
        group.add(line);
      });
    });
  }
  return group;
}

function buildWave() {
  const group = new THREE.Group();
  const gridSize = 10;
  const spacing = 0.2;
  for (let i = 0; i < gridSize; i++) {
    for (let j = 0; j < gridSize; j++) {
      const x = (i - (gridSize - 1) / 2) * spacing;
      const z = (j - (gridSize - 1) / 2) * spacing;
      const node = glowSphere(0.015, CYAN, 0.7);
      node.position.set(x, 0, z);
      node.userData = { type: 'wave-point', gridX: x, gridZ: z, delay: Math.sqrt(x * x + z * z) * 0.5 };
      node.scale.setScalar(0.001);
      group.add(node);
    }
  }
  return group;
}

function buildCrystal() {
  const group = new THREE.Group();
  const size = 2;
  const spacing = 0.35;
  const nodes = [];
  for (let x = -size / 2; x <= size / 2; x++) {
    for (let y = -size / 2; y <= size / 2; y++) {
      for (let z = -size / 2; z <= size / 2; z++) {
        const pos = new THREE.Vector3(x * spacing, y * spacing, z * spacing);
        nodes.push(pos);
        const node = glowSphere(0.03, CYAN, 0.8);
        node.position.copy(pos);
        node.userData = { type: 'crystal-node', delay: (Math.abs(x) + Math.abs(y) + Math.abs(z)) * 0.1, crystalOffset: pos.length() };
        node.scale.setScalar(0.001);
        group.add(node);
      }
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (nodes[i].distanceTo(nodes[j]) < spacing * 1.1) {
        group.add(new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([nodes[i], nodes[j]]),
          new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.2 })
        ));
      }
    }
  }
  return group;
}

/* ===== Expressive / Conversational Builder ===== */

function buildExpressive() {
  const group = new THREE.Group();

  // Central glowing core — the "heart" of the expression
  const core = glowSphere(0.12, CYAN, 0.9);
  core.userData = { type: 'expressive-core', delay: 0 };
  core.scale.setScalar(0.001);
  group.add(core);

  // Inner pulse ring
  const innerRing = glowRing(0.14, 0.17, CYAN, 0.4);
  innerRing.userData = { type: 'pulse-ring', pulseOffset: 0 };
  group.add(innerRing);

  // Expanding pulse rings — 3 staggered waves radiating outward
  for (let i = 0; i < 3; i++) {
    const ring = glowRing(0.15, 0.18, i === 1 ? PURPLE : CYAN, 0.35);
    ring.userData = { type: 'pulse-ring', pulseOffset: i * 0.67 };
    group.add(ring);
  }

  // Particle burst — 60 particles radiating outward in all directions
  const burstCount = 60;
  for (let i = 0; i < burstCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const p = glowSphere(0.022, i % 4 === 0 ? PURPLE : CYAN, 0.8);
    p.userData = {
      type: 'burst-particle',
      theta,
      phi,
      burstSpeed: 0.4 + Math.random() * 0.3,
      maxDist: 0.4 + Math.random() * 0.4,
      delay: 0.2 + Math.random() * 0.4,
    };
    p.scale.setScalar(0.001);
    group.add(p);
  }

  // Energy wave — ring of nodes pulsing around the core
  const waveCount = 24;
  for (let i = 0; i < waveCount; i++) {
    const angle = (i / waveCount) * Math.PI * 2;
    const node = glowSphere(0.018, CYAN, 0.6);
    node.userData = { type: 'energy-wave', waveAngle: angle, waveOffset: (i / waveCount) * Math.PI * 2 };
    node.scale.setScalar(0.001);
    group.add(node);
  }

  // Secondary energy wave — offset phase, purple
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const node = glowSphere(0.014, PURPLE, 0.5);
    node.userData = { type: 'energy-wave', waveAngle: angle, waveOffset: (i / 16) * Math.PI * 2 + 1.0, waveRadius: 0.55 };
    node.scale.setScalar(0.001);
    group.add(node);
  }

  return group;
}

/* ===== Floating Text Builder ===== */

function buildFloatingText(responseText) {
  const group = new THREE.Group();

  // Clean markdown and truncate to a reasonable length for display
  let text = (responseText || '').replace(/[*_#`]/g, '').trim();
  if (text.length > 80) text = text.substring(0, 77) + '...';
  const displayText = text || 'ATLAS';

  const sprite = makeTextSprite(displayText, '#06b6d4');
  sprite.position.set(0, 0, 0);
  sprite.userData = {
    type: 'float-text',
    delay: 0,
    baseY: 0,
    floatOffset: 0,
    baseScale: { x: sprite.scale.x, y: sprite.scale.y },
  };
  group.add(sprite);

  // Small glow core beneath the text
  const core = glowSphere(0.07, CYAN, 0.25);
  core.position.set(0, -0.35, 0);
  core.userData = { type: 'expressive-core', delay: 0.15 };
  group.add(core);

  return group;
}

/* ===== Weather Builders ===== */

function buildWeatherSun() {
  const group = new THREE.Group();
  const core = glowSphere(0.15, GOLD, 0.95);
  core.userData = { type: 'weather-sun-core', delay: 0 };
  core.scale.setScalar(0.001);
  group.add(core);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const ray = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.3, 0.025),
      new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending })
    );
    ray.userData = { type: 'weather-sun-ray', rayAngle: angle, delay: i * 0.05 };
    ray.scale.setScalar(0.001);
    group.add(ray);
  }
  for (let i = 0; i < 3; i++) {
    const ring = glowRing(0.22 + i * 0.08, 0.24 + i * 0.08, GOLD, 0.3 - i * 0.08);
    ring.userData = { type: 'pulse-ring', pulseOffset: i * 0.67 };
    group.add(ring);
  }
  return group;
}

function buildWeatherCloud() {
  const group = new THREE.Group();
  const parts = [
    { pos: [0, 0, 0], r: 0.22 },
    { pos: [-0.18, -0.03, 0], r: 0.16 },
    { pos: [0.18, -0.02, 0], r: 0.17 },
    { pos: [-0.08, 0.1, 0], r: 0.14 },
    { pos: [0.1, 0.08, 0], r: 0.15 },
    { pos: [0, -0.08, 0.05], r: 0.12 },
  ];
  parts.forEach((p, i) => {
    const sphere = glowSphere(p.r, GREY, 0.45);
    sphere.position.set(...p.pos);
    sphere.userData = { type: 'weather-cloud-part', delay: i * 0.08, basePos: new THREE.Vector3(...p.pos), cloudOffset: i };
    sphere.scale.setScalar(0.001);
    group.add(sphere);
  });
  return group;
}

function buildWeatherRain() {
  const group = new THREE.Group();
  const cloudParts = [
    { pos: [0, 0.35, 0], r: 0.15 },
    { pos: [-0.12, 0.32, 0], r: 0.11 },
    { pos: [0.12, 0.33, 0], r: 0.12 },
    { pos: [0, 0.4, 0], r: 0.1 },
  ];
  cloudParts.forEach((p, i) => {
    const sphere = glowSphere(p.r, 0x94a3b8, 0.35);
    sphere.position.set(...p.pos);
    sphere.userData = { type: 'weather-cloud-part', delay: i * 0.05, basePos: new THREE.Vector3(...p.pos), cloudOffset: i };
    sphere.scale.setScalar(0.001);
    group.add(sphere);
  });
  for (let i = 0; i < 40; i++) {
    const x = (Math.random() - 0.5) * 0.5;
    const drop = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.08, 0.008),
      new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending })
    );
    drop.position.set(x, 0, (Math.random() - 0.5) * 0.1);
    drop.userData = { type: 'weather-rain-drop', speed: 0.8 + Math.random() * 0.4, offset: Math.random(), baseX: x };
    drop.scale.setScalar(0.001);
    group.add(drop);
  }
  return group;
}

function buildWeatherStorm() {
  const group = new THREE.Group();
  const cloudParts = [
    { pos: [0, 0.35, 0], r: 0.16 },
    { pos: [-0.14, 0.3, 0], r: 0.12 },
    { pos: [0.14, 0.31, 0], r: 0.13 },
    { pos: [0, 0.42, 0], r: 0.11 },
  ];
  cloudParts.forEach((p, i) => {
    const sphere = glowSphere(p.r, DARK_GREY, 0.45);
    sphere.position.set(...p.pos);
    sphere.userData = { type: 'weather-cloud-part', delay: i * 0.05, basePos: new THREE.Vector3(...p.pos), cloudOffset: i };
    sphere.scale.setScalar(0.001);
    group.add(sphere);
  });
  for (let i = 0; i < 3; i++) {
    const bolt = createLightningBolt(i);
    bolt.userData = { type: 'weather-lightning', delay: 0.5 + i * 0.3, boltOffset: i };
    bolt.scale.setScalar(0.001);
    group.add(bolt);
  }
  for (let i = 0; i < 25; i++) {
    const x = (Math.random() - 0.5) * 0.5;
    const drop = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.06, 0.006),
      new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending })
    );
    drop.position.set(x, 0, (Math.random() - 0.5) * 0.1);
    drop.userData = { type: 'weather-rain-drop', speed: 1.0 + Math.random() * 0.5, offset: Math.random(), baseX: x };
    drop.scale.setScalar(0.001);
    group.add(drop);
  }
  return group;
}

function buildWeatherMoon() {
  const group = new THREE.Group();
  const MOON = 0xcbd5e1; // pale silver

  // Moon core — gentle pale glow, reuses the sun-core pulse animation.
  const core = glowSphere(0.16, MOON, 0.9);
  core.userData = { type: 'weather-sun-core', delay: 0 };
  core.scale.setScalar(0.001);
  group.add(core);

  // A crescent shadow — a slightly offset dark sphere in front of the moon.
  const shadow = glowSphere(0.14, 0x0b1220, 0.9);
  shadow.position.set(0.09, 0.04, 0.02);
  shadow.userData = { type: 'weather-sun-core', delay: 0.05 };
  shadow.scale.setScalar(0.001);
  group.add(shadow);

  // Soft halo ring.
  const ring = glowRing(0.22, 0.235, MOON, 0.18);
  ring.userData = { type: 'pulse-ring', pulseOffset: 0.3 };
  group.add(ring);

  // Scattered stars — reuse the cloud-part drift so they shimmer gently.
  const stars = [
    [-0.32, 0.26], [0.3, 0.3], [-0.26, -0.24], [0.34, -0.14],
    [-0.4, 0.02], [0.14, 0.38], [-0.12, -0.36], [0.4, 0.18],
  ];
  stars.forEach((s, i) => {
    const star = glowSphere(0.012 + (i % 3) * 0.004, 0xffffff, 0.95);
    const pos = [s[0], s[1], (i % 2 ? 0.05 : -0.05)];
    star.position.set(...pos);
    star.userData = { type: 'weather-cloud-part', delay: i * 0.06, basePos: new THREE.Vector3(...pos), cloudOffset: i };
    star.scale.setScalar(0.001);
    group.add(star);
  });

  return group;
}

function createLightningBolt(index) {
  const points = [];
  let x = (index - 1) * 0.15;
  let y = 0.25;
  points.push(new THREE.Vector3(x, y, 0));
  for (let i = 0; i < 5; i++) {
    x += (Math.random() - 0.5) * 0.08;
    y -= 0.1;
    points.push(new THREE.Vector3(x, y, 0));
  }
  return new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: YELLOW, transparent: true, opacity: 0 })
  );
}

/* ===== Ambient / Idle Nanobot Cloud ===== */

function buildAmbient() {
  const group = new THREE.Group();

  // Dim central core — the nanobot hive heart at rest
  const core = glowSphere(0.06, CYAN, 0.3);
  core.userData = { type: 'ambient-core', delay: 0 };
  core.scale.setScalar(0.001);
  group.add(core);

  // Subtle inner ring
  const ring = glowRing(0.08, 0.1, CYAN, 0.1);
  ring.userData = { type: 'pulse-ring', pulseOffset: 0 };
  group.add(ring);

  // Nanobot cloud — 120 particles drifting in a spherical shell
  // (more particles = denser, more alive feel)
  const particleCount = 120;
  for (let i = 0; i < particleCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 0.2 + Math.random() * 0.3;
    const p = glowSphere(0.012, i % 6 === 0 ? PURPLE : CYAN, 0.5);
    p.userData = {
      type: 'ambient-particle',
      delay: Math.random() * 0.5,
      baseTheta: theta,
      basePhi: phi,
      baseR: r,
      driftSpeed: 0.15 + Math.random() * 0.35,
      driftOffset: Math.random() * Math.PI * 2,
    };
    p.scale.setScalar(0.001);
    group.add(p);
  }

  return group;
}

/* ===== Exports ===== */

export const BUILDERS = {
  bar: buildBarChart,
  line: buildLineGraph,
  timeline: buildTimeline,
  shield: buildShield,
  pie: buildPieChart,
  network: buildNetwork,
  radar: buildRadar,
  gauge: buildGauge,
  branch: buildBranch,
  flow: buildFlow,
  wireframe: buildWireframe,
  mindmap: buildMindmap,
  orbital: buildOrbital,
  helix: buildHelix,
  vortex: buildVortex,
  neural: buildNeural,
  wave: buildWave,
  crystal: buildCrystal,
  expressive: buildExpressive,
  ambient: buildAmbient,
  'floating-text': buildFloatingText,
  'weather-sun': buildWeatherSun,
  'weather-moon': buildWeatherMoon,
  'weather-cloud': buildWeatherCloud,
  'weather-rain': buildWeatherRain,
  'weather-storm': buildWeatherStorm,
  ...EXTENDED_BUILDERS,
};

export const VIZ_PARTICLE_COLORS = {
  shield: RED,
  vortex: PURPLE,
  helix: GREEN,
  neural: PURPLE,
  'weather-sun': GOLD,
  'weather-moon': 0xcbd5e1,
  'weather-cloud': GREY,
  'weather-rain': CYAN,
  'weather-storm': YELLOW,
  'ambient': CYAN,
  ...EXTENDED_COLORS,
};

// Types that manage their own scale animation (skip generic entry scale)
const SELF_MANAGED = new Set([
  'line', 'connection', 'pulse-ring', 'needle', 'gauge-fill', 'radar-shape',
  'flow-particle', 'vortex-particle', 'wave-point', 'helix-rung',
  'neural-connection', 'mindmap-center', 'orbital-center', 'neural-node',
  'crystal-node', 'wire-segment', 'flow-stage', 'flow-stage-wire',
  'helix-point', 'warning-indicator', 'orbital-planet',
  'expressive-core', 'burst-particle', 'energy-wave', 'float-text',
  'weather-sun-core', 'weather-sun-ray', 'weather-cloud-part', 'weather-rain-drop', 'weather-lightning',
  'ambient-core', 'ambient-particle',
  ...EXTENDED_TYPES,
]);

export function isSelfManaged(type) {
  return SELF_MANAGED.has(type);
}

export function getVizGroupTransform(vizType, t, mouse) {
  switch (vizType) {
    case 'helix': return { rotY: t * 0.5, rotX: 0.1, posY: 0 };
    case 'wireframe': return { rotY: t * 0.2, rotX: Math.sin(t * 0.3) * 0.2, posY: 0 };
    case 'crystal': return { rotY: t * 0.15, rotX: Math.sin(t * 0.2) * 0.15, posY: 0 };
    case 'neural': return { rotY: Math.sin(t * 0.2) * 0.3, rotX: 0, posY: 0 };
    case 'vortex': return { rotY: t * 0.1, rotX: 0.1, posY: 0 };
    case 'wave': return { rotY: mouse.x * 0.3, rotX: -0.3 + mouse.y * 0.2, posY: 0 };
    case 'orbital': return { rotY: mouse.x * 0.3, rotX: 0.3 + mouse.y * 0.2, posY: 0 };
    case 'mindmap': return { rotY: t * 0.08, rotX: 0, posY: 0 };
    case 'shield': return { rotY: t * 0.1, rotX: 0, posY: Math.sin(t * 0.5) * 0.05 };
    case 'expressive': return { rotY: t * 0.15 + mouse.x * 0.3, rotX: mouse.y * 0.2, posY: Math.sin(t * 0.8) * 0.05 };
    case 'ambient': return { rotY: t * 0.08 + mouse.x * 0.2, rotX: mouse.y * 0.15, posY: Math.sin(t * 0.5) * 0.04 };
    case 'floating-text': return { rotY: Math.sin(t * 0.2) * 0.15 + mouse.x * 0.2, rotX: Math.sin(t * 0.15) * 0.08, posY: Math.sin(t * 0.5) * 0.05 };
    case 'weather-sun': return { rotY: t * 0.15, rotX: 0, posY: Math.sin(t * 0.5) * 0.04 };
    case 'weather-moon': return { rotY: t * 0.06, rotX: 0, posY: Math.sin(t * 0.35) * 0.04 };
    case 'weather-cloud': return { rotY: mouse.x * 0.2, rotX: 0, posY: Math.sin(t * 0.4) * 0.06 };
    case 'weather-rain': return { rotY: mouse.x * 0.15, rotX: 0, posY: 0 };
    case 'weather-storm': return { rotY: mouse.x * 0.15, rotX: 0, posY: 0 };
    case 'nebula': return { rotY: t * 0.08 + mouse.x * 0.2, rotX: mouse.y * 0.2, posY: 0 };
    case 'spiral': return { rotY: t * 0.3, rotX: 0.3 + mouse.y * 0.2, posY: 0 };
    case 'bloom': return { rotY: t * 0.1, rotX: 0, posY: Math.sin(t * 0.6) * 0.04 };
    case 'constellation': return { rotY: t * 0.05 + mouse.x * 0.3, rotX: mouse.y * 0.3, posY: 0 };
    case 'aurora': return { rotY: mouse.x * 0.2, rotX: 0.2, posY: 0 };
    case 'pulse-grid': return { rotY: mouse.x * 0.2, rotX: -0.4 + mouse.y * 0.2, posY: 0 };
    case 'tunnel': return { rotY: t * 0.1, rotX: mouse.y * 0.1, posY: 0 };
    case 'fractal': return { rotY: t * 0.08, rotX: 0, posY: 0 };
    case 'mandala': return { rotY: t * 0.12, rotX: 0, posY: 0 };
    case 'lissajous': return { rotY: mouse.x * 0.3, rotX: mouse.y * 0.2, posY: 0 };
    case 'fibonacci': return { rotY: t * 0.2, rotX: 0, posY: 0 };
    case 'perlin': return { rotY: mouse.x * 0.2, rotX: -0.3 + mouse.y * 0.2, posY: 0 };
    case 'scatter': return { rotY: mouse.x * 0.3, rotX: mouse.y * 0.2, posY: 0 };
    case 'donut': return { rotY: t * 0.1, rotX: 0.3, posY: 0 };
    case 'compass': return { rotY: 0, rotX: 0, posY: 0 };
    default: return { rotY: t * 0.12 + mouse.x * 0.5, rotX: mouse.y * 0.4 + Math.sin(t * 0.3) * 0.05, posY: Math.sin(t * 0.5) * 0.06 };
  }
}

export function animateVizElement(child, ud, t) {
  if (!ud) return;

  // Generic entry scale (for non-self-managed types with delay)
  if (ud.delay !== undefined && !isSelfManaged(ud.type)) {
    child.scale?.setScalar(Math.max(0.001, entryScale(ud, t)));
  }

  // === Per-type continuous animations ===

  if (ud.type === 'pulse-ring') {
    const pulse = (t + (ud.pulseOffset || 0)) % 2;
    const p = pulse / 2;
    child.scale.setScalar(0.5 + p * 1.5);
    child.material.opacity = (0.18 - (ud.pulseOffset || 0) * 0.03) * (1 - p);
  }

  if (ud.type === 'ring' && ud.pulse) {
    child.scale.setScalar(1 + Math.sin(t * 2 + ud.delay * 5) * 0.15);
  }

  if (ud.type === 'node' && ud.basePos) {
    child.position.y = ud.basePos.y + Math.sin(t * 1.5 + (ud.delay || 0) * 8) * 0.03;
  }

  if (ud.type === 'needle') {
    const localT = Math.max(0, t - (ud.delay || 0));
    const e = 1 - Math.pow(1 - Math.min(1, localT / 1.0), 3);
    child.rotation.z = (ud.startRotation || 0) + ((ud.targetRotation || 0) - (ud.startRotation || 0)) * e;
  }

  if (ud.type === 'bar' || ud.type === 'bar-wire') {
    const localT = Math.max(0, t - (ud.delay || 0));
    if (localT > 0.4) {
      child.scale.y = 1 + Math.sin(t * 1.5 + (ud.delay || 0) * 5) * 0.04;
    }
  }

  // === New type animations ===

  if (ud.type === 'mindmap-center' || ud.type === 'orbital-center') {
    child.scale.setScalar(entryScale(ud, t) * (1 + Math.sin(t * 2) * 0.1));
  }

  if (ud.type === 'neural-node') {
    const e = entryScale(ud, t);
    const fireCycle = (t + (ud.fireOffset || 0)) % 2.5;
    const firing = fireCycle < 0.3 ? 1 : 0;
    child.scale.setScalar(e * (1 + firing * 0.5));
    child.material.opacity = 0.5 + firing * 0.5;
  }

  if (ud.type === 'helix-point') {
    child.scale.setScalar(entryScale(ud, t) * (1 + Math.sin(t * 3 + (ud.helixOffset || 0)) * 0.2));
  }

  if (ud.type === 'helix-rung') {
    child.material.opacity = 0.2 + Math.sin(t * 2 + (ud.helixOffset || 0)) * 0.15;
  }

  if (ud.type === 'flow-stage' || ud.type === 'flow-stage-wire') {
    child.scale.setScalar(entryScale(ud, t));
    const stageTime = t - (ud.delay || 0) - 0.4;
    if (stageTime > 0) {
      const pulse = Math.sin(stageTime * 1.5) * 0.5 + 0.5;
      child.material.opacity = (ud.type === 'flow-stage' ? 0.4 : 0.3) + pulse * 0.4;
    }
  }

  if (ud.type === 'flow-particle') {
    const x = ((t * (ud.speed || 0.3) + (ud.offset || 0)) % 1) * 2.0 - 1.0;
    child.position.x = x;
    child.position.y = Math.sin(t * 2 + (ud.offset || 0) * 10) * 0.03;
    child.material.opacity = 0.8 * (1 - Math.abs(x) * 0.3);
  }

  if (ud.type === 'wire-segment') {
    child.scale.setScalar(entryScale(ud, t) * (1 + Math.sin(t * 1.5 + (ud.wireOffset || 0)) * 0.03));
  }

  if (ud.type === 'crystal-node') {
    child.scale.setScalar(entryScale(ud, t));
    child.material.opacity = 0.5 + Math.sin(t * 2 + (ud.crystalOffset || 0)) * 0.3;
  }

  if (ud.type === 'warning-indicator') {
    child.scale.setScalar(entryScale(ud, t) * (1 + Math.sin(t * 4 + (ud.delay || 0) * 5) * 0.2));
  }

  if (ud.type === 'orbital-planet') {
    const angle = t * (ud.orbitSpeed || 0.5) + (ud.orbitOffset || 0);
    const r = ud.orbitRadius || 0.5;
    const tilt = ud.orbitTilt || 0;
    child.position.x = Math.cos(angle) * r;
    child.position.z = Math.sin(angle) * r;
    child.position.y = Math.sin(angle) * r * tilt;
  }

  if (ud.type === 'vortex-particle') {
    const angle = t * (ud.spinSpeed || 2) + (ud.angleOffset || 0);
    const cycle = ((t * (ud.riseSpeed || 0.3) + (ud.heightOffset || 0)) % 2);
    const height = cycle - 1;
    const r = 0.15 + (1 - Math.abs(height)) * 0.5;
    child.position.x = Math.cos(angle) * r;
    child.position.y = height * 0.8;
    child.position.z = Math.sin(angle) * r;
    child.material.opacity = 0.7 * (1 - Math.abs(height) * 0.3);
  }

  if (ud.type === 'wave-point') {
    const dist = Math.sqrt(ud.gridX * ud.gridX + ud.gridZ * ud.gridZ);
    child.position.y = Math.sin(t * 2 - dist * 3) * 0.15;
    const intensity = (Math.sin(t * 2 - dist * 3) + 1) / 2;
    child.material.opacity = 0.3 + intensity * 0.5;
  }

  // Connection opacity entry
  if (ud.type === 'connection' || ud.type === 'neural-connection') {
    const localT = Math.max(0, t - (ud.delay || 0));
    child.material.opacity = (ud.targetOpacity || 0.18) * Math.min(1, localT / 0.3);
  }

  // === Expressive / conversational animations ===

  if (ud.type === 'expressive-core') {
    const e = entryScale(ud, t, 0.3);
    child.scale.setScalar(e * (1 + Math.sin(t * 2) * 0.15));
    child.material.opacity = 0.7 + Math.sin(t * 2) * 0.2;
  }

  if (ud.type === 'burst-particle') {
    const e = entryScale(ud, t, 0.5);
    const cycle = ((t * (ud.burstSpeed || 0.4)) % 1.8);
    const dist = cycle * (ud.maxDist || 0.5);
    const theta = ud.theta || 0;
    const phi = ud.phi || 0;
    child.position.x = Math.sin(phi) * Math.cos(theta) * dist;
    child.position.y = Math.cos(phi) * dist;
    child.position.z = Math.sin(phi) * Math.sin(theta) * dist;
    child.material.opacity = 0.8 * (1 - cycle / 1.8);
    child.scale.setScalar(e * Math.max(0.2, 1 - cycle / 1.8));
  }

  if (ud.type === 'energy-wave') {
    const e = entryScale(ud, t, 0.4);
    const baseR = ud.waveRadius || 0.4;
    const r = baseR + Math.sin(t * 2 + (ud.waveOffset || 0)) * 0.1;
    const waveAngle = ud.waveAngle || 0;
    child.position.x = Math.cos(waveAngle) * r;
    child.position.z = Math.sin(waveAngle) * r;
    child.position.y = Math.sin(t * 2 + (ud.waveOffset || 0)) * 0.12;
    child.scale.setScalar(e);
    child.material.opacity = 0.35 + Math.sin(t * 2 + (ud.waveOffset || 0)) * 0.3;
  }

  if (ud.type === 'float-text') {
    const e = entryScale(ud, t, 0.5);
    const bx = ud.baseScale?.x || 1;
    const by = ud.baseScale?.y || 1;
    child.scale.set(bx * e, by * e, 1);
    child.position.y = (ud.baseY || 0) + Math.sin(t * 1.2 + (ud.floatOffset || 0)) * 0.08;
    child.material.opacity = 0.8 + Math.sin(t * 2 + (ud.floatOffset || 0)) * 0.15;
  }

  // === Ambient / idle nanobot animations ===

  if (ud.type === 'ambient-core') {
    const e = entryScale(ud, t, 0.4);
    child.scale.setScalar(e * (1 + Math.sin(t * 0.8) * 0.1));
    child.material.opacity = 0.3 + Math.sin(t * 0.8) * 0.1;
  }

  if (ud.type === 'ambient-particle') {
    const e = entryScale(ud, t, 0.6);
    const theta = ud.baseTheta + Math.sin(t * ud.driftSpeed + ud.driftOffset) * 0.15;
    const phi = ud.basePhi + Math.cos(t * ud.driftSpeed * 0.7 + ud.driftOffset) * 0.1;
    const r = ud.baseR + Math.sin(t * ud.driftSpeed * 0.5 + ud.driftOffset) * 0.05;
    child.position.x = r * Math.sin(phi) * Math.cos(theta);
    child.position.y = r * Math.cos(phi);
    child.position.z = r * Math.sin(phi) * Math.sin(theta);
    child.scale.setScalar(e * (0.8 + Math.sin(t * 2 + ud.driftOffset) * 0.2));
    child.material.opacity = 0.3 + Math.sin(t * 1.5 + ud.driftOffset) * 0.2;
  }

  // === Weather animations ===

  if (ud.type === 'weather-sun-core') {
    const e = entryScale(ud, t, 0.4);
    child.scale.setScalar(e * (1 + Math.sin(t * 2) * 0.1));
    child.material.opacity = 0.8 + Math.sin(t * 2) * 0.15;
  }

  if (ud.type === 'weather-sun-ray') {
    const e = entryScale(ud, t, 0.3);
    child.scale.setScalar(e);
    const angle = ud.rayAngle + t * 0.3;
    child.position.x = Math.cos(angle) * 0.4;
    child.position.y = Math.sin(angle) * 0.4;
    child.rotation.z = angle - Math.PI / 2;
    child.material.opacity = 0.5 + Math.sin(t * 3 + ud.rayAngle) * 0.2;
  }

  if (ud.type === 'weather-cloud-part') {
    const e = entryScale(ud, t, 0.5);
    child.scale.setScalar(e);
    if (ud.basePos) {
      child.position.y = ud.basePos.y + Math.sin(t * 0.6 + (ud.cloudOffset || 0)) * 0.03;
      child.position.x = ud.basePos.x + Math.cos(t * 0.4 + (ud.cloudOffset || 0)) * 0.02;
    }
  }

  if (ud.type === 'weather-rain-drop') {
    const cycle = ((t * (ud.speed || 1) + (ud.offset || 0)) % 1);
    child.position.y = 0.25 - cycle * 0.7;
    child.material.opacity = 0.7 * (1 - Math.abs(cycle - 0.5) * 0.5);
    child.scale.setScalar(1);
  }

  if (ud.type === 'weather-lightning') {
    const flickerCycle = (t * 2 + (ud.boltOffset || 0) * 3) % 3;
    const visible = flickerCycle < 0.3;
    child.material.opacity = visible ? 0.8 + Math.random() * 0.2 : 0;
    child.scale.setScalar(1);
  }

  // === Extended builder animations ===

  if (ud.type === 'nebula-particle' && ud.basePos) {
    const e = entryScale(ud, t, 0.6);
    child.scale.setScalar(e);
    child.position.x = ud.basePos.x + Math.sin(t * (ud.speed || 0.3) + ud.offset) * 0.08;
    child.position.y = ud.basePos.y + Math.cos(t * (ud.speed || 0.3) + ud.offset) * 0.08;
    child.position.z = ud.basePos.z + Math.sin(t * (ud.speed || 0.3) * 0.7 + ud.offset) * 0.08;
    child.material.opacity = 0.4 + Math.sin(t * 0.5 + ud.offset) * 0.3;
  }

  if (ud.type === 'nebula-core') {
    const e = entryScale(ud, t, 0.3);
    child.scale.setScalar(e * (1 + Math.sin(t * 1.5) * 0.15));
    child.material.opacity = 0.5 + Math.sin(t * 2) * 0.2;
  }

  if (ud.type === 'spiral-particle') {
    const e = entryScale(ud, t, 0.5);
    const angle = ud.baseAngle + t * 0.3;
    child.position.x = Math.cos(angle) * ud.baseR;
    child.position.z = Math.sin(angle) * ud.baseR;
    child.scale.setScalar(e);
    child.material.opacity = 0.6 - ud.offset * 0.3;
  }

  if (ud.type === 'spiral-core') {
    const e = entryScale(ud, t, 0.3);
    child.scale.setScalar(e * (1 + Math.sin(t * 2) * 0.1));
  }

  if (ud.type === 'bloom-petal') {
    const e = entryScale(ud, t, 0.4);
    const pulse = 1 + Math.sin(t * 1.5 + ud.offset) * 0.15;
    const dist = ud.dist * pulse;
    child.position.x = Math.cos(ud.baseAngle) * dist;
    child.position.y = Math.sin(ud.baseAngle) * dist;
    child.scale.setScalar(e * pulse);
    child.material.opacity = 0.6 + Math.sin(t * 2 + ud.offset) * 0.2;
  }

  if (ud.type === 'bloom-core') {
    const e = entryScale(ud, t, 0.3);
    child.scale.setScalar(e * (1 + Math.sin(t * 2) * 0.12));
  }

  if (ud.type === 'constellation-star' && ud.basePos) {
    const e = entryScale(ud, t, 0.5);
    child.scale.setScalar(e * (0.8 + Math.sin(t * 2 + ud.offset) * 0.4));
    child.material.opacity = 0.5 + Math.sin(t * 3 + ud.offset) * 0.3;
  }

  if (ud.type === 'aurora-layer') {
    const pts = child.geometry.attributes.position;
    for (let i = 0; i < pts.count; i++) {
      const x = pts.getX(i);
      pts.setY(i, Math.sin(x * 3 + t * 1.5 + ud.offset) * 0.15 + (ud.layerIdx * 0.15 - 0.3));
    }
    pts.needsUpdate = true;
    child.material.opacity = 0.4 + Math.sin(t * 0.8 + ud.offset) * 0.2;
  }

  if (ud.type === 'aurora-particle' && ud.basePos) {
    const e = entryScale(ud, t, 0.5);
    child.scale.setScalar(e);
    child.position.y = ud.basePos.y + Math.sin(t * 1.5 + ud.offset) * 0.08;
    child.material.opacity = 0.4 + Math.sin(t * 2 + ud.offset) * 0.3;
  }

  if (ud.type === 'pulse-grid-dot') {
    const dist = Math.sqrt(ud.gridX * ud.gridX + ud.gridZ * ud.gridZ);
    const e = entryScale(ud, t, 0.5);
    child.scale.setScalar(e);
    child.position.y = Math.sin(t * 1.5 - dist * 4 + ud.offset) * 0.1;
    child.material.opacity = 0.3 + Math.max(0, Math.sin(t * 1.5 - dist * 4)) * 0.5;
  }

  if (ud.type === 'tunnel-ring') {
    const e = entryScale(ud, t, 0.3);
    const z = ud.baseZ + Math.sin(t * 0.8 + ud.offset) * 0.15;
    child.position.z = z;
    child.scale.setScalar(e * (1 + Math.sin(t * 2 + ud.offset) * 0.05));
    child.material.opacity = 0.3 + Math.max(0, Math.sin(t * 0.8 + ud.offset)) * 0.3;
  }

  if (ud.type === 'fractal-line') {
    child.material.opacity = 0.4 + Math.sin(t * 1.5 + (ud.offset || 0)) * 0.2;
  }

  if (ud.type === 'fractal-node' && ud.basePos) {
    child.scale.setScalar(entryScale(ud, t, 0.3) * (1 + Math.sin(t * 2) * 0.15));
  }

  if (ud.type === 'mandala-node') {
    const e = entryScale(ud, t, 0.4);
    const angle = ud.baseAngle + t * 0.2 * (ud.ringIdx % 2 === 0 ? 1 : -1);
    child.position.x = Math.cos(angle) * ud.radius;
    child.position.y = Math.sin(angle) * ud.radius;
    child.scale.setScalar(e);
    child.material.opacity = 0.5 + Math.sin(t * 2 + ud.offset) * 0.2;
  }

  if (ud.type === 'mandala-center') {
    const e = entryScale(ud, t, 0.3);
    child.scale.setScalar(e * (1 + Math.sin(t * 2) * 0.1));
  }

  if (ud.type === 'lissajous-line') {
    child.material.opacity = 0.5 + Math.sin(t * 0.5) * 0.2;
  }

  if (ud.type === 'lissajous-dot') {
    const e = entryScale(ud, t, 0.3);
    const a = 3, b = 2, delta = Math.PI / 2;
    const tt = t * 0.6;
    child.position.x = Math.sin(a * tt + delta) * 0.6;
    child.position.y = Math.sin(b * tt) * 0.6;
    child.scale.setScalar(e * (1 + Math.sin(t * 4) * 0.2));
  }

  if (ud.type === 'fibonacci-dot') {
    const e = entryScale(ud, t, 0.5);
    const angle = ud.baseTheta + t * 0.1;
    child.position.x = Math.cos(angle) * ud.baseR;
    child.position.y = Math.sin(angle) * ud.baseR;
    child.scale.setScalar(e);
    child.material.opacity = 0.6 + Math.sin(t * 2 + ud.offset) * 0.2;
  }

  if (ud.type === 'perlin-dot') {
    const dist = Math.sqrt(ud.gridX * ud.gridX + ud.gridZ * ud.gridZ);
    const e = entryScale(ud, t, 0.5);
    child.scale.setScalar(e);
    child.position.y = Math.sin(t * 0.8 + ud.gridX * 2 + ud.gridZ * 2 + ud.offset) * 0.12
      + Math.cos(t * 0.6 + dist * 3) * 0.06;
    child.material.opacity = 0.4 + Math.sin(t * 0.8 + ud.gridX * 2 + ud.gridZ * 2) * 0.3;
  }

  if (ud.type === 'scatter-dot' && ud.basePos) {
    const e = entryScale(ud, t, 0.5);
    child.scale.setScalar(e);
    child.position.y = ud.basePos.y + Math.sin(t * 1.5 + ud.offset) * 0.03;
    child.material.opacity = 0.6 + Math.sin(t * 2 + ud.offset) * 0.2;
  }

  if (ud.type === 'donut-seg') {
    child.scale.setScalar(entryScale(ud, t, 0.4));
    child.material.opacity = 0.6 + Math.sin(t * 1.5 + (ud.delay || 0) * 3) * 0.15;
  }

  if (ud.type === 'compass-cardinal') {
    const e = entryScale(ud, t, 0.3);
    child.scale.setScalar(e * (1 + Math.sin(t * 2 + (ud.delay || 0)) * 0.15));
  }

  if (ud.type === 'compass-needle') {
    const e = entryScale(ud, t, 0.5);
    child.rotation.z = t * 0.3;
    child.scale.setScalar(e);
  }
}
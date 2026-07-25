import * as THREE from 'three';
import { getParticleTexture } from '@/lib/renderQuality';

const CYAN = 0x06b6d4;
const PURPLE = 0x8b5cf6;

/**
 * Builds the living nanobot core — a persistent swarm of nanobots
 * that lives inside the orb. They breathe, flow in organic currents,
 * pulse with energy, and react to the user's presence.
 *
 * This is always rendered at the orb's center, giving ATLAS life.
 */
export function buildLivingCore() {
  const group = new THREE.Group();
  group.userData.isLivingCore = true;

  // === Central heart — the hive core that breathes ===
  const heartGeo = new THREE.SphereGeometry(0.04, 16, 16);
  const heartMat = new THREE.MeshBasicMaterial({
    color: CYAN, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending,
  });
  const heart = new THREE.Mesh(heartGeo, heartMat);
  heart.userData = { type: 'living-heart' };
  group.add(heart);

  // === Inner glow halo ===
  const haloGeo = new THREE.SphereGeometry(0.08, 16, 16);
  const haloMat = new THREE.MeshBasicMaterial({
    color: CYAN, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.userData = { type: 'living-halo' };
  group.add(halo);

  // === Nanobot swarm — 120 particles with individual personalities ===
  const SWARM_COUNT = 120;
  const positions = new Float32Array(SWARM_COUNT * 3);
  const colors = new Float32Array(SWARM_COUNT * 3);
  const sizes = new Float32Array(SWARM_COUNT);

  const bots = [];

  for (let i = 0; i < SWARM_COUNT; i++) {
    // Distribute in a spherical shell around the orb center
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 0.12 + Math.random() * 0.28;

    const bot = {
      baseTheta: theta,
      basePhi: phi,
      baseR: r,
      // Each bot has its own orbital speed and drift pattern
      orbitSpeed: (Math.random() - 0.5) * 0.8,
      driftSpeed: 0.3 + Math.random() * 0.5,
      driftOffset: Math.random() * Math.PI * 2,
      // Breathing — each bot breathes at a slightly different rhythm
      breathSpeed: 0.5 + Math.random() * 0.8,
      breathOffset: Math.random() * Math.PI * 2,
      breathAmp: 0.02 + Math.random() * 0.04,
      // Vertical bobbing
      bobSpeed: 0.4 + Math.random() * 0.6,
      bobOffset: Math.random() * Math.PI * 2,
      bobAmp: 0.015 + Math.random() * 0.03,
      // Energy pulse — occasional brightness flashes
      pulseSpeed: 0.8 + Math.random() * 1.5,
      pulseOffset: Math.random() * Math.PI * 2,
      // Current — particles flow along collective currents
      currentPhase: Math.random() * Math.PI * 2,
      currentSpeed: 0.15 + Math.random() * 0.2,
      // Color — mostly cyan, some purple
      isPurple: Math.random() < 0.2,
      // Size variation
      baseSize: 0.008 + Math.random() * 0.012,
    };
    bots.push(bot);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = bot.isPurple ? PURPLE : CYAN;
    colors[i * 3] = ((c >> 16) & 0xff) / 255;
    colors[i * 3 + 1] = ((c >> 8) & 0xff) / 255;
    colors[i * 3 + 2] = (c & 0xff) / 255;

    sizes[i] = bot.baseSize;
  }

  const swarmGeo = new THREE.BufferGeometry();
  swarmGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  swarmGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const swarmMat = new THREE.PointsMaterial({
    size: 0.025,
    vertexColors: true,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
    map: getParticleTexture(),
    alphaTest: 0.001,
  });

  const swarm = new THREE.Points(swarmGeo, swarmMat);
  swarm.userData = { type: 'living-swarm', bots, originalPositions: positions.slice() };
  group.add(swarm);

  // === Energy filaments — thin connecting lines that pulse ===
  const filamentCount = 8;
  const filaments = [];
  for (let i = 0; i < filamentCount; i++) {
    const fTheta = (i / filamentCount) * Math.PI * 2;
    const fPhi = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    const fR = 0.25 + Math.random() * 0.1;

    const points = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(
        fR * Math.sin(fPhi) * Math.cos(fTheta),
        fR * Math.cos(fPhi),
        fR * Math.sin(fPhi) * Math.sin(fTheta)
      ),
    ];
    const filamentGeo = new THREE.BufferGeometry().setFromPoints(points);
    const filamentMat = new THREE.LineBasicMaterial({
      color: CYAN, transparent: true, opacity: 0,
    });
    const filament = new THREE.Line(filamentGeo, filamentMat);
    filament.userData = {
      type: 'living-filament',
      theta: fTheta,
      phi: fPhi,
      baseR: fR,
      pulseSpeed: 0.5 + Math.random() * 1.0,
      pulseOffset: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.3,
    };
    filaments.push(filament);
    group.add(filament);
  }

  group.userData.bots = bots;
  group.userData.swarm = swarm;
  group.userData.heart = heart;
  group.userData.halo = halo;
  group.userData.filaments = filaments;

  return group;
}

/**
 * Animates the living core — breathing, flowing, pulsing with life.
 * Called every frame from the OrbVisualizer animation loop.
 *
 * @param {THREE.Group} group - the living core group
 * @param {number} t - elapsed time
 * @param {number} dt - delta time
 * @param {object} pointer - { x, y, force } pointer state for reactivity
 * @param {number} energyLevel - 0-1 energy level (higher when processing/speaking)
 */
export function animateLivingCore(group, t, dt, pointer, energyLevel = 0) {
  if (!group?.userData?.isLivingCore) return;

  const { heart, halo, swarm, filaments, bots } = group.userData;

  // === Heart breathing — the core pulses rhythmically ===
  const heartBreath = 1 + Math.sin(t * 1.2) * 0.15 + energyLevel * 0.3;
  heart.scale.setScalar(heartBreath);
  heart.material.opacity = 0.4 + Math.sin(t * 1.2) * 0.15 + energyLevel * 0.2;

  // === Halo glow — expands and contracts with breath ===
  const haloBreath = 1 + Math.sin(t * 0.8) * 0.2 + energyLevel * 0.4;
  halo.scale.setScalar(haloBreath);
  halo.material.opacity = 0.1 + Math.sin(t * 0.8) * 0.08 + energyLevel * 0.1;

  // === Swarm animation — each nanobot breathes, drifts, and flows ===
  if (swarm && bots) {
    const posAttr = swarm.geometry.attributes.position;
    const arr = posAttr.array;
    const px = pointer?.x || 0;
    const py = pointer?.y || 0;
    const pf = pointer?.force || 0;

    for (let i = 0; i < bots.length; i++) {
      const bot = bots[i];
      const i3 = i * 3;

      // Orbital drift — each bot slowly orbits its base position
      const theta = bot.baseTheta + t * bot.orbitSpeed * 0.1 + Math.sin(t * bot.driftSpeed + bot.driftOffset) * 0.15;
      const phi = bot.basePhi + Math.cos(t * bot.driftSpeed * 0.7 + bot.driftOffset) * 0.1;

      // Breathing — radius expands and contracts
      const breathR = bot.baseR + Math.sin(t * bot.breathSpeed + bot.breathOffset) * bot.breathAmp;

      // Current flow — collective wave that passes through the swarm
      const currentWave = Math.sin(t * bot.currentSpeed + bot.currentPhase + bot.baseTheta * 2) * 0.03;

      let x = (breathR + currentWave) * Math.sin(phi) * Math.cos(theta);
      let y = (breathR + currentWave) * Math.cos(phi);
      let z = (breathR + currentWave) * Math.sin(phi) * Math.sin(theta);

      // Vertical bobbing — organic float
      y += Math.sin(t * bot.bobSpeed + bot.bobOffset) * bot.bobAmp;

      // Pointer reactivity — nanobots are attracted to the user's touch
      if (pf > 0.01) {
        const dx = x - px * 0.4;
        const dy = y - py * 0.4;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.3 && dist > 0.001) {
          const attract = (1 - dist / 0.3) * 0.03 * pf;
          x -= (dx / dist) * attract;
          y -= (dy / dist) * attract;
        }
      }

      arr[i3] = x;
      arr[i3 + 1] = y;
      arr[i3 + 2] = z;
    }
    posAttr.needsUpdate = true;

    // Swarm opacity pulses with energy
    swarm.material.opacity = 0.5 + Math.sin(t * 0.6) * 0.1 + energyLevel * 0.2;
  }

  // === Filaments — energy lines that pulse outward from the heart ===
  if (filaments) {
    for (const filament of filaments) {
      const ud = filament.userData;
      const pulse = (Math.sin(t * ud.pulseSpeed + ud.pulseOffset) + 1) / 2; // 0-1
      const r = ud.baseR * (0.5 + pulse * 0.5);

      // Rotate the filament endpoint slowly
      const theta = ud.theta + t * ud.rotSpeed;
      const phi = ud.phi;

      const posAttr = filament.geometry.attributes.position;
      posAttr.setX(1, r * Math.sin(phi) * Math.cos(theta));
      posAttr.setY(1, r * Math.cos(phi));
      posAttr.setZ(1, r * Math.sin(phi) * Math.sin(theta));
      posAttr.needsUpdate = true;

      filament.material.opacity = pulse * 0.3 * (0.5 + energyLevel);
    }
  }

  // === Group rotation — slow living rotation ===
  group.rotation.y = t * 0.05;
  group.rotation.x = Math.sin(t * 0.15) * 0.08;
}
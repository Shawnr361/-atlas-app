import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { NUM_SHAPES, pickNextShape, fetchLagosWeather, getTimeOfDay } from '@/lib/orbShapeContext';
import { getDeviceOrientation } from '@/lib/sensoryEngine';

const STATUS_PALETTES = {
  Active:     { a: [0.02, 0.71, 0.83], b: [0.25, 0.56, 0.96], intensity: 0.06, breathSpeed: 0.6, state: 0 },
  Listening:  { a: [0.10, 0.60, 0.95], b: [0.15, 0.45, 0.90], intensity: 0.10, breathSpeed: 1.5, state: 1 },
  Thinking:   { a: [0.05, 0.50, 0.80], b: [0.20, 0.40, 0.90], intensity: 0.12, breathSpeed: 2.0, state: 3 },
  Optimizing: { a: [0.40, 0.30, 0.90], b: [0.60, 0.40, 0.95], intensity: 0.15, breathSpeed: 1.2, state: 2 },
};

// === Expanded shape library (20 shapes) — parameterized by freqMul & ampMul ===
// Each shape is a procedural displacement function on the unit sphere.
// The freqMul/ampMul parameters make each morph instance unique, so the
// effective library keeps growing rather than repeating a fixed set.
const SHAPE_GLSL = `
float shapeDisp(int shape, vec3 dir, float freqMul, float ampMul) {
  float lon = atan(dir.z, dir.x);
  float lat = asin(clamp(dir.y, -1.0, 1.0));
  float r = length(dir);
  if (shape == 0) return 0.0;
  if (shape == 1) return sin(lat * 6.0 * freqMul) * 0.03 * ampMul;
  if (shape == 2) return sin(lon * 5.0 * freqMul) * 0.025 * ampMul;
  if (shape == 3) return sin(dir.x * 3.0 * freqMul) * cos(dir.y * 3.0 * freqMul) * 0.025 * ampMul;
  if (shape == 4) return sin(lon * 4.0 * freqMul + lat * 4.0 * freqMul) * 0.03 * ampMul;
  if (shape == 5) return sin(r * 8.0 * freqMul) * 0.02 * ampMul;
  if (shape == 6) return (sin(dir.x * 4.0 * freqMul) + cos(dir.z * 4.0 * freqMul)) * 0.015 * ampMul;
  if (shape == 7) return sin(dir.x * 2.0 * freqMul + dir.y * 2.5 * freqMul) * cos(dir.z * 2.2 * freqMul) * 0.025 * ampMul;
  if (shape == 8) return sin(dir.x * 5.0 * freqMul + dir.y * 3.0 * freqMul) * sin(dir.z * 4.0 * freqMul) * 0.03 * ampMul;
  if (shape == 9) return abs(sin(lon * 3.0 * freqMul)) * 0.035 * ampMul;
  if (shape == 10) return sin(dir.y * 6.0 * freqMul) * cos(dir.x * 5.0 * freqMul) * 0.028 * ampMul;
  if (shape == 11) return (sin(lat * 8.0 * freqMul) * 0.02 + cos(lat * 3.0 * freqMul) * 0.015) * ampMul;
  if (shape == 12) return sin(lon * 8.0 * freqMul) * 0.025 * ampMul;
  if (shape == 13) return sin(r * 10.0 * freqMul) * cos(r * 6.0 * freqMul) * 0.02 * ampMul;
  if (shape == 14) return abs(sin(dir.x * 4.0 * freqMul)) * abs(cos(dir.y * 4.0 * freqMul)) * 0.03 * ampMul;
  if (shape == 15) return sin(lon * 3.0 * freqMul + lat * 2.0 * freqMul) * cos(lat * 4.0 * freqMul) * 0.025 * ampMul;
  if (shape == 16) return (sin(dir.x * 3.0 * freqMul) + sin(dir.y * 3.0 * freqMul) + sin(dir.z * 3.0 * freqMul)) * 0.012 * ampMul;
  if (shape == 17) return sin(lon * 6.0 * freqMul) * cos(dir.y * 4.0 * freqMul) * 0.025 * ampMul;
  if (shape == 18) return sin(dir.x * 2.0 * freqMul) * sin(dir.y * 2.0 * freqMul) * sin(dir.z * 2.0 * freqMul) * 0.03 * ampMul;
  if (shape == 19) return sin(lat * 4.0 * freqMul + dir.x * 3.0 * freqMul) * 0.022 * ampMul;
  return 0.0;
}
`;

const NOISE_GLSL = `
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

const VERTEX_SHADER = `
uniform float uTime;
uniform float uIntensity;
uniform float uAudioLevel;
uniform int uState;
uniform int uShapeA;
uniform int uShapeB;
uniform float uMorph;
uniform float uFreqMulA;
uniform float uAmpMulA;
uniform float uFreqMulB;
uniform float uAmpMulB;
${NOISE_GLSL}
${SHAPE_GLSL}
varying vec3 vWorldPos;
varying vec3 vViewDir;
varying float vDisplacement;
void main() {
  vec3 n = normalize(position);
  float noise1 = snoise(position * 0.8 + uTime * 0.15);
  float noiseDisp = noise1 * uIntensity * 0.5;
  float dispA = shapeDisp(uShapeA, n, uFreqMulA, uAmpMulA);
  float dispB = shapeDisp(uShapeB, n, uFreqMulB, uAmpMulB);
  float shapeDisp_ = mix(dispA, dispB, uMorph);

  // Audio-reactive displacement — state-specific
  float audioDisp = 0.0;
  if (uState == 1) {
    // LISTENING: inward contraction — facets pull toward center, reactive to mic input
    audioDisp = -uAudioLevel * 0.12 * (0.6 + noise1 * 0.4);
  } else if (uState == 2) {
    // SPEAKING: outward expansion + rippling facets, reactive to speech output
    float ripple = snoise(position * 2.0 + uTime * 3.0) * uAudioLevel * 0.15;
    audioDisp = uAudioLevel * 0.15 + ripple;
  }

  vec3 newPos = position + normal * (noiseDisp + shapeDisp_ + audioDisp);
  vec4 worldPos = modelMatrix * vec4(newPos, 1.0);
  vWorldPos = worldPos.xyz;
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  vDisplacement = noiseDisp + shapeDisp_ + audioDisp;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTime;
uniform float uAudioLevel;
uniform int uState;
varying vec3 vWorldPos;
varying vec3 vViewDir;
varying float vDisplacement;
void main() {
  // Flat shading — crystalline facets via face-normal derivatives
  vec3 dx = dFdx(vWorldPos);
  vec3 dy = dFdy(vWorldPos);
  vec3 faceNormal = normalize(cross(dx, dy));

  float fresnel = 1.0 - max(dot(faceNormal, vViewDir), 0.0);
  fresnel = pow(fresnel, 2.0);

  vec3 darkCore = vec3(0.01, 0.02, 0.04);
  vec3 edgeGlow = mix(uColorA, uColorB, 0.3) * fresnel * 2.5;

  float innerPulse = sin(uTime * 1.5) * 0.04 + 0.1;
  if (uState == 2) {
    // SPEAKING: color intensity fluctuates with audio output
    innerPulse *= (1.0 + uAudioLevel * 2.5);
  }

  vec3 finalColor = darkCore + edgeGlow + uColorA * innerPulse;
  finalColor += uColorA * abs(vDisplacement) * 1.5;

  if (uState == 2) {
    finalColor += uColorB * uAudioLevel * 0.6;
  }
  if (uState == 1) {
    finalColor += uColorB * uAudioLevel * 0.3;
  }

  float alpha = 0.3 + fresnel * 0.5;
  gl_FragColor = vec4(finalColor, alpha);
}
`;

export default function ThreeOrb({ status = 'Active', audioLevelRef, mood = 'neutral' }) {
  const mountRef = useRef(null);
  const statusRef = useRef(status);
  statusRef.current = status;
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const audioRef = audioLevelRef || { current: 0 };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
    camera.position.set(0, 0, 8);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    // === Core orb — faceted crystalline geometry (low-poly, flat-shaded) ===
    const orbGeo = new THREE.IcosahedronGeometry(0.6, 1);
    let shapeA = 0;
    let shapeB = Math.floor(Math.random() * NUM_SHAPES);
    let freqMulA = 1.0, ampMulA = 1.0;
    let freqMulB = 1.0, ampMulB = 1.0;
    let morphProgress = 0;
    let morphing = false;

    // === Environmental context for shape selection ===
    // Fetched once on mount; mood is read live via moodRef.
    let weather = 'clear';
    let timeOfDay = getTimeOfDay();
    fetchLagosWeather().then((w) => { weather = w; });

    // Track recently used shapes to avoid repetition (keeps the library cycling)
    const RECENT_LIMIT = 6;
    const recentShapes = [];

    const orbMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.06 },
        uAudioLevel: { value: 0 },
        uState: { value: 0 },
        uColorA: { value: new THREE.Vector3(...STATUS_PALETTES.Active.a) },
        uColorB: { value: new THREE.Vector3(...STATUS_PALETTES.Active.b) },
        uShapeA: { value: shapeA },
        uShapeB: { value: shapeB },
        uMorph: { value: 0 },
        uFreqMulA: { value: 1.0 },
        uAmpMulA: { value: 1.0 },
        uFreqMulB: { value: 1.0 },
        uAmpMulB: { value: 1.0 },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      extensions: { derivatives: true },
      // Slightly more translucent so the living nanobot core inside is visible
      opacity: 0.85,
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    scene.add(orb);

    // === Wireframe shell — crystalline facet frame ===
    const wireGeo = new THREE.IcosahedronGeometry(0.85, 2);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4, wireframe: true, transparent: true, opacity: 0.18,
    });
    const wireframe = new THREE.Mesh(wireGeo, wireMat);
    scene.add(wireframe);

    // === Particle cloud ===
    const PARTICLE_COUNT = 2000;
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const r = 2.5 + Math.random() * 4.0;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x06b6d4, size: 0.018, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // === 3D Rings ===
    const ringMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.003, 6, 128), ringMat(0x06b6d4, 0.25));
    ring1.rotation.x = Math.PI / 2.5;
    scene.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.002, 6, 128), ringMat(0x3b82f6, 0.15));
    ring2.rotation.x = Math.PI / 3;
    ring2.rotation.y = Math.PI / 4;
    scene.add(ring2);
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.0015, 6, 128), ringMat(0x06b6d4, 0.08));
    ring3.rotation.x = Math.PI / 2;
    ring3.rotation.z = Math.PI / 6;
    scene.add(ring3);

    // === Mouse / scroll / proximity reactivity ===
    const mouse = { x: 0, y: 0, tx: 0, ty: 0, prox: 0, tprox: 0 };
    const scrollY = { val: 0, target: 0 };
    const onMouseMove = (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5);
      const ny = (e.clientY / window.innerHeight - 0.5);
      mouse.tx = nx * 0.4;
      mouse.ty = ny * 0.4;
      const dist = Math.sqrt(nx * nx + ny * ny);
      mouse.tprox = Math.max(0, 1 - dist * 2.5);
    };
    const onScroll = () => { scrollY.target = window.scrollY * 0.0008; };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (e.touches[0]) onMouseMove({ clientX: e.touches[0].clientX, clientY: e.touches[0].clientY });
    });

    // === Ambient morphing — continuously drifts between shapes ===
    // Context-aware: time of day, Lagos weather, and conversational mood
    // influence which shape the orb drifts toward next.
    let morphStartTime = 0;
    let lastStatus = statusRef.current;
    let morphTimer = null;

    const triggerShapeshift = () => {
      // Pick next shape using environmental context (weather, time, mood)
      const context = { weather, timeOfDay, mood: moodRef.current };
      const next = pickNextShape(shapeB, context, recentShapes);

      // Track recently used shapes to avoid repetition
      recentShapes.push(next.shape);
      if (recentShapes.length > RECENT_LIMIT) recentShapes.shift();

      // Morph from current (B) to new shape — A becomes old B, B becomes new
      shapeA = shapeB;
      shapeB = next.shape;
      freqMulA = freqMulB;
      ampMulA = ampMulB;
      freqMulB = next.freqMul;
      ampMulB = next.ampMul;
      morphProgress = 0;
      morphing = true;
      morphStartTime = performance.now();
    };

    // === EXPLICIT AMBIENT MORPH — setInterval every 22s from mount ===
    // No dependency on user interaction or callback chains. Picks a new random
    // target geometry from the growing shape library and the animate loop
    // continuously lerps (via uMorph uniform) toward it every frame.
    // Visually confirmable: shape visibly changes at least once every 22s
    // without any tap or voice interaction.
    morphTimer = setInterval(triggerShapeshift, 22000);

    const onResize = () => {
      const nw = mount.clientWidth || window.innerWidth;
      const nh = mount.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    // === Color lerp accumulators ===
    const curA = new THREE.Vector3(...STATUS_PALETTES.Active.a);
    const curB = new THREE.Vector3(...STATUS_PALETTES.Active.b);
    let curIntensity = 0.06;
    let curAudioLevel = 0;

    // === Animation loop ===
    const clock = new THREE.Clock();
    let rafId;
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();

    const animate = () => {
      const t = clock.getElapsedTime();
      const now = performance.now();
      const palette = STATUS_PALETTES[statusRef.current] || STATUS_PALETTES.Active;

      // Trigger morph on status change
      if (statusRef.current !== lastStatus) {
        lastStatus = statusRef.current;
        triggerShapeshift();
      }

      // Smooth audio level
      const targetAudio = audioRef.current || 0;
      curAudioLevel += (targetAudio - curAudioLevel) * 0.15;

      // Lerp colors & intensity
      tmpA.set(...palette.a);
      tmpB.set(...palette.b);
      curA.lerp(tmpA, 0.03);
      curB.lerp(tmpB, 0.03);
      curIntensity += (palette.intensity - curIntensity) * 0.03;

      // Morph progress — faster during active states
      if (morphing) {
        const morphDur = 3500; // smooth, visible 3.5s transition — consistent across all states
        const elapsed = now - morphStartTime;
        morphProgress = Math.min(1, elapsed / morphDur);
        if (morphProgress >= 1) {
          morphing = false;
          morphProgress = 0;
          // Sync A to B — clean slate for next morph
          shapeA = shapeB;
          freqMulA = freqMulB;
          ampMulA = ampMulB;
          orbMat.uniforms.uShapeA.value = shapeA;
          orbMat.uniforms.uFreqMulA.value = freqMulA;
          orbMat.uniforms.uAmpMulA.value = ampMulA;
          orbMat.uniforms.uMorph.value = 0;
        } else {
          orbMat.uniforms.uMorph.value = morphProgress;
        }
      }
      orbMat.uniforms.uShapeA.value = shapeA;
      orbMat.uniforms.uShapeB.value = shapeB;
      orbMat.uniforms.uFreqMulA.value = freqMulA;
      orbMat.uniforms.uAmpMulA.value = ampMulA;
      orbMat.uniforms.uFreqMulB.value = freqMulB;
      orbMat.uniforms.uAmpMulB.value = ampMulB;
      orbMat.uniforms.uTime.value = t;
      orbMat.uniforms.uAudioLevel.value = curAudioLevel;
      orbMat.uniforms.uState.value = palette.state;
      orbMat.uniforms.uColorA.value.copy(curA);
      orbMat.uniforms.uColorB.value.copy(curB);

      // Mouse / scroll / proximity smoothing
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      mouse.prox += (mouse.tprox - mouse.prox) * 0.04;
      scrollY.val += (scrollY.target - scrollY.val) * 0.05;

      const proxBoost = mouse.prox * 0.12;
      orbMat.uniforms.uIntensity.value = curIntensity + proxBoost;

      // Orb rotation + parallax + device orientation (physical reactivity)
      // Device orientation adds a subtle tilt based on how the phone is held:
      //   gamma (left-right tilt) → yaw offset
      //   beta (front-back tilt)  → pitch offset
      const orient = getDeviceOrientation();
      const tiltY = orient?.gamma != null ? THREE.MathUtils.degToRad(orient.gamma) * 0.15 : 0;
      const tiltX = orient?.beta != null ? THREE.MathUtils.degToRad(orient.beta) * 0.1 : 0;
      orb.rotation.y = t * 0.08 + mouse.x * 0.6 + tiltY;
      orb.rotation.x = mouse.y * 0.6 + scrollY.val * 0.5 + tiltX;

      // State-specific breathing — idle=calm, listening=contract, speaking=expand
      const breathSpeed = palette.breathSpeed || 0.8;
      let orbScale = 1 + Math.sin(t * breathSpeed) * 0.025 + Math.sin(t * breathSpeed * 2) * 0.008;
      if (palette.state === 1) orbScale -= curAudioLevel * 0.06;   // Listening: contract inward
      if (palette.state === 2) orbScale += curAudioLevel * 0.10;   // Speaking: expand outward
      orb.scale.setScalar(orbScale);
      orb.position.y = Math.sin(t * 0.5) * 0.08 + Math.sin(t * 0.3) * 0.04;
      orb.position.x = Math.sin(t * 0.4) * 0.04;

      // Wireframe — contracts during listening, expands during speaking
      let wireScale = orbScale;
      if (palette.state === 1) wireScale *= (1 - curAudioLevel * 0.08);
      if (palette.state === 2) wireScale *= (1 + curAudioLevel * 0.12);
      wireframe.rotation.y = -t * 0.04;
      wireframe.rotation.x = t * 0.02 + scrollY.val * 0.3;
      wireframe.scale.setScalar(wireScale);
      wireframe.position.copy(orb.position);

      // Particle cloud
      particles.rotation.y = t * 0.03;
      particles.rotation.x = Math.sin(t * 0.08) * 0.15;
      particles.scale.setScalar(1.0 + Math.sin(t * 0.5) * 0.03);
      if (palette.state === 2) {
        particleMat.opacity = 0.4 + curAudioLevel * 0.3;
        particleMat.size = 0.018 + curAudioLevel * 0.012;
      } else {
        particleMat.opacity += (0.4 - particleMat.opacity) * 0.05;
        particleMat.size += (0.018 - particleMat.size) * 0.05;
      }

      // Rings
      ring1.rotation.z = t * 0.15;
      ring2.rotation.z = -t * 0.1;
      ring3.rotation.y = t * 0.08;
      ring3.rotation.x = Math.PI / 2 + Math.sin(t * 0.1) * 0.1;

      // Particle color follows status
      particleMat.color.lerp(new THREE.Color(palette.a[0], palette.a[1], palette.a[2]), 0.03);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(morphTimer);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      orbGeo.dispose();
      orbMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      ring1.geometry.dispose(); ring1.material.dispose();
      ring2.geometry.dispose(); ring2.material.dispose();
      ring3.geometry.dispose(); ring3.material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full" />;
}
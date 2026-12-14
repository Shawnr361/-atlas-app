import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { BUILDERS, VIZ_PARTICLE_COLORS, getVizGroupTransform, animateVizElement } from '@/lib/vizBuilders';
import { buildSimulation, animateSimElement, getSimGroupTransform } from '@/lib/simEngine';
import { generateSwarmTargetsAsync, generateSwarmTargets } from '@/lib/swarmSilhouette';
import { matchReferenceSilhouette } from '@/lib/silhouetteLibrary';
import { RENDERER_CONFIG, CAMERA_CONFIG, applyRendererQuality, getParticleTexture } from '@/lib/renderQuality';
import { buildLivingCore, animateLivingCore, nextGenome } from '@/lib/livingNanobots';

const CYAN = 0x06b6d4;

export default function OrbVisualizer({ vizType, simParams, responseText, onError, onSimDebug, orbState }) {
  const mountRef = useRef(null);
  // Thinking and speaking raise the swarm's energy without rebuilding the scene
  const energyRef = useRef(0);
  energyRef.current = orbState === 'speaking' ? 1 : orbState === 'processing' ? 0.65 : orbState === 'listening' ? 0.35 : 0.1;
  const [swarmData, setSwarmData] = useState(null);
  const [generating, setGenerating] = useState(false);

  const isSim = typeof vizType === 'string' && vizType.startsWith('sim:');
  const simName = isSim ? vizType.slice(4) : null;
  const needsAsyncSwarm = isSim && simName === 'swarm-morph' && (!simParams || !simParams.swarm);
  const swarmSubject = needsAsyncSwarm ? simParams.subject : null;

  // === Async swarm generation — LLM-driven universal pipeline ===
  useEffect(() => {
    if (!swarmSubject) {
      // A shape that was still being worked out when the view changed must not leave
      // the "Composing form" spinner behind.
      setGenerating(false);
      setSwarmData(simParams?.swarm || null);
      // Debug: if simParams has a pre-built swarm, report it
      if (onSimDebug && simParams?.swarm) {
        onSimDebug({
          silhouetteFound: true,
          swarmGenerated: true,
          swarmParticleCount: simParams.swarm.particleCount,
        });
      }
      return;
    }
    setSwarmData(null);
    setGenerating(true);

    // Debug: report async generation started
    if (onSimDebug) {
      onSimDebug({ silhouetteFound: null, swarmGenerated: null });
    }

    let cancelled = false;

    // Check reference silhouette library FIRST (before async LLM call)
    const refSpec = matchReferenceSilhouette(swarmSubject, simParams.query);
    if (onSimDebug) onSimDebug({ silhouetteFound: !!refSpec });

    generateSwarmTargetsAsync(swarmSubject, simParams.query)
      .then(swarm => {
        if (!cancelled) {
          setSwarmData(swarm);
          setGenerating(false);
          if (onSimDebug) {
            onSimDebug({
              swarmGenerated: true,
              swarmParticleCount: swarm?.particleCount || 0,
            });
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          const fallback = generateSwarmTargets(swarmSubject, simParams.query);
          setSwarmData(fallback);
          setGenerating(false);
          if (onSimDebug) {
            onSimDebug({
              swarmGenerated: true,
              swarmParticleCount: fallback?.particleCount || 0,
              note: 'Used fallback (not reference silhouette)',
            });
          }
        }
      });
    return () => { cancelled = true; };
  }, [swarmSubject]);

  // === Scene building ===
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !vizType) return;
    if (needsAsyncSwarm && !swarmData) return;

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(CAMERA_CONFIG.fov, w / h, CAMERA_CONFIG.near, CAMERA_CONFIG.far);
    camera.position.set(...CAMERA_CONFIG.position);

    const renderer = new THREE.WebGLRenderer(RENDERER_CONFIG);
    renderer.setSize(w, h);
    applyRendererQuality(renderer);
    mount.appendChild(renderer.domElement);

    let vizGroup;

    // Merge swarm data into params if available
    let effectiveParams = simParams || {};
    if (isSim && simName === 'swarm-morph' && swarmData) {
      effectiveParams = { ...simParams, swarm: swarmData };
    }

    if (isSim) {
      try {
        vizGroup = buildSimulation(simName, effectiveParams);
        if (onSimDebug) onSimDebug({ sceneBuilt: true });
      } catch (e) {
        const errMsg = `Simulation "${simName}" failed: ${e?.message || e}`;
        if (onError) onError(errMsg);
        if (onSimDebug) onSimDebug({ sceneBuilt: false, note: `Build error: ${e?.message || e}` });
        vizGroup = BUILDERS.expressive();
      }
    } else {
      const builder = BUILDERS[vizType] || BUILDERS.expressive;
      try {
        vizGroup = builder(responseText);
      } catch (e) {
        const errMsg = `Builder for "${vizType}" failed: ${e?.message || e}`;
        if (onError) onError(errMsg);
        try {
          vizGroup = BUILDERS.expressive();
        } catch (e2) {
          vizGroup = new THREE.Group();
        }
      }
    }
    // Scale viz content so it reads clearly without spilling across the screen
    vizGroup.scale.setScalar(1.05);

    scene.add(vizGroup);

    // === Living nanobot core — always present at the orb's center ===
    // This gives ATLAS life: breathing, flowing, pulsing nanobots that
    // persist across all visualization states.
    // Every render gets a new nanobot genome; ones shown with a reply count
    // toward the swarm's growth.
    const livingCore = buildLivingCore(nextGenome({ record: !!responseText }));
    livingCore.scale.setScalar(0.7); // kept tighter so the swarm doesn't scatter across the screen
    scene.add(livingCore);

    // No 3D text caption — the cinematic subtitle (ProgressiveText in PersistentOrb)
    // is the single text output path. Adding 3D text here would duplicate it.

    // A second ambient cloud is left out: the core orb already has one, and two
    // clouds read as two nanobot engines fighting for the same space.
    if (false && !isSim) {
      const PARTICLE_COUNT = 300;
      const positions = new Float32Array(PARTICLE_COUNT * 3);
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const r = 1.0 + Math.random() * 1.5;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const particleColor = VIZ_PARTICLE_COLORS[vizType] || CYAN;
      const pMat = new THREE.PointsMaterial({
        color: particleColor, size: 0.025, transparent: true, opacity: 0.35,
        blending: THREE.AdditiveBlending, depthWrite: false,
        map: getParticleTexture(), alphaTest: 0.001,
      });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);
      scene.userData.ambientParticles = particles;
    }

    // Mouse + touch reactivity — nanobots respond to user interaction
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const pointer = { x: 0, y: 0, active: false, force: 0 };
    const onMouseMove = (e) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 0.3;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 0.3;
    };
    const onTouchStart = (e) => {
      if (e.touches.length > 0) {
        pointer.x = (e.touches[0].clientX / window.innerWidth - 0.5) * 2;
        pointer.y = -(e.touches[0].clientY / window.innerHeight - 0.5) * 2;
        pointer.active = true;
        pointer.force = 1;
      }
    };
    const onTouchMove = (e) => {
      if (e.touches.length > 0) {
        pointer.x = (e.touches[0].clientX / window.innerWidth - 0.5) * 2;
        pointer.y = -(e.touches[0].clientY / window.innerHeight - 0.5) * 2;
        pointer.active = true;
        pointer.force = 1;
      }
    };
    const onTouchEnd = () => {
      pointer.active = false;
    };
    const onMouseDown = (e) => {
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = -(e.clientY / window.innerHeight - 0.5) * 2;
      pointer.active = true;
      pointer.force = 1;
    };
    const onMouseUp = () => {
      pointer.active = false;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    const onResize = () => {
      const nw = mount.clientWidth || window.innerWidth;
      const nh = mount.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let lastTime = 0;
    let rafId;

    let animFrameCount = 0;
    const animate = () => {
      const t = clock.getElapsedTime();
      const dt = Math.min(0.05, t - lastTime);
      lastTime = t;
      animFrameCount++;
      // Report animation running after first few frames
      if (onSimDebug && isSim && animFrameCount === 3) {
        onSimDebug({ animating: true });
      }

      // Group entry animation — fills the screen prominently
      const entry = Math.min(1, t / 0.8);
      const eased = 1 - Math.pow(1 - entry, 3);
      vizGroup.scale.setScalar(eased * 1.05);

      // === Living core — always animating, giving the orb life ===
      animateLivingCore(livingCore, t, dt, pointer, energyRef.current);

      // Mouse smoothing
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      // Group transform
      let xf;
      if (isSim) {
        const rotSpeed = vizGroup.userData?.rotationSpeed || 0.3;
        xf = getSimGroupTransform(simName, t, mouse, rotSpeed);
      } else {
        xf = getVizGroupTransform(vizType, t, mouse);
      }
      vizGroup.rotation.y = xf.rotY;
      vizGroup.rotation.x = xf.rotX;
      vizGroup.position.y = xf.posY;

      // Pointer force decay
      if (!pointer.active) {
        pointer.force *= 0.92;
      }

      // Per-element animations
      vizGroup.children.forEach((child) => {
        if (isSim) {
          animateSimElement(child, child.userData, t, dt);
          // === Touch interactivity — particles repel from pointer position ===
          if (child.geometry && child.geometry.attributes.position && pointer.force > 0.01) {
            const posAttr = child.geometry.attributes.position;
            const arr = posAttr.array;
            const count = posAttr.count;
            const px = pointer.x * 1.5;
            const py = pointer.y * 1.5;
            const radius = 0.6;
            const strength = 0.04 * pointer.force;
            for (let i = 0; i < count; i++) {
              const i3 = i * 3;
              const dx = arr[i3] - px;
              const dy = arr[i3 + 1] - py;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist < radius && dist > 0.001) {
                const push = (1 - dist / radius) * strength;
                arr[i3] += (dx / dist) * push;
                arr[i3 + 1] += (dy / dist) * push;
              }
            }
            posAttr.needsUpdate = true;
          }
        } else {
          animateVizElement(child, child.userData, t);
        }
      });

      // Ambient particle cloud
      if (scene.userData.ambientParticles) {
        scene.userData.ambientParticles.rotation.y = t * 0.03;
        scene.userData.ambientParticles.rotation.x = Math.sin(t * 0.08) * 0.1;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('resize', onResize);
      if (livingCore) {
        livingCore.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (obj.material.map) obj.material.map.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
      }
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (obj.material.map) obj.material.map.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [vizType, simParams, responseText, swarmData, needsAsyncSwarm]);

  if (!vizType) return null;

  return (
    <>
      <div ref={mountRef} className="fixed inset-0 z-[10] pointer-events-none" />
      <AnimatePresence>
        {generating && needsAsyncSwarm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[11] flex items-center justify-center pointer-events-none"
          >
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-2 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
              <span className="text-[10px] font-mono text-cyan-400/60 tracking-[0.3em] uppercase">
                Composing form
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
import * as THREE from 'three';

/**
 * Shared render quality settings for the ATLAS nanobot engine.
 * Centralized so all 3D builders use the same high-quality config.
 */

// === Soft circular particle texture ===
// Generates a radial-gradient sprite so Points particles look like
// soft glowing orbs instead of hard squares.
let _particleTexture = null;

export function getParticleTexture() {
  if (_particleTexture) return _particleTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0.0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.2, 'rgba(255,255,255,0.85)');
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.3)');
  gradient.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  _particleTexture = new THREE.CanvasTexture(canvas);
  _particleTexture.minFilter = THREE.LinearFilter;
  _particleTexture.magFilter = THREE.LinearFilter;
  _particleTexture.needsUpdate = true;
  return _particleTexture;
}

// === Renderer quality config ===
export const RENDERER_CONFIG = {
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  stencil: false,
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.15,
  outputColorSpace: THREE.SRGBColorSpace,
  pixelRatioCap: 2.5,
};

// === Geometry detail levels ===
export const GEO_DETAIL = {
  sphere: 24,    // was 12
  ring: 64,      // was 32
  particleSize: 0.04,  // was 0.035 — slightly larger for visibility
  particleOpacity: 0.9, // was 0.85
};

// === Camera config ===
export const CAMERA_CONFIG = {
  fov: 50,
  near: 0.05,
  far: 100,
  position: [0, 0, 3.2],  // level with the orb's centre, so the nanobot core sits inside the orb
};

// === Apply renderer quality settings ===
export function applyRendererQuality(renderer) {
  renderer.toneMapping = RENDERER_CONFIG.toneMapping;
  renderer.toneMappingExposure = RENDERER_CONFIG.toneMappingExposure;
  renderer.outputColorSpace = RENDERER_CONFIG.outputColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDERER_CONFIG.pixelRatioCap));
  return renderer;
}

// === Create high-quality particle material ===
export function createParticleMaterial(opts = {}) {
  return new THREE.PointsMaterial({
    size: opts.size || GEO_DETAIL.particleSize,
    vertexColors: opts.vertexColors !== false,
    transparent: true,
    opacity: opts.opacity || GEO_DETAIL.particleOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
    map: getParticleTexture(),
    alphaTest: 0.001,
  });
}
/**
 * Detects camera-related intent from user text.
 * Returns { action: 'open_camera' } or null.
 */
export function detectCameraIntent(text) {
  if (!text || typeof text !== 'string') return null;
  const q = text.toLowerCase();

  // Camera action — user explicitly wants to use the camera
  if (/\b(use|open|launch|start|activate|turn on|access|enable)\b.*\b(camera)\b/.test(q)) {
    return { action: 'open_camera' };
  }

  // Camera + identification intent
  if (/\b(camera)\b.*\b(identify|recognize|scan|see|detect|look|find)\b/.test(q)) {
    return { action: 'open_camera' };
  }

  // Identify/scan objects — implies camera use
  if (/\b(identify|recognize|scan)\b.*\b(objects?|things?|environment|surroundings?|around)\b/.test(q)) {
    return { action: 'open_camera' };
  }

  // Take a photo/picture — implies camera
  if (/\b(take a (photo|picture|shot))\b/.test(q)) {
    return { action: 'open_camera' };
  }

  // Look around / see what's around — implies camera
  if (/\b(look around|see what.?s around|what.?s around me|what.?s in front of (you|me))\b/.test(q)) {
    return { action: 'open_camera' };
  }

  return null;
}
/**
 * Anti-repetition tracker for visualizations.
 * Tracks the last N visuals used and biases toward variety.
 */
const history = [];
const MAX_HISTORY = 6;

/**
 * Given a desired visual type, returns it or a visually distinct alternative
 * if it was used recently. Pushes the chosen type to history.
 */
export function pickVisual(baseType) {
  let chosen = baseType;

  if (history.includes(baseType)) {
    const alternatives = getAlternatives(baseType);
    const fresh = alternatives.filter((a) => !history.includes(a));
    if (fresh.length > 0) {
      chosen = fresh[Math.floor(Math.random() * fresh.length)];
    } else if (alternatives.length > 0) {
      // All alternatives used recently — pick the least recently used
      for (const alt of alternatives) {
        const lastUsed = history.lastIndexOf(alt);
        const baseLastUsed = history.lastIndexOf(baseType);
        if (lastUsed < baseLastUsed) {
          chosen = alt;
          break;
        }
      }
    }
  }

  history.push(chosen);
  if (history.length > MAX_HISTORY) history.shift();
  console.log('[vizHistory] Visual selected:', chosen, '| recent:', [...history]);
  return chosen;
}

/**
 * Returns visually similar alternatives within the same category.
 * Used when the base type was used recently — picks a sibling instead.
 */
function getAlternatives(vizType) {
  const categories = {
    abstract: ['expressive', 'nebula', 'spiral', 'bloom', 'constellation', 'aurora', 'pulse-grid', 'tunnel'],
    geometric: ['crystal', 'fractal', 'mandala', 'wireframe', 'lissajous', 'fibonacci', 'perlin'],
    data: ['bar', 'line', 'pie', 'radar', 'gauge', 'scatter', 'donut', 'timeline', 'network'],
    contextual: ['weather-sun', 'weather-cloud', 'weather-rain', 'weather-storm', 'compass'],
    flow: ['flow', 'branch', 'mindmap', 'orbital', 'helix', 'neural', 'vortex', 'wave', 'shield'],
  };

  for (const cat of Object.values(categories)) {
    if (cat.includes(vizType)) {
      return cat.filter((v) => v !== vizType);
    }
  }
  return ['expressive', 'nebula', 'spiral', 'bloom', 'constellation'];
}

export function getHistory() {
  return [...history];
}

export function clearHistory() {
  history.length = 0;
}
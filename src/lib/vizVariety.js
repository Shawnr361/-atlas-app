const POOL = ['expressive', 'mindmap', 'orbital', 'helix', 'vortex', 'neural', 'wave', 'crystal', 'wireframe'];
let recentlyUsed = [];

export function pickVariedVizType(classifiedType) {
  if (classifiedType !== 'expressive') return classifiedType;
  const options = POOL.filter(t => !recentlyUsed.includes(t));
  const pool = options.length > 0 ? options : POOL;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  recentlyUsed.push(picked);
  if (recentlyUsed.length > 3) recentlyUsed.shift();
  return picked;
}
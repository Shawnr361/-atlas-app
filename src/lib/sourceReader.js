/**
 * Source File Reader — gives ATLAS the ability to read her own actual
 * source code, not just descriptions. Uses Vite's import.meta.glob to
 * load raw file contents at build time, with lazy loading so files are
 * only fetched when requested.
 *
 * This is what makes ATLAS's self-edit genuine: she reads the real code,
 * generates a real diff against it, and asks for approval before applying.
 */

const sourceFiles = import.meta.glob('/src/**/*.{js,jsx,ts,tsx}', { query: '?raw', import: 'default' });

/**
 * Get the raw content of a source file by path.
 * @param {string} path — e.g. 'src/lib/taskExecutor.js'
 * @returns {Promise<string|null>} — the file content, or null if not found
 */
export async function getSourceFile(path) {
  let normalizedPath = path.startsWith('/') ? path : '/' + path;
  if (!normalizedPath.startsWith('/src/')) {
    return null;
  }
  const loader = sourceFiles[normalizedPath];
  if (!loader) return null;
  try {
    const mod = await loader();
    return typeof mod === 'string' ? mod : (mod?.default || null);
  } catch (e) {
    return null;
  }
}

/**
 * Get a list of all available source file paths.
 * @returns {string[]}
 */
export function getSourceFilePaths() {
  return Object.keys(sourceFiles).map(p => p.replace(/^\//, ''));
}
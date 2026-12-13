// Adds the owner's airlock token to every call this app makes to its own /api backend,
// so each endpoint can refuse strangers without every caller having to remember the header.
const TOKEN_KEY = 'atlas_gate_token';

if (typeof window !== 'undefined' && !window.__atlasFetchPatched) {
  const original = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const sameOriginApi = url.startsWith('/api/') || url.startsWith(window.location.origin + '/api/');
      const token = localStorage.getItem(TOKEN_KEY);
      if (sameOriginApi && token) {
        const headers = new Headers(init.headers || (typeof input !== 'string' && input.headers) || {});
        if (!headers.has('x-atlas-token')) headers.set('x-atlas-token', token);
        init = { ...init, headers };
      }
    } catch {}
    return original(input, init);
  };
  window.__atlasFetchPatched = true;
}

export const getGateToken = () => localStorage.getItem(TOKEN_KEY) || '';

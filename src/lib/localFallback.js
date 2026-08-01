import {
  localSimpleResponse as atlasLocalSimpleResponse,
  localAsyncSimpleResponse as atlasLocalAsyncSimpleResponse,
  localLLMResponse as atlasLocalLLMResponse,
  localInternetResponse as atlasLocalInternetResponse,
  needsInternetSearch as atlasNeedsInternetSearch,
} from '@/lib/atlasBrain';

/**
 * Local fallback responses when the server is unreachable.
 * These are used in PersistentOrb when API calls fail.
 */

export const localResponses = {
  self_edit: 'I hit a limitation but can\'t reach the server to propose a fix right now. Can you try again in a moment?',
  module_architect: 'I can\'t architect new modules without server access. Try again when you\'re back online.',
  apply_module: 'I can\'t apply modules without reaching the server. Check your connection and try again.',
  code_edit: 'I can\'t generate code edits without server access. Try again when connected.',
  codebase_fix: 'I can\'t analyze your codebase without server access right now. Try again later.',
  research: 'I can\'t research new information offline. Try again when you\'re connected.',
  net_recon: 'Network reconnaissance requires server access. Check your connection.',
  scan_codebase: 'I can\'t scan your codebase without server access. Try again when connected.',
  github_fetch: 'I can\'t fetch GitHub data without server access. Try again when connected.',
};

export async function withFallback(action, request, fallback = null) {
  try {
    const endpoint = action.startsWith('net') || action.startsWith('scan') || action.includes('fetch') ? 'tools' : 'atlas';
    const res = await fetch(`/api/${endpoint}?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return await res.json();
  } catch (e) {
    return { success: false, error: fallback || localResponses[action] || 'Server unreachable.' };
  }
}

export const localSimpleResponse = atlasLocalSimpleResponse;
export const localAsyncSimpleResponse = atlasLocalAsyncSimpleResponse;
export const localLLMResponse = atlasLocalLLMResponse;
export const localInternetResponse = atlasLocalInternetResponse;
export const needsInternetSearch = atlasNeedsInternetSearch;

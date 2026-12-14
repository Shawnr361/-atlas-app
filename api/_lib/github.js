// api/_lib/github.js — shared GitHub REST helper for ATLAS's backend functions.
// Requires GITHUB_TOKEN (a fine-grained PAT with contents:write + pull-requests:write
// on the target repo) and GITHUB_REPO ("owner/repo") set as Vercel env vars.

const API = 'https://api.github.com';

const repoSlug = () => process.env.GITHUB_REPO;
const token = () => process.env.GITHUB_TOKEN;
const defaultBranch = () => process.env.GITHUB_BRANCH || 'main';

export function isConfigured() {
  return !!(token() && repoSlug());
}

function headers() {
  return {
    Authorization: `Bearer ${token()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export async function ghFetch(path, opts = {}) {
  const res = await fetch(`${API}/repos/${repoSlug()}${path}`, {
    ...opts,
    headers: { ...headers(), ...(opts.headers || {}) },
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) {
    const msg = data && typeof data === 'object' ? (data.message || JSON.stringify(data)) : String(data);
    const err = new Error(`GitHub API ${res.status}: ${msg}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function getFileContent(path, ref) {
  const data = await ghFetch(`/contents/${encodeURI(path)}?ref=${ref || defaultBranch()}`);
  if (Array.isArray(data)) throw new Error(`${path} is a directory, not a file.`);
  return { content: Buffer.from(data.content, data.encoding || 'base64').toString('utf-8'), sha: data.sha };
}

export async function getReadme(ref) {
  const data = await ghFetch(`/readme?ref=${ref || defaultBranch()}`);
  return Buffer.from(data.content, 'base64').toString('utf-8');
}

export async function createBranch(newBranch, fromBranch) {
  const base = fromBranch || defaultBranch();
  const baseRef = await ghFetch(`/git/ref/heads/${base}`);
  const sha = baseRef.object.sha;
  try {
    return await ghFetch('/git/refs', {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${newBranch}`, sha }),
    });
  } catch (e) {
    if (e.status === 422) return baseRef; // branch already exists — fine, reuse it
    throw e;
  }
}

export async function putFile(path, content, message, branch) {
  let sha;
  try {
    const existing = await getFileContent(path, branch);
    sha = existing.sha;
  } catch {
    // file doesn't exist yet on this branch — creating new, no sha needed
  }
  return ghFetch(`/contents/${encodeURI(path)}`, {
    method: 'PUT',
    body: JSON.stringify({
      message,
      content: Buffer.from(content, 'utf-8').toString('base64'),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });
}

export async function openPR(branch, base, title, body) {
  return ghFetch('/pulls', {
    method: 'POST',
    body: JSON.stringify({ title, head: branch, base: base || defaultBranch(), body }),
  });
}

export async function getPR(number) {
  return ghFetch(`/pulls/${number}`);
}

// Vercel posts a commit status named "Vercel" once it has built a commit.
export async function getVercelBuildState(sha) {
  const combined = await ghFetch(`/commits/${sha}/status`);
  const st = (combined.statuses || []).find((s) => /vercel/i.test(s.context || ''));
  return st ? st.state : 'pending'; // success | failure | error | pending
}

export async function mergePR(number, title) {
  return ghFetch(`/pulls/${number}/merge`, {
    method: 'PUT',
    body: JSON.stringify({ merge_method: 'squash', commit_title: title }),
  });
}

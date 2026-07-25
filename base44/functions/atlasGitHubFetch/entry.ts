import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS GitHub Fetch Tool — Fetches real data from GitHub repositories.
 *
 * Uses the shared GitHub OAuth connector (repo scope) to read repos,
 * files, code, commits, and more. ATLAS uses this when the user asks
 * her to look at, read, or search GitHub repositories.
 *
 * Modes:
 *   - list_repos    → list the authenticated user's repositories
 *   - get_repo      → get info about a specific repo
 *   - list_contents → list files/folders in a repo path
 *   - get_file      → read a specific file's content
 *   - get_readme    → fetch a repo's README
 *   - search_code   → search code across GitHub
 *   - search_repos → search for repositories
 *   - list_commits  → list recent commits on a repo
 *   - auto          → LLM parses the natural-language message and picks a mode
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const mode = body.mode || 'auto';
    const message = body.message || '';

    // Get the GitHub OAuth token
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('github');
    if (!accessToken) {
      return Response.json({ error: 'GitHub connector not authorized' }, { status: 403 });
    }

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ATLAS-GitHub-Tool',
    };

    // === AUTO MODE — use LLM to parse the user's message into a structured action ===
    let action = {
      mode: mode !== 'auto' ? mode : null,
      repo_owner: body.repo_owner || '',
      repo_name: body.repo_name || '',
      file_path: body.file_path || '',
      query: body.query || '',
    };

    if (mode === 'auto') {
      const parseResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: `Parse this user request into a GitHub API action. 

Available modes:
- list_repos: list the user's own repositories
- get_repo: get info about a specific repo (needs repo_owner + repo_name)
- list_contents: list files in a repo path (needs repo_owner + repo_name, optional file_path)
- get_file: read a specific file (needs repo_owner + repo_name + file_path)
- get_readme: fetch a repo's README (needs repo_owner + repo_name)
- search_code: search code across all GitHub (needs query)
- search_repos: search for repositories (needs query)
- list_commits: list recent commits (needs repo_owner + repo_name)

User request: "${message}"

Return JSON with: mode, repo_owner, repo_name, file_path, query. Only include fields that are relevant. Use empty strings for fields that don't apply.`,
        response_json_schema: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['list_repos', 'get_repo', 'list_contents', 'get_file', 'get_readme', 'search_code', 'search_repos', 'list_commits'] },
            repo_owner: { type: 'string' },
            repo_name: { type: 'string' },
            file_path: { type: 'string' },
            query: { type: 'string' },
          },
          required: ['mode'],
        },
      });

      const parsed = typeof parseResult === 'string' ? JSON.parse(parseResult) : parseResult;
      if (parsed?.mode) {
        action = { ...action, ...parsed };
      }
    }

    if (!action.mode) {
      return Response.json({ error: 'Could not determine GitHub action from request' }, { status: 400 });
    }

    // === Execute the GitHub API call ===
    let apiUrl = '';
    let resultData = null;
    let summary = '';

    switch (action.mode) {
      case 'list_repos': {
        apiUrl = 'https://api.github.com/user/repos?sort=updated&per_page=30';
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        resultData = data;
        const repos = data.map((r) => ({ name: r.name, full_name: r.full_name, description: r.description, language: r.language, stars: r.stargazers_count, url: r.html_url, updated: r.updated_at }));
        summary = `Found ${repos.length} repositories.\n\n${repos.slice(0, 20).map((r) => `• ${r.full_name}${r.language ? ` [${r.language}]` : ''} — ⭐${r.stars}\n  ${r.description || 'No description'}\n  ${r.url}`).join('\n\n')}`;
        break;
      }

      case 'get_repo': {
        if (!action.repo_owner || !action.repo_name) return Response.json({ error: 'Need repo_owner and repo_name' }, { status: 400 });
        apiUrl = `https://api.github.com/repos/${action.repo_owner}/${action.repo_name}`;
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        resultData = data;
        summary = `Repository: ${data.full_name}\nDescription: ${data.description || 'None'}\nLanguage: ${data.language || 'N/A'}\nStars: ${data.stargazers_count} · Forks: ${data.forks_count} · Open Issues: ${data.open_issues_count}\nDefault Branch: ${data.default_branch}\nCreated: ${data.created_at}\nLast Push: ${data.pushed_at}\nURL: ${data.html_url}`;
        break;
      }

      case 'list_contents': {
        if (!action.repo_owner || !action.repo_name) return Response.json({ error: 'Need repo_owner and repo_name' }, { status: 400 });
        const path = action.file_path ? `/${action.file_path}` : '';
        apiUrl = `https://api.github.com/repos/${action.repo_owner}/${action.repo_name}/contents${path}`;
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        resultData = data;
        const items = Array.isArray(data) ? data : [data];
        const listing = items.map((f) => `• ${f.type === 'dir' ? '📁' : '📄'} ${f.name}${f.type === 'file' ? ` (${f.size} bytes)` : ''}`).join('\n');
        summary = `Contents of ${action.repo_owner}/${action.repo_name}${action.file_path ? `/${action.file_path}` : ''}:\n\n${listing}`;
        break;
      }

      case 'get_file': {
        if (!action.repo_owner || !action.repo_name || !action.file_path) return Response.json({ error: 'Need repo_owner, repo_name, and file_path' }, { status: 400 });
        apiUrl = `https://api.github.com/repos/${action.repo_owner}/${action.repo_name}/contents/${action.file_path}`;
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        let fileContent = '';
        if (data.encoding === 'base64' && data.content) {
          try {
            fileContent = atob(data.content.replace(/\n/g, ''));
          } catch (_e) {
            fileContent = '[Could not decode file content]';
          }
        }
        resultData = { name: data.name, path: data.path, size: data.size, content: fileContent };
        summary = `File: ${data.path} (${data.size} bytes)\n\n${fileContent}`;
        break;
      }

      case 'get_readme': {
        if (!action.repo_owner || !action.repo_name) return Response.json({ error: 'Need repo_owner and repo_name' }, { status: 400 });
        apiUrl = `https://api.github.com/repos/${action.repo_owner}/${action.repo_name}/readme`;
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        let readmeContent = '';
        if (data.encoding === 'base64' && data.content) {
          try {
            readmeContent = atob(data.content.replace(/\n/g, ''));
          } catch (_e) {
            readmeContent = '[Could not decode README content]';
          }
        }
        resultData = { name: data.name, content: readmeContent };
        summary = `README for ${action.repo_owner}/${action.repo_name}:\n\n${readmeContent}`;
        break;
      }

      case 'search_code': {
        if (!action.query) return Response.json({ error: 'Need search query' }, { status: 400 });
        apiUrl = `https://api.github.com/search/code?q=${encodeURIComponent(action.query)}&per_page=10`;
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        resultData = data;
        const results = (data.items || []).map((r) => `• ${r.repository.full_name} — ${r.path}\n  ${r.html_url}`).join('\n\n');
        summary = `Found ${data.total_count} code results for "${action.query}".\n\n${results}`;
        break;
      }

      case 'search_repos': {
        if (!action.query) return Response.json({ error: 'Need search query' }, { status: 400 });
        apiUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(action.query)}&sort=stars&per_page=10`;
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        resultData = data;
        const results = (data.items || []).map((r) => `• ${r.full_name} [${r.language || 'N/A'}] — ⭐${r.stargazers_count}\n  ${r.description || 'No description'}\n  ${r.html_url}`).join('\n\n');
        summary = `Found ${data.total_count} repositories for "${action.query}".\n\n${results}`;
        break;
      }

      case 'list_commits': {
        if (!action.repo_owner || !action.repo_name) return Response.json({ error: 'Need repo_owner and repo_name' }, { status: 400 });
        apiUrl = `https://api.github.com/repos/${action.repo_owner}/${action.repo_name}/commits?per_page=10`;
        const res = await fetch(apiUrl, { headers });
        const data = await res.json();
        if (!res.ok) return Response.json({ error: data.message || 'GitHub API error', status: res.status }, { status: 502 });
        resultData = data;
        const commits = (data || []).map((c) => `• ${c.sha?.substring(0, 7)} — ${c.commit?.message?.split('\n')[0] || 'No message'}\n  by ${c.commit?.author?.name || 'Unknown'} on ${c.commit?.author?.date || ''}`).join('\n\n');
        summary = `Recent commits in ${action.repo_owner}/${action.repo_name}:\n\n${commits}`;
        break;
      }

      default:
        return Response.json({ error: `Unknown mode: ${action.mode}` }, { status: 400 });
    }

    // Log the fetch to AuditLog
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'github_fetch',
      category: 'Tool',
      description: `ATLAS fetched ${action.mode} from GitHub${action.repo_owner ? ` (${action.repo_owner}/${action.repo_name})` : ''}`,
      brain: 'ATLAS',
      details: JSON.stringify({ mode: action.mode, repo_owner: action.repo_owner, repo_name: action.repo_name, file_path: action.file_path, query: action.query }),
      approved: true,
      risk_level: 'Low',
    }).catch(() => {});

    return Response.json({
      success: true,
      mode: action.mode,
      response: summary,
      raw_data: resultData,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS APPLY MODULE — Writes approved module code to the codebase via GitHub.
 *
 * After the user approves a module proposal (via InstallationApprovalBox),
 * this function:
 *   1. Fetches the ModuleInstallation record with the generated source code
 *   2. Commits the source code to the target file in the atlas-self repo
 *   3. Marks the module as Active
 *   4. Returns the GitHub commit URL
 *
 * The code is LIVE immediately after the commit — the 2-way repo sync pulls
 * it into the running app.
 */

const REPO_OWNER = 'Shawnr361';
const REPO_NAME = 'atlas-self';
const BRANCH = 'main';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { module_id } = body;

    if (!module_id) {
      return Response.json({ error: 'Missing module_id' }, { status: 400 });
    }

    const srv = base44.asServiceRole;

    // Fetch the module
    const mod = await srv.entities.ModuleInstallation.get(module_id);
    if (!mod) {
      return Response.json({ error: 'Module not found' }, { status: 404 });
    }

    // Already applied?
    if (mod.status === 'Active' && mod.commit_url) {
      return Response.json({
        success: true,
        commit_url: mod.commit_url,
        file_path: mod.target_file,
        already_applied: true,
      });
    }

    // Validate we have code to write
    if (!mod.source_code || !mod.target_file) {
      return Response.json({ error: 'Module has no source code or target file' }, { status: 400 });
    }

    const filePath = mod.target_file.replace(/^\//, '');

    // Get the GitHub OAuth token
    const { accessToken } = await srv.connectors.getConnection('github');

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'ATLAS-Module-Architect',
    };

    // Check if the file already exists (need its SHA to update)
    const getUrl = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${encodeURIComponent(filePath)}?ref=${BRANCH}`;
    const getRes = await fetch(getUrl, { headers });
    let sha;

    if (getRes.ok) {
      try {
        const fileData = await getRes.json();
        sha = fileData.sha;
      } catch (_e) { /* file might not exist yet */ }
    }

    // Encode the source code as base64
    const encoder = new TextEncoder();
    const bytes = encoder.encode(mod.source_code);
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const content = btoa(binary);

    // Build the commit message
    const commitMessage = `feat(atlas): Install module "${mod.name}"\n\n${mod.description || ''}\n\nInstalled by ATLAS Module Architect after user approval.\nModule ID: ${module_id}\nApproved by: ${user.id}`;

    // Commit the file via GitHub Contents API
    const putBody = {
      message: commitMessage,
      content,
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    };
    const putRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${encodeURIComponent(filePath)}`,
      { method: 'PUT', headers, body: JSON.stringify(putBody) },
    );

    const commitText = await putRes.text();
    let commitData;
    try { commitData = JSON.parse(commitText); } catch (_e) {
      return Response.json({
        error: 'GitHub returned a non-JSON response',
        status: putRes.status,
        body_preview: commitText.slice(0, 300),
      }, { status: 502 });
    }

    if (!putRes.ok) {
      return Response.json({
        error: commitData.message || 'GitHub commit failed',
        github_status: putRes.status,
      }, { status: 502 });
    }

    const commitUrl = commitData.commit?.html_url || '';
    const commitSha = commitData.commit?.sha || '';

    // Mark the module as Active with the commit metadata
    await srv.entities.ModuleInstallation.update(module_id, {
      status: 'Active',
      install_progress: 100,
      commit_url: commitUrl,
    });

    // Log the success
    await srv.entities.AuditLog.create({
      action: `Module installed: ${mod.name}`,
      category: 'Evolution',
      description: `Module Architect committed ${filePath} to ${REPO_OWNER}/${REPO_NAME}. Commit: ${commitUrl}`,
      brain: 'Module Architect',
      details: JSON.stringify({
        module_id: module_id,
        commit_sha: commitSha,
        commit_url: commitUrl,
        file_path: filePath,
        repo: `${REPO_OWNER}/${REPO_NAME}`,
        branch: BRANCH,
      }),
      approved: true,
      risk_level: 'Low',
    });

    return Response.json({
      success: true,
      commit_url: commitUrl,
      commit_sha: commitSha,
      file_path: filePath,
      repo: `${REPO_OWNER}/${REPO_NAME}`,
      branch: BRANCH,
      message: `Module "${mod.name}" installed and committed to GitHub.`,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
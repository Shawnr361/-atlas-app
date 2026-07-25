import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * THE GENESIS ENGINE — ATLAS's autonomous code-writing tool.
 *
 * Unlike any other AI coding assistant, ATLAS writes her own source code
 * directly to a GitHub repository she owns — after the user explicitly
 * approves a proposal. No human copy-pastes. No IDE plugin. No middleman.
 *
 * Flow:
 *   1. User approves a code proposal (via CodeApprovalBox)
 *   2. atlasApplyCodeEdit saves it as "Approved"
 *   3. THIS function reads the approved proposal and commits the full
 *      file content to the atlas-self repo using the GitHub Contents API
 *   4. Proposal is marked "Applied" with the commit URL
 *
 * STANDING RULE: This function ONLY processes proposals with status
 * "Approved" — it never writes code that hasn't been explicitly approved.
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
    const proposalId = body.proposal_id;
    const targetFile = body.target_file || '';
    const proposedCode = body.proposed_code || '';

    if (!proposalId) {
      return Response.json({ error: 'Missing proposal_id' }, { status: 400 });
    }

    // Fetch the proposal
    const proposal = await base44.asServiceRole.entities.EvolutionProposal.get(proposalId);
    if (!proposal) {
      return Response.json({ error: 'Proposal not found' }, { status: 404 });
    }

    // CRITICAL: Only write code that has been explicitly approved
    if (proposal.status !== 'Approved' && proposal.status !== 'Applied') {
      return Response.json({
        error: `Proposal must be Approved before Genesis can write. Current status: ${proposal.status}`,
      }, { status: 400 });
    }

    // Resolve the target file path
    const filePath = (proposal.benchmark_before || targetFile || '').replace(/^\//, '');
    const proposedSnippet = proposal.proposed_implementation || proposedCode || '';
    const existingSnippet = proposal.existing_implementation || '';

    if (!filePath || !proposedSnippet) {
      return Response.json({ error: 'Missing target file or proposed code content' }, { status: 400 });
    }

    // Already applied? Return the existing commit info
    if (proposal.status === 'Applied' && proposal.test_results) {
      try {
        const prev = JSON.parse(proposal.test_results);
        if (prev.commit_url) {
          return Response.json({
            success: true,
            commit_url: prev.commit_url,
            commit_sha: prev.commit_sha,
            file_path: prev.file_path || filePath,
            repo: prev.repo || `${REPO_OWNER}/${REPO_NAME}`,
            already_applied: true,
          });
        }
      } catch (_e) { /* fall through and re-commit */ }
    }

    // Get the GitHub OAuth token
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('github');

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'ATLAS-Genesis-Engine',
    };

    // Check if the file already exists in the repo (need its SHA to update)
    const getUrl = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${encodeURIComponent(filePath)}?ref=${BRANCH}`;
    const getRes = await fetch(getUrl, { headers });
    let sha;
    let currentFileContent = '';

    if (getRes.ok) {
      const getText = await getRes.text();
      try {
        const fileData = JSON.parse(getText);
        sha = fileData.sha;
        // Decode the current file content from base64
        if (fileData.content) {
          const cleaned = fileData.content.replace(/\n/g, '');
          currentFileContent = atob(cleaned);
        }
      } catch (_e) { /* file might not exist yet */ }
    }

    // Build the FULL file content to commit:
    // If the file exists and we have the existing code snippet, replace it
    // with the proposed snippet inside the full file. This ensures we commit
    // the COMPLETE file — not just a fragment — which is critical for 2-way
    // repo sync to work without destroying source code.
    let fullFileContent;

    if (currentFileContent && existingSnippet && currentFileContent.includes(existingSnippet)) {
      // Replace the existing code block with the proposed code block
      fullFileContent = currentFileContent.replace(existingSnippet, proposedSnippet);
    } else if (currentFileContent && !existingSnippet) {
      // File exists but no existing code to replace — append the proposed code
      fullFileContent = currentFileContent + '\n' + proposedSnippet;
    } else {
      // New file (doesn't exist yet) or existing snippet not found — use
      // proposed code as the full file content
      fullFileContent = proposedSnippet;
    }

    // Encode the full file content as base64
    const encoder = new TextEncoder();
    const bytes = encoder.encode(fullFileContent);
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const content = btoa(binary);

    // Build the commit message
    const commitTitle = proposal.title || 'Self-evolution';
    const commitBody = [
      proposal.description || '',
      '',
      `Committed by ATLAS Genesis Engine after user approval.`,
      `Proposal ID: ${proposalId}`,
      `Approved by: ${user.id}`,
      `Category: ${proposal.category || 'Code'}`,
    ].join('\n').trim();
    const commitMessage = `feat(atlas): ${commitTitle}\n\n${commitBody}`;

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
      // Log the failure
      await base44.asServiceRole.entities.AuditLog.create({
        action: 'genesis_write_failed',
        category: 'Evolution',
        description: `Genesis Engine failed to commit ${filePath}: ${commitData.message || 'Unknown error'}`,
        brain: 'ATLAS',
        details: JSON.stringify({
          proposal_id: proposalId,
          target_file: filePath,
          github_error: commitData.message,
        }),
        approved: true,
        risk_level: 'Medium',
      });

      return Response.json({
        error: commitData.message || 'GitHub commit failed',
        github_status: putRes.status,
      }, { status: 502 });
    }

    const commitUrl = commitData.commit?.html_url || '';
    const commitSha = commitData.commit?.sha || '';

    // Mark the proposal as Applied with the commit metadata
    await base44.asServiceRole.entities.EvolutionProposal.update(proposalId, {
      status: 'Applied',
      test_results: JSON.stringify({
        genesis_committed: true,
        committed_at: new Date().toISOString(),
        commit_url: commitUrl,
        commit_sha: commitSha,
        file_path: filePath,
        repo: `${REPO_OWNER}/${REPO_NAME}`,
        branch: BRANCH,
        committed_by: 'atlas_genesis_engine',
      }),
    });

    // Log the success to AuditLog
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'genesis_write_success',
      category: 'Evolution',
      description: `Genesis Engine committed ${filePath} to ${REPO_OWNER}/${REPO_NAME}`,
      brain: 'ATLAS',
      details: JSON.stringify({
        proposal_id: proposalId,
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
      message: `ATLAS committed ${filePath} to ${REPO_OWNER}/${REPO_NAME}`,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
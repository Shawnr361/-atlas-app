import { llmJSON } from './_lib/llm.js';
import { createBranch, putFile, openPR, isConfigured, getFileContent } from './_lib/github.js';

const REPO_HINTS = `This is a Vite + React app. Common relevant files:
src/lib/atlasBrain.js (LLM call + system prompt), src/lib/toolEngine.js (tool routing),
src/lib/hackingTools.js (recon tools), src/lib/conscienceEngine.js (approval rules),
src/lib/applyApproved.js (apply pipeline), src/components/atlas/PersistentOrb.jsx (main chat UI),
src/components/atlas/SettingsPanel.jsx (settings UI).`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });

  const body = req.body || {};
  const queryAction = typeof req.query?.action === 'string' ? req.query.action : null;
  const action = queryAction || body.action;
  const { action: _ignoredAction, ...payload } = body;

  try {
    switch (action) {
      case 'self-edit':
        return await handleSelfEdit(payload, res);
      case 'module-architect':
        return await handleModuleArchitect(payload, res);
      case 'apply-module':
        return await handleApplyModule(payload, res);
      case 'apply-code-edit':
        return await handleApplyCodeEdit(payload, res);
      case 'code-edit':
        return await handleCodeEdit(payload, res);
      case 'codebase-fix':
        return await handleCodebaseFix(payload, res);
      case 'save-code-proposal':
        return await handleSaveCodeProposal(payload, res);
      case 'genesis-write':
        return await handleGenesisWrite(payload, res);
      default:
        return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

async function handleSelfEdit(payload, res) {
  const { limitation, user_input, failed_response } = payload;
  const proposal = await llmJSON([
    {
      role: 'system',
      content: `You are ATLAS reflecting on a limitation you just hit. Propose ONE concrete self-edit to fix it. Respond ONLY as JSON: {"target_file":"src/...","title":"...","description":"...","expected_benefit":"...","risk_assessment":"...","category":"..."}`,
    },
    { role: 'user', content: `Limitation: ${limitation}\nUser said: ${user_input}\nWhat I said back (that fell short): ${failed_response || ''}` },
  ]);
  return res.status(200).json({ success: true, proposal: { id: `prop_${Date.now()}`, ...proposal } });
}

async function handleModuleArchitect(payload, res) {
  const { capability_gap, user_request } = payload;
  const design = await llmJSON(
    [
      {
        role: 'system',
        content: `You are ATLAS's module architect. Design ONE new self-contained JS module under src/lib/ to fill a capability gap in a Vite + React app. Respond ONLY as JSON: {"name":"...","type":"engine|tool|integration","file_path":"src/lib/....js","source_code":"<full file contents>","description":"...","expected_benefit":"..."}`,
      },
      { role: 'user', content: `Capability gap: ${capability_gap}\nContext: ${user_request || ''}` },
    ],
    { max_tokens: 4096 }
  );
  return res.status(200).json({
    success: true,
    module: { id: `mod_${Date.now()}`, ...design },
    research: [],
  });
}

async function handleApplyModule(payload, res) {
  if (!isConfigured()) {
    return res.status(200).json({ success: false, error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server.' });
  }
  const { id, file_path, source_code, name } = payload;
  if (!file_path || !source_code) {
    return res.status(200).json({ success: false, error: 'file_path and source_code are required.' });
  }
  const branch = `atlas/module-${id || Date.now()}`;
  await createBranch(branch);
  await putFile(file_path, source_code, `ATLAS: add module ${name || file_path}`, branch);
  const pr = await openPR(branch, undefined, `ATLAS: new module ${name || file_path}`, 'New module proposed and approved by ATLAS in-app.');
  return res.status(200).json({ success: true, commit_url: pr.html_url, branch });
}

async function handleApplyCodeEdit(payload, res) {
  const { proposal_id, target_file, proposed_code } = payload;
  if (!target_file || !proposed_code) {
    return res.status(200).json({ success: false, error: 'target_file and proposed_code are required.' });
  }
  return res.status(200).json({ success: true, proposal_id: proposal_id || null, target_file, validated: true });
}

async function handleCodeEdit(payload, res) {
  const { mode, user_request, target_file, file_contents } = payload;

  if (mode === 'select') {
    const picked = await llmJSON([
      {
        role: 'system',
        content: `You are ATLAS's self-editing planner. Given a change request, pick ONE most likely source file path to edit. ${REPO_HINTS}\nRespond ONLY as JSON: {"target_file":"src/...","title":"...","description":"...","expected_benefit":"...","risk_assessment":"...","category":"..."}`,
      },
      { role: 'user', content: user_request || '' },
    ]);
    return res.status(200).json({ success: true, ...picked });
  }

  if (mode === 'diff') {
    if (!file_contents) {
      return res.status(200).json({ success: false, error: 'file_contents is required for diff mode.' });
    }
    const result = await llmJSON(
      [
        {
          role: 'system',
          content: `You are ATLAS's self-editing engine. You get the FULL current contents of ${target_file} and a change request. Return the COMPLETE new file contents with the change applied — the whole file, not a snippet or diff notation. Respond ONLY as JSON: {"proposed_code":"<full new file contents>","summary":"<1-2 sentence summary>"}`,
        },
        {
          role: 'user',
          content: `Change request: ${user_request}\n\nCurrent contents of ${target_file}:\n\`\`\`\n${file_contents}\n\`\`\``,
        },
      ],
      { max_tokens: 4096 }
    );
    return res.status(200).json({
      success: true,
      target_file,
      proposed_code: result.proposed_code,
      summary: result.summary,
    });
  }

  return res.status(200).json({ success: false, error: `Unknown mode: ${mode}` });
}

async function handleCodebaseFix(payload, res) {
  const { issue } = payload;
  if (!issue) return res.status(200).json({ success: false, error: 'issue is required.' });

  let fileContents = '';
  if (issue.file && isConfigured()) {
    try { fileContents = (await getFileContent(issue.file)).content; } catch {}
  }

  const fix = await llmJSON(
    [
      {
        role: 'system',
        content: `You are ATLAS fixing a flagged codebase issue. Return the COMPLETE fixed file contents (or a minimal safe fix if the source wasn't available). Respond ONLY as JSON: {"proposed_code":"<full file>","title":"...","description":"...","expected_benefit":"...","risk_assessment":"..."}`,
      },
      {
        role: 'user',
        content: `Issue: ${JSON.stringify(issue)}\n\nCurrent file (if available):\n${fileContents || '(not available — infer a minimal safe fix from the issue description alone)'}`,
      },
    ],
    { max_tokens: 4096 }
  );

  return res.status(200).json({ success: true, target_file: issue.file, existing_implementation: fileContents, ...fix });
}

async function handleSaveCodeProposal(payload, res) {
  const { code } = payload;
  if (!code) return res.status(200).json({ success: false, error: 'code is required.' });
  return res.status(200).json({ success: true, id: `prop_${Date.now()}`, ...payload });
}

async function handleGenesisWrite(payload, res) {
  if (!isConfigured()) {
    return res.status(200).json({
      success: false,
      error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server. Add them in Vercel → Project → Settings → Environment Variables.',
    });
  }
  const { proposal_id, target_file, proposed_code } = payload;
  if (!target_file || !proposed_code) {
    return res.status(200).json({ success: false, error: 'target_file and proposed_code are required.' });
  }
  const branch = `atlas/${proposal_id || Date.now()}`;
  await createBranch(branch);
  await putFile(target_file, proposed_code, `ATLAS: update ${target_file}`, branch);
  const pr = await openPR(
    branch,
    undefined,
    `ATLAS: ${target_file}`,
    `Proposed and approved by ATLAS in-app.\nProposal ID: ${proposal_id || 'n/a'}\n\nMerge this PR to make the change live.`
  );
  return res.status(200).json({ success: true, commit_url: pr.html_url, branch, pr_number: pr.number });
}

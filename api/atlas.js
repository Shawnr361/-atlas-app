import { requireOwner } from './_lib/gate.js';
import { llmJSON } from './_lib/llm.js';
import { createBranch, putFile, openPR, isConfigured, getFileContent, getPR, getVercelBuildState, mergePR } from './_lib/github.js';

const REPO_HINTS = `This is a Vite + React app. Common relevant files:
src/lib/atlasBrain.js (LLM call + system prompt), src/lib/toolEngine.js (tool routing),
src/lib/hackingTools.js (recon tools), src/lib/conscienceEngine.js (approval rules),
src/lib/applyApproved.js (apply pipeline), src/components/atlas/PersistentOrb.jsx (main chat UI),
src/components/atlas/SettingsPanel.jsx (settings UI).`;

// The AI rewrites whole files, and a free model's answer is capped, so a big file
// would come back cut off. Refuse instead of committing broken code.
const MAX_REWRITE_CHARS = 14000;

function safePath(p) {
  return typeof p === 'string' && /^(src|api)\/[\w./-]+\.(js|jsx|ts|tsx|css|json)$/.test(p) && !p.includes('..');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  if (!requireOwner(req, res)) return;
  
  const { action, ...payload } = req.body || {};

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
      case 'ship':
        return await handleShip(payload, res);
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
      content: `You are ATLAS reflecting on a limitation you just hit. Propose ONE concrete self-edit to fix it. Respond ONLY as JSON: {"target_file":"src/...","title":"...","description":"what to change and why","expected_benefit":"...","risk_assessment":"...","category":"Bug fix|Capability|Performance|UI"}`,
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
        content: `You are ATLAS's module architect. Design ONE new self-contained JS module under src/lib/ to fill a capability gap in a Vite + React app. Respond ONLY as JSON: {"name":"...","type":"module","file_path":"src/lib/...js","description":"...","source_code":"full file contents"}`,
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
  if (!safePath(file_path)) return res.status(200).json({ success: false, error: `I can only write files under src/ or api/, not ${file_path}.` });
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
  const { mode, user_request, target_file, file_contents, file_paths } = payload;

  if (mode === 'select') {
    const picked = await llmJSON([
      {
        role: 'system',
        content: `You are ATLAS's self-editing planner. Given a change request, pick ONE most likely source file path to edit. Prefer small, focused files: you rewrite the whole file, so very large files such as src/components/atlas/PersistentOrb.jsx and src/lib/taskExecutor.js cannot be changed. ${REPO_HINTS}\nRespond ONLY as JSON: {"target_file":"src/...","title":"...","description":"...","expected_benefit":"...","risk_assessment":"...","category":"Bug fix|Capability|Performance|UI"}`,
      },
      {
        role: 'user',
        content: `${user_request || ''}${Array.isArray(file_paths) && file_paths.length ? `\n\nPick only from these real files:\n${file_paths.slice(0, 400).join('\n')}` : ''}`,
      },
    ]);
    if (Array.isArray(file_paths) && file_paths.length && !file_paths.includes(picked.target_file)) {
      return res.status(200).json({ success: false, error: `I picked ${picked.target_file}, but that file doesn't exist in my code.` });
    }
    return res.status(200).json({ success: true, ...picked });
  }

  if (mode === 'diff') {
    if (!file_contents) {
      return res.status(200).json({ success: false, error: 'file_contents is required for diff mode.' });
    }
    if (file_contents.length > MAX_REWRITE_CHARS) {
      return res.status(200).json({
        success: false,
        error: `${target_file} is too big (${file_contents.split('\n').length} lines) for me to rewrite safely in one go. It needs splitting into smaller files first.`,
      });
    }
    const result = await llmJSON(
      [
        {
          role: 'system',
          content: `You are ATLAS's self-editing engine. You get the FULL current contents of ${target_file} and a change request. Return the COMPLETE new file contents with the change applied. Keep every part of the file you are not changing exactly as it is. Respond ONLY as JSON: {"proposed_code":"full new file contents","summary":"one or two plain sentences"}`,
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
        content: `You are ATLAS fixing a flagged codebase issue. Return the COMPLETE fixed file contents (or a minimal safe fix if the source wasn't available). Respond ONLY as JSON: {"proposed_code":"full new file contents","summary":"one or two plain sentences"}`,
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
  if (!safePath(target_file)) return res.status(200).json({ success: false, error: `I can only write files under src/ or api/, not ${target_file}.` });
  if (proposed_code.length < 20) return res.status(200).json({ success: false, error: 'The proposed code is empty, so I did not commit it.' });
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

// Puts an approved ATLAS change live: only once Vercel has built the change's
// branch without errors, and only for pull requests ATLAS itself opened.
async function handleShip(payload, res) {
  if (!isConfigured()) {
    return res.status(200).json({ success: false, state: 'not_configured', error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server.' });
  }
  const number = parseInt(payload.pr_number, 10);
  if (!number) return res.status(200).json({ success: false, error: 'pr_number is required.' });

  const pr = await getPR(number);
  if (!String(pr.head?.ref || '').startsWith('atlas/')) {
    return res.status(200).json({ success: false, state: 'refused', error: 'I only put live the changes I made myself.' });
  }
  if (pr.merged) return res.status(200).json({ success: true, state: 'live', pr_url: pr.html_url });
  if (pr.state !== 'open') return res.status(200).json({ success: false, state: 'closed', error: 'That change was closed on GitHub, so I left it.' });

  const build = await getVercelBuildState(pr.head.sha);
  if (build === 'pending') return res.status(200).json({ success: true, state: 'building' });
  if (build !== 'success') {
    return res.status(200).json({
      success: false,
      state: 'build_failed',
      pr_url: pr.html_url,
      error: 'The test build of this change failed, so I did not put it live. The live site is unchanged.',
    });
  }
  if (pr.mergeable === false) {
    return res.status(200).json({ success: false, state: 'conflict', pr_url: pr.html_url, error: 'This change clashes with a newer change, so I did not put it live.' });
  }
  if (pr.mergeable == null) return res.status(200).json({ success: true, state: 'building' }); // GitHub still checking

  await mergePR(number, `ATLAS: ${pr.title.replace(/^ATLAS:\s*/, '')} (#${number})`);
  return res.status(200).json({ success: true, state: 'live', pr_url: pr.html_url });
}

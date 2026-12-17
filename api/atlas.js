import { requireOwner } from './_lib/gate.js';
import { llmJSON } from './_lib/llm.js';
import { createBranch, putFile, openPR, isConfigured, getFileContent, getPR, getVercelBuildState, mergePR, ghFetch } from './_lib/github.js';

const REPO_HINTS = `This is a Vite + React app. Common relevant files:
src/lib/atlasBrain.js (LLM call + system prompt), src/lib/toolEngine.js (tool routing),
src/lib/hackingTools.js (recon tools), src/lib/conscienceEngine.js (approval rules),
src/lib/applyApproved.js (apply pipeline), src/components/atlas/PersistentOrb.jsx (main chat UI),
src/components/atlas/SettingsPanel.jsx (settings UI), src/components/atlas/NavBar.jsx (side menu and the phone tab bar at the bottom of the screen).`;


// Applies small find/replace edits to a file. Each "find" must match exactly one
// place (exactly, or line by line ignoring indentation). Returns {code, errors}.
export function applyEdits(source, edits) {
  let code = source;
  const errors = [];
  (Array.isArray(edits) ? edits : []).forEach((e, i) => {
    const find = typeof e?.find === 'string' ? e.find : '';
    const replace = typeof e?.replace === 'string' ? e.replace : '';
    if (!find.trim()) { errors.push(`edit ${i + 1} had nothing to find`); return; }
    const first = code.indexOf(find);
    if (first !== -1) {
      if (code.indexOf(find, first + 1) !== -1) { errors.push(`edit ${i + 1} matched more than one place`); return; }
      code = code.slice(0, first) + replace + code.slice(first + find.length);
      return;
    }
    // Looser match: same lines, ignoring leading/trailing spaces.
    const lines = code.split('\n');
    const want = find.split('\n').map((l) => l.trim()).filter((l, j, a) => !(l === '' && (j === 0 || j === a.length - 1)));
    if (!want.length) { errors.push(`edit ${i + 1} had nothing to find`); return; }
    const hits = [];
    for (let k = 0; k + want.length <= lines.length; k++) {
      let ok = true;
      for (let m = 0; m < want.length; m++) if (lines[k + m].trim() !== want[m]) { ok = false; break; }
      if (ok) hits.push(k);
    }
    if (hits.length !== 1) { errors.push(`edit ${i + 1} ${hits.length ? 'matched more than one place' : 'did not match the file'}`); return; }
    const indent = (lines[hits[0]].match(/^\s*/) || [''])[0];
    const replLines = replace.split('\n');
    const baseIndent = (replLines.find((l) => l.trim()) || '').match(/^\s*/)[0];
    const fixed = baseIndent ? replLines : replLines.map((l) => (l.trim() ? indent + l : l));
    lines.splice(hits[0], want.length, ...fixed);
    code = lines.join('\n');
  });
  return { code, errors };
}

const MAX_EDIT_FILE_CHARS = 250000;

// Asks the model for small find/replace edits instead of a whole new file, so
// big files can be changed too and nothing gets cut off.
async function proposeEdits(targetFile, fileContents, request) {
  if (fileContents.length > MAX_EDIT_FILE_CHARS) {
    return { success: false, error: `${targetFile} is too big for me to change safely.` };
  }
  const ask = async (extra) => llmJSON(
    [
      {
        role: 'system',
        content: `You are ATLAS's self-editing engine. You get the current contents of ${targetFile} and a change request. Make the change with as few, small edits as possible. Each "find" must be text copied exactly from the file (a few whole lines, enough to be unique), and "replace" is what goes in its place. Do not rewrite the whole file. Keep the code valid. Respond ONLY as JSON: {"edits":[{"find":"...","replace":"..."}],"summary":"one or two plain sentences"}`,
      },
      {
        role: 'user',
        content: `Change request: ${request}\n\nCurrent contents of ${targetFile}:\n\`\`\`\n${fileContents}\n\`\`\`${extra || ''}`,
      },
    ],
    // Cap each model round-trip so a fix (propose + one retry) can't sit at the
    // 60s serverless timeout and leave the app hanging on "Generating fix...".
    { max_tokens: 4096, budgetMs: 22000 }
  );
  let result = await ask();
  let applied = applyEdits(fileContents, result.edits);
  if (applied.errors.length || applied.code === fileContents) {
    const why = applied.errors.length ? applied.errors.join('; ') : 'the edits changed nothing';
    result = await ask(`\n\nYour last answer could not be applied (${why}). Copy each "find" exactly from the file above and try again.`);
    applied = applyEdits(fileContents, result.edits);
  }
  if (applied.errors.length) return { success: false, error: `I couldn't line my change up with the real code (${applied.errors.join('; ')}).` };
  if (applied.code === fileContents) return { success: false, error: 'My change came out empty, so there was nothing to approve.' };
  return { success: true, proposed_code: applied.code, summary: result.summary || '', edit_count: (result.edits || []).length };
}

function safePath(p) {
  return typeof p === 'string' && /^(src|api)\/[\w./-]+\.(js|jsx|ts|tsx|css|json)$/.test(p) && !p.includes('..');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  if (!requireOwner(req, res)) return;
  
  const { action, ...payload } = req.body || {};
  // Log each result (never the code or secrets) so failed approvals show in Vercel's logs.
  const json = res.json.bind(res);
  res.json = (body) => {
    if (body && body.success === false) console.warn(`[atlas] ${action}: ${String(body.error || body.state || 'failed').slice(0, 300)}`);
    else console.log(`[atlas] ${action}: ok`);
    return json(body);
  };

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
      case 'changelog':
        return await handleChangelog(payload, res);
      default:
        return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (e) {
    console.error(`[atlas] ${action} failed:`, e?.message || e);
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

// Applying an approved code change must actually write it. This used to be a
// no-op that returned success without committing, so the app would tell Tee the
// change was live when nothing had been written. Now it does the real write
// (same path as genesis-write) and reports exactly what changed, or that nothing did.
async function handleApplyCodeEdit(payload, res) {
  return handleGenesisWrite(payload, res);
}

async function handleCodeEdit(payload, res) {
  const { mode, user_request, target_file, file_contents, file_paths } = payload;

  if (mode === 'select') {
    const picked = await llmJSON([
      {
        role: 'system',
        content: `You are ATLAS's self-editing planner. Given a change request, pick ONE most likely source file path to edit. Pick the file that really holds the code to change. ${REPO_HINTS}\nRespond ONLY as JSON: {"target_file":"src/...","title":"...","description":"...","expected_benefit":"...","risk_assessment":"...","category":"Bug fix|Capability|Performance|UI"}`,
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
      return res.status(200).json({ success: false, error: `I couldn't read ${target_file || 'that file'}, so I can't propose a real change.` });
    }
    const out = await proposeEdits(target_file, file_contents, user_request);
    if (!out.success) return res.status(200).json(out);
    return res.status(200).json({ success: true, target_file, existing_code: file_contents, ...out });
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

  if (!fileContents) {
    return res.status(200).json({ success: false, error: `I couldn't read ${issue.file || 'that file'}, so I won't guess at a fix.` });
  }
  const fix = await proposeEdits(issue.file, fileContents, `Fix this issue: ${issue.description || ''}. Suggested fix: ${issue.fix || ''}`);
  if (!fix.success) return res.status(200).json(fix);

  return res.status(200).json({ success: true, target_file: issue.file, existing_code: fileContents, existing_implementation: fileContents, ...fix });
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

  // Check my own work: if the proposed code is the same as what's already live,
  // there's nothing to change, so say so plainly instead of claiming a fix.
  const norm = (s) => s.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n+$/, '');
  try {
    const live = await getFileContent(target_file);
    if (norm(live.content) === norm(proposed_code)) {
      return res.status(200).json({
        success: false,
        state: 'no_change',
        target_file,
        error: `The code I was about to write to ${target_file} is identical to what's already there, so there's nothing to change. I didn't commit anything, and this isn't fixed.`,
      });
    }
  } catch {
    // Couldn't read the live file (new file, or read failed) — go ahead and write.
  }

  const branch = `atlas/${proposal_id || Date.now()}`;
  await createBranch(branch);
  const put = await putFile(target_file, proposed_code, `ATLAS: update ${target_file}`, branch);

  // Read back exactly what the commit changed, so I report real file/line counts
  // and never claim a change that didn't land.
  let changed = null;
  try {
    const sha = put?.commit?.sha;
    if (sha) {
      const c = await ghFetch(`/commits/${sha}`);
      changed = {
        files: (c.files || []).map((f) => ({ file: f.filename, additions: f.additions, deletions: f.deletions, status: f.status })),
        additions: c.stats?.additions ?? null,
        deletions: c.stats?.deletions ?? null,
      };
    }
  } catch {
    // Stats read failed — the commit still happened; just don't report counts.
  }

  const pr = await openPR(
    branch,
    undefined,
    `ATLAS: ${target_file}`,
    `Proposed and approved by ATLAS in-app.\nProposal ID: ${proposal_id || 'n/a'}\n\nMerge this PR to make the change live.`
  );
  return res.status(200).json({ success: true, state: 'committed', commit_url: pr.html_url, branch, pr_number: pr.number, target_file, changed });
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


// Changelog: every change ATLAS wrote to its own code. Each one is a pull request
// on an atlas/<proposal_id> branch; once its test build passes, ATLAS merges it.
// Returns the GitHub pull request, the commit that went live and Vercel's build.
async function handleChangelog(payload, res) {
  if (!isConfigured()) return res.json({ success: false, error: 'GitHub is not connected yet.' });
  const repo = process.env.GITHUB_REPO;
  const prs = await ghFetch('/pulls?state=all&per_page=100&sort=created&direction=desc');
  const mine = (Array.isArray(prs) ? prs : []).filter((p) => /^atlas\//.test(p.head?.ref || '') || /^ATLAS:/.test(p.title || ''));
  const entries = await Promise.all(mine.slice(0, 40).map(async (p) => {
    const merged = !!p.merged_at;
    const sha = merged ? p.merge_commit_sha : p.head?.sha;
    let build = null;
    if (sha) {
      try {
        const st = await ghFetch(`/commits/${sha}/status`);
        const v = (st.statuses || []).find((x) => /vercel/i.test(x.context || ''));
        if (v) build = { state: v.state, url: v.target_url || null, at: v.updated_at || null };
      } catch {}
    }
    const proposalId = (String(p.body || '').match(/Proposal ID:\s*([\w-]+)/) || [])[1] || (p.head?.ref || '').replace(/^atlas\//, '') || null;
    return {
      number: p.number,
      title: String(p.title || '').replace(/^ATLAS:\s*/, ''),
      file: String(p.title || '').replace(/^ATLAS:\s*/, ''),
      state: merged ? 'live' : p.state === 'open' ? 'waiting' : 'closed',
      created_at: p.created_at,
      merged_at: p.merged_at,
      pr_url: p.html_url,
      commit_sha: sha || null,
      commit_url: sha ? `https://github.com/${repo}/commit/${sha}` : null,
      files_url: `${p.html_url}/files`,
      build,
      proposal_id: proposalId,
    };
  }));
  return res.json({ success: true, repo: `https://github.com/${repo}`, entries });
}

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS Code Edit — two-phase code change engine that reads REAL source
 * file content and generates genuine diffs against actual code.
 *
 * Phase 1 (mode: 'select'): Determines which file to modify based on the
 *   user request. Returns the target file path + metadata (title, description,
 *   expected_benefit, risk_assessment). Does NOT generate a diff yet.
 *
 * Phase 2 (mode: 'diff'): Receives the ACTUAL file content (read by the
 *   frontend via Vite's import.meta.glob) and generates a real diff —
 *   existing_code is a verbatim copy from the source, proposed_code is the
 *   modified version. Stores as EvolutionProposal + logs to AuditLog.
 *
 * STANDING RULE: Source code edits ALWAYS require user approval. This function
 * never applies changes — it only proposes them. The frontend enforces approval
 * via the CodeApprovalBox before any change is marked as "Applied".
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const userRequest = body.user_request || '';
    const mode = body.mode || 'select';
    const targetFile = body.target_file || '';
    const fileContents = body.file_contents || '';

    if (!userRequest) {
      return Response.json({ error: 'Missing user_request' }, { status: 400 });
    }

    const q = userRequest.toLowerCase();

    // Known source file structure with descriptions — used for file selection
    const knownFiles = {
      'src/components/atlas/PersistentOrb.jsx': 'Main conversation pipeline — voice input, task routing, response display, all interaction logic.',
      'src/lib/taskExecutor.js': 'Task classification and execution — detects task types and dispatches to handlers. Add new task types or modify detection rules here.',
      'src/lib/localFallback.js': 'LLM response generation — simple responses, internet search, and LLM fallback pipeline.',
      'src/lib/toolEngine.js': 'Tool creation and execution — math, data queries, web research tools.',
      'src/lib/learningEngine.js': 'Mistake learning — detects user corrections and pipeline mistakes.',
      'src/lib/nanotechEngine.js': '3D nanobot visualization — analyzes response text and selects 3D render type.',
      'src/lib/biEngine.js': 'Business intelligence queries — analyzes BusinessData, generates predictions.',
      'src/lib/vizDetector.js': 'Visualization selection — picks the right 3D render for a response.',
      'src/lib/simEngine.js': 'Simulation intent detection — identifies physics/data simulation requests.',
      'src/lib/limitationDetector.js': 'Code limitation detection — scans responses for "I can\'t" patterns.',
      'src/lib/atlasBrain.js': 'Brain context loading — loads conversation memory and skills for LLM context.',
      'src/lib/atlasSoul.js': 'ATLAS personality definition — the permanent identity prompt.',
      'src/lib/conversationMemory.js': 'Conversation history — stores recent queries for context.',
      'src/lib/settingsCommands.js': 'Voice settings commands — "change voice", "switch language".',
      'src/lib/orbShapeContext.js': 'Orb mood/shape context — infers mood from user input.',
      'src/lib/cameraIntent.js': 'Camera intent detection — "use camera", "identify this".',
      'src/lib/browserIntent.js': 'Browser intent detection — "open browser", "search for X".',
      'src/lib/fileProcessor.js': 'File upload processing — routes attachments by type.',
      'src/lib/responseSanitizer.js': 'Response text sanitization — detects and truncates garbled output.',
      'src/lib/sourceReader.js': 'Source file reader — loads actual source code via Vite import.meta.glob.',
      'src/lib/feelingsEngine.js': 'Feelings introspection — computes ATLAS emotional state from system metrics.',
      'src/lib/conscienceEngine.js': 'Conscience evaluation — checks responses for ethical concerns.',
      'src/lib/verifyEngine.js': 'Verification engine — uses web search for fact-checked responses.',
      'src/lib/nigerianVoice.js': 'Nigerian voice engine — finds and uses native Nigerian English voices from browser speechSynthesis API. Tunes pitch/rate for natural sound.',
      'src/lib/skillEngine.js': 'Skill engine — learn, create, generate, implement, and execute skills. Skill lifecycle from Novice to Saint Mode.',
      'src/components/atlas/ExitButton.jsx': 'Exit button component — fixed-position X button that navigates to home page.',
      'src/components/atlas/SettingsPanel.jsx': 'Settings UI — voice type, language, speed, voice engine info.',
      'src/components/atlas/ThinkingScreen.jsx': 'Thinking process display — shows live reasoning steps.',
      'src/components/atlas/ContentScreen.jsx': 'Content delivery — shows images, code, text on a draggable panel.',
      'src/components/atlas/CodeApprovalBox.jsx': 'Code self-edit approval popup — shows diff, approve/deny.',
      'src/components/atlas/InstallationApprovalBox.jsx': 'Module installation approval popup.',
      'src/components/atlas/CameraScreen.jsx': 'Camera overlay — live feed + AI object identification.',
      'src/components/atlas/ImageGallery.jsx': 'Multi-image display — scattered draggable images with zoom.',
      'src/components/atlas/VitalSigns.jsx': 'System vitals overlay — shows real-time metrics.',
      'src/components/atlas/VitalsDashboard.jsx': 'Full vitals dashboard — all engines, tasks, specialists.',
      'src/components/atlas/NavBar.jsx': 'Navigation bar — top navigation with links to all pages.',
      'src/components/atlas/ThreeOrb.jsx': '3D orb renderer — Three.js crystalline orb with shaders.',
      'src/components/atlas/OrbVisualizer.jsx': '3D visualization engine — renders swarms and simulations.',
      'src/pages/CommandCenter.jsx': 'Home page / command center — the main landing page.',
      'src/pages/GoalEngine.jsx': 'Goal engine page — manage and track goals.',
      'src/pages/SkillLibrary.jsx': 'Skill library page — browse and manage skills.',
      'src/pages/EvolutionCenter.jsx': 'Evolution center — view code change proposals and history.',
      'src/pages/AgentDashboard.jsx': 'Agent dashboard — manage specialist agents.',
    };

    // ===================== PHASE 1: SELECT FILE =====================
    if (mode === 'select') {
      const isUIChange = /\b(button|panel|section|component|page|screen|card|modal|tab|menu|sidebar|navbar|footer|header|input|form|layout|interface|ui)\b/.test(q);
      const changeType = isUIChange ? 'UI' : 'Logic';

      const filesList = Object.entries(knownFiles)
        .map(([path, desc]) => `${path} — ${desc}`)
        .join('\n');

      const selectPrompt = `You are ATLAS, a self-improving AI. The user wants you to modify your own ${changeType === 'UI' ? 'UI' : 'code'}.

USER REQUEST: "${userRequest}"

CHANGE TYPE: ${changeType}

YOUR KNOWN SOURCE FILES:
${filesList}

Your job: determine EXACTLY which single file to modify. Pick the file that is most directly responsible for the area the user wants to change. Think about which file contains the relevant code — if it's about UI elements (buttons, panels, layout), pick a component file; if it's about logic (lessons, skills, detection rules), pick a lib file.

Also generate a brief title, description, expected benefit, and risk assessment for the change.

Respond with JSON only:
{
  "target_file": "src/...",
  "title": "Short descriptive title (max 70 chars)",
  "description": "What the change does and why (2-3 sentences)",
  "expected_benefit": "What this enables or improves after the change (1-2 sentences)",
  "risk_assessment": "Low|Medium risk — brief explanation"
}`;

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: selectPrompt,
        response_json_schema: {
          type: 'object',
          properties: {
            target_file: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            expected_benefit: { type: 'string' },
            risk_assessment: { type: 'string' },
          },
        },
      });

      // Validate the file exists in our known list
      let resolvedFile = result.target_file;
      if (!knownFiles[resolvedFile]) {
        // Try to find a match by partial path
        const match = Object.keys(knownFiles).find(f =>
          f.toLowerCase().includes(resolvedFile.toLowerCase()) ||
          resolvedFile.toLowerCase().includes(f.toLowerCase().replace('src/', ''))
        );
        resolvedFile = match || resolvedFile;
      }

      return Response.json({
        success: true,
        mode: 'select',
        target_file: resolvedFile,
        title: result.title || `Code Edit: ${userRequest.substring(0, 50)}`,
        description: result.description || userRequest,
        expected_benefit: result.expected_benefit || '',
        risk_assessment: result.risk_assessment || 'Low risk — minimal focused change',
        category: changeType,
        change_type: changeType,
      });
    }

    // ===================== PHASE 2: GENERATE REAL DIFF =====================
    if (mode === 'diff') {
      if (!fileContents) {
        return Response.json({ error: 'Missing file_contents for diff mode' }, { status: 400 });
      }

      const diffPrompt = `You are ATLAS, a self-improving AI. The user wants you to modify your code. You are about to generate a REAL, SPECIFIC code change against the ACTUAL source code of the target file.

USER REQUEST: "${userRequest}"
TARGET FILE: ${targetFile}

Below is the ACTUAL SOURCE CODE of ${targetFile} — this is the real, current code as it exists right now:

========================================
${fileContents}
========================================

Your job: generate a specific code change against the ACTUAL source above.

1. EXISTING CODE: Copy the EXACT lines from the source code above that will be modified or that serve as the anchor point for insertion. This MUST be real code copied verbatim from the source — do not hallucinate or approximate. If inserting new code, copy the surrounding lines that the new code will be placed between.

2. PROPOSED CODE: The modified version — the existing code PLUS the new/changed lines. This is what the code should look like after the change is applied. It must include the original anchor lines with the modification applied.

Rules:
- The existing_code MUST be a verbatim copy of lines from the actual source code above
- The proposed_code MUST include the existing code with the modification applied (a find-and-replace operation)
- Make the change minimal and focused — only modify what's needed to fulfill the user request
- Match the existing code style exactly (React + Tailwind for UI, plain JS for logic)
- Make the code real and functional, not pseudocode
- Do NOT include line numbers in your output

Respond with JSON only:
{
  "existing_code": "The exact lines from the source that will be replaced or that anchor the insertion",
  "proposed_code": "The existing lines PLUS the new/modified code — what it looks like after the change"
}`;

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: diffPrompt,
        response_json_schema: {
          type: 'object',
          properties: {
            existing_code: { type: 'string' },
            proposed_code: { type: 'string' },
          },
        },
      });

      const existingCode = result.existing_code || '';
      const proposedCode = result.proposed_code || '';

      // Build diff text for storage
      const diffText = `FILE: ${targetFile}\n\n--- EXISTING\n+++ PROPOSED\n${existingCode.split('\n').map(l => '-' + l).join('\n')}\n${proposedCode.split('\n').map(l => '+' + l).join('\n')}`;

      // Store as a proposal — status Proposed, pending user approval
      const title = body.title || `Code Edit: ${userRequest.substring(0, 50)}`;
      const description = body.description || userRequest;
      const expectedBenefit = body.expected_benefit || '';
      const riskAssessment = body.risk_assessment || 'Low risk — minimal focused change';
      const category = body.category || 'Code';

      // MUST use user-scoped SDK (not asServiceRole) so the proposal is
      // owned by the user and visible when they query for pending actions.
      const proposal = await base44.entities.EvolutionProposal.create({
        title,
        description,
        category,
        hypothesis: `User request: ${userRequest}\n\nTarget file: ${targetFile}\n\n${description}`,
        existing_implementation: existingCode,
        proposed_implementation: proposedCode,
        diff: diffText,
        expected_benefit: expectedBenefit,
        risk_assessment: riskAssessment,
        benchmark_before: targetFile,
        status: 'Proposed',
        approval_required: true,
        version: '1.0.0',
        rollback_available: true,
      });

      // Log to audit
      await base44.asServiceRole.entities.AuditLog.create({
        action: 'code_edit_proposed',
        category: 'Evolution',
        description: `Proposed code edit for ${targetFile}: ${description.substring(0, 200)}`,
        brain: 'ATLAS',
        details: JSON.stringify({
          target_file: targetFile,
          user_request: userRequest.substring(0, 300),
          real_source: true,
          proposal_id: proposal.id,
        }),
        approved: false,
        risk_level: riskAssessment.toLowerCase().includes('high') ? 'High' : 'Low',
      }).catch(() => {});

      return Response.json({
        success: true,
        mode: 'diff',
        proposal,
        limitation: description,
        title,
        description,
        target_file: targetFile,
        existing_code: existingCode,
        proposed_code: proposedCode,
        expected_benefit: expectedBenefit,
        risk_assessment: riskAssessment,
        source: 'code_edit',
        real_source: true,
        category,
        change_type: category === 'UI' ? 'UI' : 'Logic',
      });
    }

    return Response.json({ error: 'Invalid mode. Use "select" or "diff".' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
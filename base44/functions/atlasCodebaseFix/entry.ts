import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS Codebase Fix Generator — takes a specific issue found by
 * scanCodebase and generates a concrete, reviewable code fix proposal.
 *
 * Returns a proposal with existing_code → proposed_code, ready for the
 * CodeApprovalBox popup. The user approves or denies — nothing is
 * applied automatically.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const issue = body.issue || {};

    if (!issue.file || !issue.description) {
      return Response.json({ error: 'Missing issue context (file + description required)' }, { status: 400 });
    }

    // Known source file structure — same as scanCodebase uses
    const knownSourceFiles = {
      'src/components/atlas/PersistentOrb.jsx': 'Main conversation pipeline — handles voice input, task routing, response display, all interaction logic. 1500+ lines.',
      'src/lib/taskExecutor.js': 'Task classification and execution — detects image/code/content/codebase_scan tasks and dispatches to the right handler.',
      'src/lib/localFallback.js': 'LLM response generation — simple responses, internet search, and full LLM fallback pipeline.',
      'src/lib/fileProcessor.js': 'File upload processing — routes attachments by type (image→vision, audio→transcription, structured→extraction, doc→LLM).',
      'src/lib/nanotechEngine.js': '3D nanobot visualization — analyzes response text and selects 3D render type.',
      'src/lib/galleryCommands.js': 'Multi-image voice commands — zoom, expand, close gallery.',
      'src/lib/responseSanitizer.js': 'Response text sanitization — detects and truncates garbled/looping LLM output.',
      'src/lib/biEngine.js': 'Business intelligence queries — analyzes BusinessData, generates predictions and action plans.',
      'src/lib/cameraIntent.js': 'Camera intent detection — "use camera", "identify this".',
      'src/lib/browserIntent.js': 'Browser intent detection — "open browser", "search for X".',
      'src/lib/learningEngine.js': 'Mistake learning — detects user corrections and pipeline mistakes, learns from them.',
      'src/lib/limitationDetector.js': 'Code limitation detection — scans responses for "I can\'t" patterns.',
      'src/lib/vizDetector.js': 'Visualization selection — picks the right 3D render for a response.',
      'src/lib/simEngine.js': 'Simulation intent detection — identifies physics/data simulation requests.',
      'src/lib/toolEngine.js': 'Tool creation and execution — math, data queries, web research tools.',
      'src/lib/orbShapeContext.js': 'Orb mood/shape context — infers mood from user input.',
      'src/lib/atlasBrain.js': 'Brain context loading — loads conversation memory and skills for LLM context.',
      'src/lib/atlasSoul.js': 'ATLAS personality definition — the permanent identity prompt.',
      'src/lib/conversationMemory.js': 'Conversation history — stores recent queries for context.',
      'src/lib/settingsCommands.js': 'Voice settings commands — "change voice", "switch language".',
      'src/lib/errorLog.js': 'Error logging — in-memory error capture.',
      'src/lib/swarmSilhouette.js': '3D swarm silhouette library — shape definitions for nanobot renders.',
      'src/lib/silhouetteLibrary.js': 'Extended silhouette shapes for 3D renders.',
      'src/lib/vizBuilders.js': '3D visualization builders — constructs Three.js scenes.',
      'src/lib/vizVariety.js': 'Visualization variety — prevents repetitive render selection.',
      'src/lib/vizHistory.js': 'Visualization history — tracks recent renders to avoid repetition.',
      'src/components/atlas/ImageGallery.jsx': 'Multi-image display — scattered draggable images with zoom.',
      'src/components/atlas/ContentScreen.jsx': 'Content delivery — shows images, code, text on a draggable panel.',
      'src/components/atlas/ThinkingScreen.jsx': 'Thinking process — shows live reasoning steps.',
      'src/components/atlas/CameraScreen.jsx': 'Camera overlay — live feed + AI object identification.',
      'src/components/atlas/SettingsPanel.jsx': 'Settings UI — voice type, language, speed.',
      'src/components/atlas/ProgressiveText.jsx': 'Speech-synced text — highlights words as they\'re spoken.',
      'src/components/atlas/ThreeOrb.jsx': '3D crystalline orb — WebGL renderer with GLSL shaders.',
      'src/components/atlas/OrbVisualizer.jsx': '3D visualization — swarm simulations and data renders.',
      'src/components/atlas/FilePreview.jsx': 'File attachment preview in chat bar.',
      'src/components/atlas/DraggableImageCard.jsx': 'Draggable image card for gallery.',
      'src/components/atlas/ImageZoom.jsx': 'Image zoom and pan component.',
      'src/components/atlas/CodeApprovalBox.jsx': 'Code self-edit approval popup — shows diff, approve/deny.',
      'src/components/atlas/PermissionPrompt.jsx': 'Permission prompt for browser/camera actions.',
      'src/components/atlas/VitalSigns.jsx': 'System vitals overlay — shows real-time metrics.',
      'src/components/atlas/ErrorLogPanel.jsx': 'Error log display panel.',
      'src/lib/creatorAccess.js': 'Creator mode access detection.',
      'src/lib/CreatorModeContext.jsx': 'Creator mode React context.',
      'src/lib/AtlasSettingsContext.jsx': 'Atlas settings React context.',
      'src/hooks/useVoiceRecognition.js': 'Voice recognition hook — speech-to-text with anti-echo.',
    };

    const targetFile = issue.file || '';
    const fileContext = knownSourceFiles[targetFile] || 'Unknown file — generate fix based on the issue description.';

    const fixPrompt = `You are ATLAS, a self-improving AI engine. You just scanned your own codebase and found a real issue. Now you need to generate a concrete, reviewable code fix.

ISSUE DETAIL:
- File: ${targetFile}
- Category: ${issue.category || 'General'}
- Severity: ${issue.severity || 'Medium'}
- Problem: ${issue.description}
- Scanner's fix suggestion: ${issue.fix || 'No specific suggestion provided'}

FILE CONTEXT:
${fileContext}

Your job: generate a SPECIFIC, SAFE code change that fixes this issue. Think about:
1. What the current code looks like (your best understanding from the file context)
2. What the new code should look like after the fix
3. Whether this change could break anything (risk assessment)

Guidelines:
- Keep the fix minimal and focused — don't rewrite entire files
- The existing_code should represent the problematic pattern
- The proposed_code should represent the fixed pattern
- Be honest about risk — if you're not confident, say so
- If the issue is architectural (like oversized files), propose a specific refactoring strategy with the key extraction

Respond with JSON only:
{
  "title": "Short descriptive title (max 70 chars)",
  "category": "${issue.category || 'Code'}",
  "description": "What the issue is and how this fix resolves it (2-3 sentences, specific)",
  "target_file": "${targetFile}",
  "existing_code": "The current problematic code or pattern (your best understanding of what needs to change)",
  "proposed_code": "The new code that fixes the issue",
  "expected_benefit": "What this enables or improves after the fix (1-2 sentences)",
  "risk_assessment": "Low|Medium|High risk — brief explanation of what could go wrong and how to mitigate"
}`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: fixPrompt,
      response_json_schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          category: { type: 'string' },
          description: { type: 'string' },
          target_file: { type: 'string' },
          existing_code: { type: 'string' },
          proposed_code: { type: 'string' },
          expected_benefit: { type: 'string' },
          risk_assessment: { type: 'string' },
        },
      },
    });

    const diffText = `FILE: ${result.target_file || targetFile}\n\n--- EXISTING\n+++ PROPOSED\n${(result.existing_code || '').split('\n').map(l => '-' + l).join('\n')}\n${(result.proposed_code || '').split('\n').map(l => '+' + l).join('\n')}`;

    // Store as a proposal — status Proposed, pending user approval.
    // MUST use user-scoped SDK (not asServiceRole) so the proposal is
    // owned by the user and visible when they query for pending actions.
    const proposal = await base44.entities.EvolutionProposal.create({
      title: result.title || `Fix: ${issue.category || 'Code'} issue in ${targetFile}`,
      description: result.description || issue.description,
      category: result.category || issue.category || 'Code',
      hypothesis: `Codebase scan found: ${issue.description}\n\nSeverity: ${issue.severity}\nFile: ${targetFile}\n\nProposed fix: ${result.description}`,
      existing_implementation: result.existing_code || '',
      proposed_implementation: result.proposed_code || '',
      diff: diffText,
      expected_benefit: result.expected_benefit || '',
      risk_assessment: result.risk_assessment || '',
      benchmark_before: targetFile,
      status: 'Proposed',
      approval_required: true,
      version: '1.0.0',
      rollback_available: true,
    });

    // Log the fix generation
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'codebase_fix_generated',
      category: 'Evolution',
      description: `Generated fix for ${issue.severity || 'Medium'} issue in ${targetFile}: ${issue.description.substring(0, 200)}`,
      brain: 'ATLAS',
      details: JSON.stringify({ target_file: targetFile, severity: issue.severity, category: issue.category }),
      approved: false,
      risk_level: issue.severity === 'Critical' ? 'High' : issue.severity === 'High' ? 'Medium' : 'Low',
    }).catch(() => {});

    return Response.json({
      success: true,
      proposal,
      limitation: issue.description,
      title: result.title,
      description: result.description,
      target_file: result.target_file || targetFile,
      existing_code: result.existing_code,
      proposed_code: result.proposed_code,
      expected_benefit: result.expected_benefit,
      risk_assessment: result.risk_assessment,
      source: 'codebase_scan',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
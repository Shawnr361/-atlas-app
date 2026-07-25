import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS MODULE ARCHITECT — The super-smart agent that creates ANY module.
 *
 * When ATLAS identifies a capability gap (or the user asks for a new feature
 * she doesn't have), this function:
 *   1. Searches the web for resources, libraries, and best practices
 *   2. Designs the module architecture
 *   3. Generates REAL, production-ready JavaScript source code
 *   4. Creates an integration plan for wiring it into the app
 *   5. Saves everything as a ModuleInstallation record for user approval
 *
 * On approval, atlasApplyModule writes the code to the codebase via GitHub.
 */

const REPO_OWNER = 'Shawnr361';
const REPO_NAME = 'atlas-self';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { capability_gap, user_request, context } = body;

    if (!capability_gap && !user_request) {
      return Response.json({ error: 'capability_gap or user_request is required' }, { status: 400 });
    }

    const srv = base44.asServiceRole;
    const gap = capability_gap || user_request;

    // === STEP 1: Search the web for resources ===
    // Use Gemini with web search to find libraries, patterns, and best practices
    const researchRes = await srv.integrations.Core.InvokeLLM({
      prompt: `You are ATLAS's Module Architect. A capability gap has been identified. Research how to build this module by searching the web.

CAPABILITY GAP: ${gap}
USER CONTEXT: ${user_request || 'N/A'}
ADDITIONAL CONTEXT: ${context || 'N/A'}

Search the web for:
1. Existing libraries, npm packages, or APIs that solve this problem
2. Best practices and architectural patterns for this type of module
3. Code examples and implementation guides
4. Any potential pitfalls or limitations

Return a summary of your research with specific URLs and library recommendations.`,
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: {
        type: 'object',
        'properties': {
          research_summary: { type: 'string' },
          libraries_found: { type: 'string' },
          best_practices: { type: 'string' },
          source_urls: { type: 'array', items: { type: 'string' } },
          pitfalls: { type: 'string' },
        },
        required: ['research_summary', 'source_urls'],
      },
    });

    const research = researchRes || { research_summary: '', source_urls: [], libraries_found: '', best_practices: '', pitfalls: '' };

    // === STEP 2: Design the module architecture ===
    const designRes = await srv.integrations.Core.InvokeLLM({
      prompt: `You are ATLAS's Module Architect. Design a new module to fill a capability gap.

CAPABILITY GAP: ${gap}
USER CONTEXT: ${user_request || 'N/A'}

WEB RESEARCH FINDINGS:
- Libraries found: ${research.libraries_found || 'None specific'}
- Best practices: ${research.best_practices || 'Standard patterns'}
- Pitfalls to avoid: ${research.pitfalls || 'None identified'}

ATLAS is a React + Tailwind CSS app on Base44. Available packages:
- React, react-router-dom, framer-motion, three.js, recharts, react-leaflet
- react-hook-form, @tanstack/react-query, lodash, moment, date-fns
- lucide-react (icons only), shadcn/ui components
- Base44 SDK: base44.entities.EntityName.{list,filter,create,update,delete}
- Base44 integrations: base44.integrations.Core.{InvokeLLM, UploadFile, SendEmail, GenerateImage, GenerateSpeech}

Design the module:
1. Name — concise, descriptive (e.g., "Sentiment Analysis Engine")
2. Type — Engine, Module, Specialist, or Integration
3. Description — what it does and why it's needed
4. Target file — the path where the source code goes (e.g., "src/lib/sentimentEngine.js")
5. Integration plan — exactly how to wire it into the app (which files import it, where it's called)

Return as JSON.`,
      response_json_schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          type: { type: 'string', enum: ['Engine', 'Module', 'Specialist', 'Integration'] },
          description: { type: 'string' },
          target_file: { type: 'string' },
          integration_plan: { type: 'string' },
          required_resources: { type: 'string' },
        },
        required: ['name', 'type', 'description', 'target_file', 'integration_plan'],
      },
    });

    if (!designRes?.name) {
      return Response.json({ success: false, error: 'Module design failed — no name returned' });
    }

    // === STEP 3: Generate REAL JavaScript source code ===
    const codeRes = await srv.integrations.Core.InvokeLLM({
      prompt: `You are ATLAS's Module Architect. Write the COMPLETE, production-ready JavaScript source code for a new module.

MODULE NAME: ${designRes.name}
MODULE TYPE: ${designRes.type}
DESCRIPTION: ${designRes.description}
TARGET FILE: ${designRes.target_file}
CAPABILITY GAP: ${gap}

WEB RESEARCH:
${research.research_summary}

LIBRARIES AVAILABLE (use ONLY these — no external imports):
- React, react-router-dom, framer-motion, three.js, recharts, react-leaflet
- react-hook-form, @tanstack/react-query, lodash, moment, date-fns
- lucide-react (icons), shadcn/ui via @/components/ui/
- Base44 SDK via: import { base44 } from '@/api/base44Client'
  - base44.entities.EntityName.list/sort/filter/create/update/delete
  - base44.integrations.Core.InvokeLLM/UploadFile/SendEmail/GenerateImage/GenerateSpeech
  - base44.functions.invoke('functionName', { params })

DESIGN REQUIREMENTS:
1. Export the main function(s) as named exports
2. Include JSDoc comments explaining each function
3. Handle errors gracefully (no uncaught throws in exported functions)
4. Use async/await for any API calls
5. Follow the existing ATLAS code style (camelCase, clear variable names)
6. The code must be COMPLETE and self-contained — no TODOs, no placeholders
7. If the module needs an entity, use base44.entities with an existing entity or note what's needed
8. Do NOT import any package not in the available list above

Write the FULL source code that will be saved as ${designRes.target_file}. Return ONLY the code — no markdown fences, no explanations, just raw JavaScript.`,
    });

    const sourceCode = (codeRes || '').trim();
    // Strip markdown code fences if the LLM added them
    const cleanCode = sourceCode
      .replace(/^```(?:javascript|js)?\n?/, '')
      .replace(/\n?```$/, '')
      .trim();

    if (!cleanCode || cleanCode.length < 20) {
      return Response.json({ success: false, error: 'Code generation failed — no valid source code produced' });
    }

    // === STEP 4: Create the ModuleInstallation record ===
    const module = await srv.entities.ModuleInstallation.create({
      name: designRes.name,
      type: designRes.type || 'Module',
      description: designRes.description,
      capability_gap: gap,
      proposed_implementation: designRes.integration_plan,
      source_code: cleanCode,
      target_file: designRes.target_file,
      web_sources: JSON.stringify(research.source_urls || []),
      integration_plan: designRes.integration_plan,
      required_resources: designRes.required_resources || 'Standard compute and Base44 SDK access',
      auto_proposed: !user_request,
      status: 'Proposed',
    });

    // === STEP 5: Log to audit ===
    await srv.entities.AuditLog.create({
      action: `Module Architect designed: ${designRes.name}`,
      category: 'Evolution',
      description: `Researched web, designed module, generated ${cleanCode.length} chars of source code for ${designRes.target_file}. Sources: ${(research.source_urls || []).length} URLs researched.`,
      brain: 'Module Architect',
      details: JSON.stringify({
        module_id: module.id,
        target_file: designRes.target_file,
        web_sources: research.source_urls || [],
        code_length: cleanCode.length,
      }),
      approved: false,
      risk_level: 'Low',
    });

    return Response.json({
      success: true,
      module,
      research: {
        summary: research.research_summary,
        sources: research.source_urls || [],
        libraries: research.libraries_found,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
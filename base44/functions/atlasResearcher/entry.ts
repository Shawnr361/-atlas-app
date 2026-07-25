import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const RESEARCH_ASPECTS = [
  'Nanobot 3D Display Techniques',
  'Conversational AI Response Quality',
  'Three.js Rendering Optimization',
  'AI Memory & Learning Systems',
  'Ambient Intelligence & Sensing',
  'Self-Evolving AI Systems',
  'Generative 3D Art & Patterns',
  'Response Pipeline Architecture',
];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Authenticate — allow both user-triggered and scheduled runs
    let isAuthed = false;
    try {
      isAuthed = await base44.auth.isAuthenticated();
    } catch {}

    const body = await req.json().catch(() => ({}));
    const aspect = body.aspect || RESEARCH_ASPECTS[Math.floor(Math.random() * RESEARCH_ASPECTS.length)];
    const researchQuery = body.query || `latest best practices and techniques for ${aspect} in 2025-2026`;

    // === Research using internet search ===
    const researchResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are ATLAS, a self-evolving AI system. Research the following topic thoroughly using internet search:

Topic: ${aspect}
Focus: ${researchQuery}

Search the internet for the LATEST information about:
1. Cutting-edge techniques and approaches being used right now
2. Best practices and proven patterns
3. Common pitfalls and how to avoid them
4. Emerging trends and new technologies
5. Concrete, actionable improvements that an AI system like ATLAS could implement

Return your findings as structured knowledge that ATLAS can learn from and apply to her own systems. Be specific and practical — every improvement should be something ATLAS could actually implement.

Format as JSON with:
- summary: brief overview of what you found (2-3 sentences)
- key_techniques: array of specific techniques discovered
- best_practices: array of best practices
- improvements: array of concrete actionable improvements (each should be specific and implementable)
- sources: array of relevant sources or references found`,
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          key_techniques: { type: 'array', items: { type: 'string' } },
          best_practices: { type: 'array', items: { type: 'string' } },
          improvements: { type: 'array', items: { type: 'string' } },
          sources: { type: 'array', items: { type: 'string' } },
        },
        required: ['summary', 'improvements'],
      },
    });

    // Store as KnowledgeNode — this becomes part of ATLAS's knowledge graph
    const node = await base44.asServiceRole.entities.KnowledgeNode.create({
      concept: `Research: ${aspect}`,
      description: researchResult.summary || 'Research completed',
      domain: aspect,
      connections: JSON.stringify({
        techniques: researchResult.key_techniques || [],
        bestPractices: researchResult.best_practices || [],
        improvements: researchResult.improvements || [],
        sources: researchResult.sources || [],
      }),
      confidence: 0.8,
      source: 'Verification',
      verified: true,
    });

    // Log to audit trail for transparency
    await base44.asServiceRole.entities.AuditLog.create({
      action: `Internet research completed: ${aspect}`,
      category: 'Tool',
      description: (researchResult.summary || '').substring(0, 500),
      brain: 'Researcher',
      details: JSON.stringify({
        improvements: (researchResult.improvements || []).slice(0, 5),
        techniques: (researchResult.key_techniques || []).slice(0, 5),
        knowledgeNodeId: node.id,
      }),
      approved: true,
      risk_level: 'Low',
    });

    // Also record in memory log for the feelings engine to reference
    await base44.asServiceRole.entities.MemoryLog.create({
      title: `Research: ${aspect}`,
      description: (researchResult.summary || '').substring(0, 500),
      domain: 'Research',
      event_type: 'Learning',
      impact_score: 60,
    });

    return Response.json({
      success: true,
      aspect,
      node_id: node.id,
      summary: researchResult.summary,
      improvements: researchResult.improvements || [],
      techniques: researchResult.key_techniques || [],
      best_practices: researchResult.best_practices || [],
      sources: researchResult.sources || [],
      authenticated: isAuthed,
    });
  } catch (error) {
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
});
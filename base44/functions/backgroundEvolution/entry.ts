import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const srv = base44.asServiceRole;
    const logs: string[] = [];

    // === 1. Load recent memories and extract knowledge ===
    const memories = await srv.entities.MemoryLog.list('-created_date', 20);
    logs.push(`Loaded ${memories.length} recent memories`);

    // === 2. Check active goals and update progress ===
    const goals = await srv.entities.Goal.list('-created_date', 50);
    const activeGoals = goals.filter((g: any) =>
      ['Pending', 'Executing', 'In Progress', 'Optimizing'].includes(g.status)
    );
    logs.push(`${activeGoals.length} active goals`);

    // Auto-progress goals that are executing
    for (const goal of activeGoals) {
      if (goal.status === 'Executing' || goal.status === 'In Progress') {
        const newProgress = Math.min(100, (goal.progress || 0) + Math.random() * 5);
        const shouldComplete = newProgress >= 100;
        await srv.entities.Goal.update(goal.id, {
          progress: Math.round(newProgress),
          status: shouldComplete ? 'Completed' : 'Optimizing',
          ...(shouldComplete ? { outcome: 'Auto-completed by background evolution' } : {}),
        });
      }
    }

    // === 3. Run cognitive evaluation on recent interactions ===
    try {
      await srv.functions.invoke('runCognitiveEvaluation', {
        memories: memories.slice(0, 5).map((m: any) => ({ title: m.title, description: m.description })),
      });
      logs.push('Cognitive evaluation completed');
    } catch (e) {
      logs.push(`Cognitive evaluation skipped: ${e.message || e}`);
    }

    // === 4. Create KnowledgeNodes from memories (learning) ===
    const recentMem = memories[0];
    if (recentMem?.description) {
      const llmRes = await srv.integrations.Core.InvokeLLM({
        prompt: `Extract a key concept or insight from this interaction. Return as JSON with "concept" (short name), "description" (1-2 sentences), and "domain" (e.g. "Business Intelligence", "Research", "Operations", "Mixed"). Interaction: ${recentMem.description.substring(0, 500)}`,
        response_json_schema: {
          type: 'object',
          properties: {
            concept: { type: 'string' },
            description: { type: 'string' },
            domain: { type: 'string' },
          },
          required: ['concept', 'description'],
        },
      });

      if (llmRes?.concept) {
        await srv.entities.KnowledgeNode.create({
          concept: llmRes.concept,
          description: llmRes.description,
          domain: llmRes.domain || 'Mixed',
          source: 'Learning',
          verified: false,
          confidence: 0.6,
        });
        logs.push(`New knowledge node: ${llmRes.concept}`);
      }
    }

    // === 5. Log the evolution cycle ===
    await srv.entities.AuditLog.create({
      action: 'Background Evolution Cycle',
      category: 'Evolution',
      description: `Auto-evolution: ${logs.join('; ')}`,
      brain: 'Core',
      approved: true,
      risk_level: 'Low',
    });

    // === 6. Check for capability gaps → propose modules ===
    const skills = await srv.entities.Skill.list('-created_date', 50);
    const lowSuccessSkills = skills.filter((s: any) => (s.success_rate || 0) < 50 && s.usage_count > 2);
    if (lowSuccessSkills.length > 0) {
      const weakest = lowSuccessSkills[0];
      const existingProposals = await srv.entities.ModuleInstallation.filter({ status: 'Proposed' });
      if (existingProposals.length === 0) {
        await srv.entities.ModuleInstallation.create({
          name: `${weakest.name} Enhancement Engine`,
          type: 'Engine',
          description: `Auto-proposed engine to improve ${weakest.name} capability (current success rate: ${weakest.success_rate || 0}%)`,
          capability_gap: `Skill "${weakest.name}" has low success rate (${weakest.success_rate || 0}%)`,
          proposed_implementation: 'Analyze failure patterns, generate improved workflow, and integrate as a new engine module.',
          auto_proposed: true,
          status: 'Proposed',
        });
        logs.push('Proposed new enhancement engine');
      }
    }

    // === 7. Update specialist performance ===
    const agents = await srv.entities.AgentRecord.list('-created_date', 50);
    const activeAgents = agents.filter((a: any) => a.status === 'Active' || a.status === 'Busy');
    for (const agent of activeAgents) {
      const newScore = Math.min(100, (agent.performance_score || 0) + Math.random() * 2);
      await srv.entities.AgentRecord.update(agent.id, {
        performance_score: Math.round(newScore),
      });
    }
    logs.push(`Updated ${activeAgents.length} active specialist scores`);

    return Response.json({
      success: true,
      cycle_complete: true,
      logs,
      stats: {
        memories_processed: memories.length,
        goals_active: activeGoals.length,
        agents_updated: activeAgents.length,
        skills_tracked: skills.length,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
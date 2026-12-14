// ============================================================
// LAYER 4: EVOLUTION — Self-Improvement Engine
// ============================================================
// The engine continuously asks: Can this be faster? Can memory be
// organized better? Can prompts be improved? Can code be simplified?
// Every proposal becomes an experiment. Only improvements that meet
// objective metrics are adopted — and only with user approval.
// Never modify core logic automatically — Permanent Rule.
// ============================================================

import { base44 } from '@/api/base44Client';
import { getCognitiveState, updateState } from './state';

const EVOLUTION_QUESTIONS = [
  'Can this workflow be faster?',
  'Can memory be organized better?',
  'Can prompts be improved?',
  'Can a different model perform better?',
  'Can code be simplified?',
  'Can UI be improved?',
];

export async function generateCodeProposal(context, focusArea) {
  try {
    const res = await base44.functions.invoke('generateCodeProposal', {
      context: context || 'General system improvement',
      focus_area: focusArea || '',
    });
    return res.data;
  } catch (e) {
    return { success: false, error: e.message };
  }
}



// Saves a code change ATLAS proposed in chat, so it shows in the Evolution Center.
export async function saveCodeProposal(p) {
  try {
    const rec = await base44.entities.EvolutionProposal.create({
      title: p.title || `Change ${p.target_file || 'my code'}`,
      description: p.summary || p.description || p.limitation || '',
      category: p.category || 'Code',
      hypothesis: p.userInput || p.limitation || '',
      existing_implementation: p.existing_code || '',
      proposed_implementation: p.proposed_code || '',
      expected_benefit: p.expected_benefit || '',
      risk_assessment: p.risk_assessment || '',
      benchmark_before: p.target_file || '',
      status: 'Proposed',
      approval_required: true,
      version: '1.0.0',
      rollback_available: true,
    });
    return rec?.id || null;
  } catch { return null; }
}

export async function markProposal(id, patch) {
  if (!id) return null;
  try { return await base44.entities.EvolutionProposal.update(id, patch); } catch { return null; }
}

export async function checkEvolutionOpportunity(input, response) {
  const state = getCognitiveState();
  const lastCheck = state.evolution.lastCheck;
  const now = Date.now();

  // Only check every 60 seconds
  if (lastCheck && now - lastCheck < 60000) return null;

  updateState('evolution.lastCheck', now);

  const prompt = `You are ATLAS's Evolution Engine. Analyze this interaction for improvement opportunities.

User input: "${input.substring(0, 200)}"
ATLAS response: "${response.substring(0, 300)}"
Current avg latency: ${Math.round(state.metrics.averageLatency)}ms

Consider: ${EVOLUTION_QUESTIONS.join('; ')}

If you find a concrete, measurable improvement opportunity, respond with a JSON proposal. If no improvement is needed, respond with {"improvement": false}.

Proposal format:
{
  "improvement": true,
  "title": "Short title",
  "category": "Performance|Code|UI|Prompt|Model|Workflow|Memory",
  "hypothesis": "What could be improved and why",
  "existing_implementation": "Current approach",
  "proposed_implementation": "Improved approach",
  "expected_benefit": "Quantifiable improvement",
  "risk_assessment": "Potential risks"
}`;

  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          improvement: { type: 'boolean' },
          title: { type: 'string' },
          category: { type: 'string' },
          hypothesis: { type: 'string' },
          existing_implementation: { type: 'string' },
          proposed_implementation: { type: 'string' },
          expected_benefit: { type: 'string' },
          risk_assessment: { type: 'string' },
        },
      },
    });

    if (result?.improvement) {
      const proposal = await base44.entities.EvolutionProposal.create({
        title: result.title,
        description: result.hypothesis,
        category: result.category || 'Performance',
        hypothesis: result.hypothesis,
        existing_implementation: result.existing_implementation,
        proposed_implementation: result.proposed_implementation,
        expected_benefit: result.expected_benefit,
        risk_assessment: result.risk_assessment,
        status: 'Proposed',
        approval_required: true,
        version: '1.0.0',
        rollback_available: true,
      });

      updateState('evolution.activeProposals', state.evolution.activeProposals + 1);
      updateState('metrics.evolutionProposals', state.metrics.evolutionProposals + 1);

      return proposal;
    }
  } catch {}

  return null;
}

export async function getProposals(status) {
  try {
    const query = status ? { status } : {};
    return await base44.entities.EvolutionProposal.filter(query, '-created_date', 50);
  } catch { return []; }
}

export async function approveProposal(proposalId, benchmarkResults) {
  try {
    return await base44.entities.EvolutionProposal.update(proposalId, {
      status: 'Approved',
      benchmark_after: benchmarkResults ? JSON.stringify(benchmarkResults) : '',
    });
  } catch { return null; }
}

export async function applyProposal(proposalId) {
  try {
    const proposal = await base44.entities.EvolutionProposal.get(proposalId);
    if (proposal.status !== 'Approved') {
      throw new Error('Proposal must be approved before applying');
    }
    const targetFile = proposal.benchmark_before || '';
    const code = proposal.proposed_implementation || '';
    if (!targetFile || !/^(src|api)\//.test(targetFile) || code.length < 20) {
      throw new Error("This proposal is only an idea, not finished code, so there's nothing to commit yet.");
    }
    const res = await base44.functions.invoke('atlasGenesisWrite', {
      proposal_id: proposalId,
      target_file: targetFile,
      proposed_code: code,
    });
    if (!res.data?.success) throw new Error(res.data?.error || 'Saving to GitHub failed.');
    const rollbackSnapshot = JSON.stringify({
      target_file: targetFile,
      existing_code: proposal.existing_implementation,
      applied_at: new Date().toISOString(),
      pr_url: res.data.commit_url,
    });
    const result = await base44.entities.EvolutionProposal.update(proposalId, {
      status: 'Applied',
      test_results: rollbackSnapshot,
    });
    const state = getCognitiveState();
    updateState('evolution.appliedChanges', state.evolution.appliedChanges + 1);
    return { success: true, proposal: result, target_file: targetFile, applied_code: code, message: `Saved to GitHub. I'm testing ${targetFile} now and will put it live once it builds cleanly.` };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

export async function revertProposal(proposalId) {
  try {
    const result = await base44.entities.EvolutionProposal.update(proposalId, { status: 'Reverted' });
    const state = getCognitiveState();
    updateState('evolution.revertedChanges', state.evolution.revertedChanges + 1);
    return result;
  } catch { return null; }
}

export async function rejectProposal(proposalId, reason) {
  try {
    return await base44.entities.EvolutionProposal.update(proposalId, {
      status: 'Rejected',
      risk_assessment: (reason || '') + ' [REJECTED]',
    });
  } catch { return null; }
}
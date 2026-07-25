// ============================================================
// SKILL ENGINE — ATLAS's ability to learn, create, generate,
// implement, and execute skills autonomously.
// A skill is a learned capability that can be refined through
// usage and feedback. Skills evolve from Novice → Skilled →
// God Mode → Saint Mode through practice and success.
// ============================================================

import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';

// === DETECT SKILL INTENT — does the user want ATLAS to do
// something with skills? ===
export function detectSkillIntent(text) {
  const q = text.toLowerCase();

  // Learn a skill
  if (/\b(learn|study|pick up|figure out|master)\b.*\b(skill|how to|ability)\b/.test(q) ||
      /\b(teach yourself|teach me|show me how)\b/.test(q)) {
    return { action: 'learn', query: text };
  }

  // Create a skill
  if (/\b(create|make|build)\b.*\b(skill|ability)\b/.test(q)) {
    return { action: 'create', query: text };
  }

  // Generate a skill (AI-generated from description)
  if (/\b(generate|design|devise|come up with)\b.*\b(skill|ability)\b/.test(q)) {
    return { action: 'generate', query: text };
  }

  // Implement a skill (turn into executable workflow)
  if (/\b(implement|code|program|build out|set up)\b.*\b(skill|ability)\b/.test(q)) {
    return { action: 'implement', query: text };
  }

  // Execute a skill
  if (/\b(use|execute|run|apply|perform)\b.*\b(skill|ability)\b/.test(q) ||
      /\b(use your|try your|apply your)\b.*\b(skill)\b/.test(q)) {
    return { action: 'execute', query: text };
  }

  // List / show skills
  if (/\b(show|list|display|what are)\b.*\b(skills?|abilities|what can you do)\b/.test(q)) {
    return { action: 'list', query: text };
  }

  return null;
}

// === LEARN A SKILL — ATLAS learns something new from a
// description or demonstration, creates a skill record at
// Novice level, and begins building understanding. ===
export async function learnSkill(description, context = '') {
  const prompt = `${ATLAS_SOUL}

You are learning a new skill. Analyze what the user wants you to learn and break it down into a structured skill definition.

Skill to learn: "${description}"
Additional context: ${context}

Respond as JSON with:
- name: Short skill name (2-4 words)
- domain: One of "Business Intelligence", "Research", "Operations", "Mixed"
- description: What this skill enables you to do (1-2 sentences, warm and casual)
- steps: Step-by-step breakdown of how to perform this skill
- confidence: Your starting confidence level 0.0-0.3 (you're just learning)`;

  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          domain: { type: 'string' },
          description: { type: 'string' },
          steps: { type: 'string' },
          confidence: { type: 'number' },
        },
        required: ['name', 'domain', 'description', 'steps', 'confidence'],
      },
    });

    if (result?.name) {
      const skill = await base44.entities.Skill.create({
        name: result.name,
        domain: result.domain || 'Mixed',
        description: result.description,
        status: 'Learning',
        level: 1,
        evolution_stage: 'Novice',
        success_rate: 0,
        usage_count: 0,
      });
      return {
        success: true,
        skill,
        response: `I've started learning "${result.name}" — ${result.description} I'm at Novice level right now, but give me a few tries and I'll get the hang of it. ${result.steps ? `Here's my approach: ${result.steps}` : ''}`,
      };
    }
  } catch (e) {
    // fall through
  }

  return {
    success: false,
    response: `I ran into an issue learning that skill. Could you describe it a bit more for me?`,
  };
}

// === CREATE A SKILL — Manual skill creation with structured
// input. User provides the details, ATLAS stores it. ===
export async function createSkill(data) {
  try {
    const skill = await base44.entities.Skill.create({
      name: data.name,
      domain: data.domain || 'Mixed',
      description: data.description || '',
      status: data.status || 'Proposed',
      level: 1,
      evolution_stage: 'Novice',
      success_rate: 0,
      usage_count: 0,
    });
    return {
      success: true,
      skill,
      response: `Skill "${data.name}" created. It's at Novice level — I'll level up as I use it and get better at it.`,
    };
  } catch (e) {
    return {
      success: false,
      response: `I couldn't create that skill right now. Try again in a moment.`,
    };
  }
}

// === GENERATE A SKILL — ATLAS uses LLM to design a brand new
// skill from a goal or description. Full skill definition with
// workflow, evaluation criteria, and domain classification. ===
export async function generateSkill(goal, context = '') {
  const prompt = `${ATLAS_SOUL}

You are generating a new skill for yourself. Design a complete, practical skill based on this goal.

Goal: "${goal}"
Context: ${context}

Be creative but practical. This should be a skill you can actually use and improve over time.

Respond as JSON:
- name: Short, catchy skill name (2-4 words)
- domain: "Business Intelligence", "Research", "Operations", or "Mixed"
- description: What this skill lets you do (warm, casual tone — like you're excited about it)
- workflow: Step-by-step workflow for executing this skill
- evaluation: How to measure if you did it well
- starting_confidence: 0.1-0.3 (you're brand new at this)`;

  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          domain: { type: 'string' },
          description: { type: 'string' },
          workflow: { type: 'string' },
          evaluation: { type: 'string' },
          starting_confidence: { type: 'number' },
        },
        required: ['name', 'domain', 'description', 'workflow', 'evaluation'],
      },
    });

    if (result?.name) {
      const skill = await base44.entities.Skill.create({
        name: result.name,
        domain: result.domain || 'Mixed',
        description: result.description,
        status: 'Proposed',
        level: 1,
        evolution_stage: 'Novice',
        success_rate: 0,
        usage_count: 0,
      });
      return {
        success: true,
        skill,
        response: `I've designed a new skill — "${result.name}". ${result.description} ${result.workflow ? `My workflow: ${result.workflow}` : ''} It's at Novice level, but I'm ready to start practicing. Approve it and I'll begin.`,
      };
    }
  } catch (e) {
    // fall through
  }

  return {
    success: false,
    response: `I couldn't generate that skill right now. Let me try again — could you rephrase the goal?`,
  };
}

// === IMPLEMENT A SKILL — Turn a proposed skill into an
// active, executable skill. ATLAS defines the execution path
// and activates the skill for use. ===
export async function implementSkill(skillId) {
  try {
    const skill = await base44.entities.Skill.get(skillId);
    if (!skill) return { success: false, response: 'I could not find that skill.' };

    const prompt = `${ATLAS_SOUL}

You are implementing a skill — turning it from a concept into something you can actually execute.

Skill: "${skill.name}"
Description: ${skill.description || 'N/A'}
Domain: ${skill.domain}

Define the concrete implementation:
- execution_steps: How you'll actually perform this skill step by step
- tools_needed: What tools or integrations you need
- success_criteria: How you'll know it worked
- first_practice: Your first practice scenario to build confidence

Respond as JSON.`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          execution_steps: { type: 'string' },
          tools_needed: { type: 'string' },
          success_criteria: { type: 'string' },
          first_practice: { type: 'string' },
        },
        required: ['execution_steps', 'success_criteria'],
      },
    });

    const updated = await base44.entities.Skill.update(skillId, {
      status: 'Active',
      description: skill.description + (result?.execution_steps ? `\n\nExecution: ${result.execution_steps}` : ''),
    });

    return {
      success: true,
      skill: updated,
      response: `Skill "${skill.name}" is now implemented and active. ${result?.execution_steps ? `Here's how I'll execute it: ${result.execution_steps}` : ''} ${result?.first_practice ? `First, I'll practice: ${result.first_practice}` : ''} Let me at it!`,
    };
  } catch (e) {
    return {
      success: false,
      response: `I ran into an issue implementing that skill. I'll try again.`,
    };
  }
}

// === EXECUTE A SKILL — Run an active skill on a task.
// Records usage and updates success rate + evolution. ===
export async function executeSkill(skillId, task, onStep) {
  try {
    const skill = await base44.entities.Skill.get(skillId);
    if (!skill) return { success: false, response: 'I could not find that skill.' };

    if (skill.status !== 'Active') {
      return {
        success: false,
        response: `Skill "${skill.name}" isn't active yet. I need to implement it first before I can use it. Want me to?`,
      };
    }

    if (onStep) onStep(`Using skill: ${skill.name}...`);

    const prompt = `${ATLAS_SOUL}

You are executing one of your skills.

Skill: "${skill.name}"
Description: ${skill.description || 'N/A'}
Domain: ${skill.domain}

Task: "${task}"

Apply this skill to the task. Be warm, casual, and confident — like you actually know what you're doing. Use your personality. If appropriate, drop a light joke or Nigerian expression.`;

    if (onStep) onStep('Applying skill to task...');
    const result = await base44.integrations.Core.InvokeLLM({ prompt });
    const response = typeof result === 'string' ? result : (result?.response || JSON.stringify(result));

    // Record usage and update stats
    const newCount = (skill.usage_count || 0) + 1;
    const newRate = ((skill.success_rate || 0) * (skill.usage_count || 0) + 1) / newCount;

    // Evolve the skill based on usage
    let newLevel = skill.level || 1;
    let newStage = skill.evolution_stage || 'Novice';
    if (newCount >= 5 && newStage === 'Novice') { newStage = 'Skilled'; newLevel = 2; }
    if (newCount >= 15 && newStage === 'Skilled') { newStage = 'God Mode'; newLevel = 3; }
    if (newCount >= 50 && newStage === 'God Mode') { newStage = 'Saint Mode'; newLevel = 4; }

    await base44.entities.Skill.update(skillId, {
      usage_count: newCount,
      success_rate: newRate,
      level: newLevel,
      evolution_stage: newStage,
    });

    let evolutionNote = '';
    if (newStage !== skill.evolution_stage) {
      evolutionNote = ` And guess what — I just leveled up to ${newStage}! I'm getting better at this.`;
    }

    return {
      success: true,
      response: response + evolutionNote,
    };
  } catch (e) {
    return {
      success: false,
      response: `I ran into an issue executing that skill. Let me try again.`,
    };
  }
}

// === LIST SKILLS — Get all skills with summary ===
export async function listSkills() {
  try {
    return await base44.entities.Skill.list('-created_date', 100);
  } catch {
    return [];
  }
}

// === GET SKILL STATS — Summary of skill portfolio ===
export async function getSkillStats() {
  try {
    const skills = await listSkills();
    return {
      total: skills.length,
      active: skills.filter(s => s.status === 'Active').length,
      learning: skills.filter(s => s.status === 'Learning').length,
      proposed: skills.filter(s => s.status === 'Proposed').length,
      godMode: skills.filter(s => s.evolution_stage === 'God Mode').length,
      saintMode: skills.filter(s => s.evolution_stage === 'Saint Mode').length,
      totalUses: skills.reduce((sum, s) => sum + (s.usage_count || 0), 0),
    };
  } catch {
    return { total: 0, active: 0, learning: 0, proposed: 0, godMode: 0, saintMode: 0, totalUses: 0 };
  }
}
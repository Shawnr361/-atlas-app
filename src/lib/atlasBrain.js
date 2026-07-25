import { base44 } from '@/api/base44Client';

const MAX_MEMORIES = 8;

export async function loadBrainContext() {
  try {
    const [memories, goals, skills] = await Promise.all([
      base44.entities.MemoryLog.list('-created_date', MAX_MEMORIES).catch(() => []),
      base44.entities.Goal.filter({ status: 'In Progress' }).catch(() => []),
      base44.entities.Skill.list('-usage_count', 5).catch(() => []),
    ]);

    let context = '';
    if (memories.length > 0) {
      context += 'Recent things I learned or discussed with Taiwo:\n';
      memories.forEach(m => { context += `- ${m.title || m.description || ''}\n`; });
    }
    if (goals.length > 0) {
      context += '\nActive goals I am working on:\n';
      goals.forEach(g => { context += `- ${g.title} (${g.progress || 0}% done)\n`; });
    }
    if (skills.length > 0) {
      context += '\nMy most-used skills:\n';
      skills.forEach(s => { context += `- ${s.name} (used ${s.usage_count || 0} times, ${s.success_rate || 0}% success)\n`; });
    }
    return context.trim();
  } catch (e) {
    return '';
  }
}

export async function recordMemory({ title, description, eventType = 'Learning', domain = 'Mixed', impactScore = 50 }) {
  try {
    await base44.entities.MemoryLog.create({
      title,
      event_type: eventType,
      domain,
      description,
      impact_score: impactScore,
    });
  } catch (e) {}
}
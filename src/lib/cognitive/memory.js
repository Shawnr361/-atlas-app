// ============================================================
// LAYER 1: COGNITION — Memory Systems
// ============================================================
// 10 coexisting memory systems. Each has a distinct purpose.
// Ephemeral stores live in-memory; persistent stores use entities.
// The Memory Brain routes information to the appropriate system.
// Never delete memory automatically — Permanent Rule.
// ============================================================

import { base44 } from '@/api/base44Client';
import { recordMemoryRoute } from './state';

// Ephemeral in-memory stores
const workingMemory = new Map();
const conversationMemory = [];

// Entity-backed stores map to existing entities
const ENTITY_MAP = {
  longTerm: 'MemoryLog',
  episodic: 'MemoryLog',
  procedural: 'Skill',
  knowledge: 'KnowledgeNode',
  project: 'Goal',
};

export const MEMORY_SYSTEMS = [
  { id: 'working',     name: 'Working Memory',           type: 'ephemeral',  description: 'Current conversation context, active thoughts' },
  { id: 'conversation',name: 'Conversation Memory',      type: 'ephemeral',  description: 'Recent dialogue history' },
  { id: 'longTerm',    name: 'Long-Term Memory',         type: 'persistent', description: 'Persistent facts and knowledge' },
  { id: 'semantic',    name: 'Semantic Memory',          type: 'persistent', description: 'Conceptual relationships and meanings' },
  { id: 'episodic',    name: 'Episodic Memory',          type: 'persistent', description: 'Specific events and experiences' },
  { id: 'procedural',  name: 'Procedural Memory (Skills)',type: 'persistent', description: 'Learned skills and procedures' },
  { id: 'knowledge',   name: 'Knowledge Graph',          type: 'persistent', description: 'Connected concepts and relationships' },
  { id: 'file',        name: 'File Memory',              type: 'persistent', description: 'References to uploaded files and documents' },
  { id: 'device',      name: 'Device Memory',             type: 'persistent', description: 'Device state and capabilities' },
  { id: 'project',     name: 'Project Memory',           type: 'persistent', description: 'Project-specific context and goals' },
];

export async function storeMemory(systemId, data) {
  recordMemoryRoute(systemId);

  if (systemId === 'working') {
    const id = `wm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    workingMemory.set(id, { ...data, timestamp: Date.now() });
    return { id, system: 'working' };
  }

  if (systemId === 'conversation') {
    conversationMemory.push({ ...data, timestamp: Date.now() });
    if (conversationMemory.length > 50) conversationMemory.shift();
    return { id: `conv_${conversationMemory.length}`, system: 'conversation' };
  }

  const entityName = ENTITY_MAP[systemId];
  if (entityName) {
    try {
      const record = await base44.entities[entityName].create(data);
      return { id: record.id, system: systemId, entityId: record.id };
    } catch (e) {
      return { error: e.message, system: systemId };
    }
  }

  return { error: `Unknown memory system: ${systemId}` };
}

export async function retrieveMemory(systemId, query = {}) {
  if (systemId === 'working') {
    return Array.from(workingMemory.values()).filter(m =>
      !query || Object.entries(query).every(([k, v]) => m[k] === v)
    );
  }

  if (systemId === 'conversation') {
    return conversationMemory.filter(m =>
      !query || Object.entries(query).every(([k, v]) => m[k] === v)
    );
  }

  const entityName = ENTITY_MAP[systemId];
  if (entityName) {
    try {
      return await base44.entities[entityName].filter(query, '-created_date', 20);
    } catch { return []; }
  }

  return [];
}

export async function routeMemory(input, response, routing) {
  const routes = routing.memory_routes || ['conversation'];

  await storeMemory('conversation', { input, response });
  await storeMemory('working', { input, response });

  for (const route of routes) {
    if (route === 'longTerm' && response.length > 50) {
      const title = input.length > 80 ? input.substring(0, 77) + '...' : input;
      await storeMemory('longTerm', {
        title, description: response.substring(0, 500),
        domain: 'Mixed', event_type: 'Insight', impact_score: 50,
      });
    }
    if (route === 'episodic') {
      await storeMemory('episodic', {
        title: `Interaction ${new Date().toISOString().substring(0, 16)}`,
        description: `Input: ${input.substring(0, 200)} | Response: ${response.substring(0, 200)}`,
        domain: 'Mixed', event_type: 'Insight', impact_score: 50,
      });
    }
  }
}

export function getConversationHistory() {
  return conversationMemory.slice(-10);
}

export function clearWorkingMemory() {
  workingMemory.clear();
}

export function getMemoryStats() {
  return {
    working: workingMemory.size,
    conversation: conversationMemory.length,
  };
}
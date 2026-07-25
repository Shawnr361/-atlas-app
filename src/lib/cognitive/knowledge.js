// ============================================================
// LAYER 1: COGNITION — Knowledge Graph
// ============================================================
// Instead of storing isolated notes, represent knowledge as
// connected concepts. Enables better retrieval and reasoning
// across projects and domains.
// ============================================================

import { base44 } from '@/api/base44Client';

export async function addConcept(concept, description, domain, connections) {
  try {
    return await base44.entities.KnowledgeNode.create({
      concept, description, domain,
      connections: JSON.stringify(connections || []),
      confidence: 0.5, source: 'User', verified: false,
    });
  } catch { return null; }
}

export async function searchConcepts(query) {
  try {
    const all = await base44.entities.KnowledgeNode.list('-created_date', 100);
    if (!query) return all;
    const q = query.toLowerCase();
    return all.filter(n =>
      n.concept?.toLowerCase().includes(q) || n.description?.toLowerCase().includes(q)
    );
  } catch { return []; }
}

export async function getAllNodes() {
  try { return await base44.entities.KnowledgeNode.list('-created_date', 200); }
  catch { return []; }
}

export async function connectConcepts(sourceId, targetId, relationship) {
  try {
    const node = await base44.entities.KnowledgeNode.get(sourceId);
    let connections = [];
    try { connections = JSON.parse(node.connections || '[]'); } catch {}
    connections.push({ target: targetId, relationship });
    return await base44.entities.KnowledgeNode.update(sourceId, {
      connections: JSON.stringify(connections),
    });
  } catch { return null; }
}

export async function verifyConcept(id) {
  try {
    return await base44.entities.KnowledgeNode.update(id, { verified: true, confidence: 0.9 });
  } catch { return null; }
}

export function buildGraphData(nodes) {
  const graph = { nodes: [], edges: [] };
  const nodeMap = new Map();

  nodes.forEach(n => {
    nodeMap.set(n.id, n);
    graph.nodes.push({
      id: n.id,
      label: n.concept || 'Unknown',
      domain: n.domain || 'General',
      confidence: n.confidence || 0.5,
      verified: n.verified,
    });
  });

  nodes.forEach(n => {
    if (n.connections) {
      try {
        const conns = typeof n.connections === 'string' ? JSON.parse(n.connections) : n.connections;
        if (Array.isArray(conns)) {
          conns.forEach(c => {
            if (c.target && nodeMap.has(c.target)) {
              graph.edges.push({ source: n.id, target: c.target, label: c.relationship || 'related' });
            }
          });
        }
      } catch {}
    }
  });

  return graph;
}
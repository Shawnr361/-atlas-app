/**
 * ATLAS Specialist Finder — routes requests to the right specialist.
 *
 * Analyzes a user's request and matches it to the best specialist agent
 * from ATLAS's roster. Uses keyword/domain matching against the same
 * specialty categories defined in the AgentRecord entity.
 *
 * No fabrication — recommendations are based on real keyword analysis
 * and the actual specialist records in the database.
 */
import { base44 } from '@/api/base44Client';

const SPECIALIST_PROFILES = [
  {
    specialty: 'Software Engineer',
    keywords: ['code', 'coding', 'program', 'programming', 'bug', 'debug', 'api', 'function', 'component', 'react', 'javascript', 'python', 'software', 'app', 'application', 'deploy', 'build', 'frontend', 'backend', 'database', 'algorithm', 'script', 'repository', 'github', 'commit', 'refactor', 'architecture'],
    description: 'Handles code, software architecture, debugging, and technical implementation.',
  },
  {
    specialty: 'Product Designer',
    keywords: ['design', 'ui', 'ux', 'interface', 'layout', 'color', 'theme', 'wireframe', 'prototype', 'user experience', 'user interface', 'mockup', 'styling', 'css', 'tailwind', 'responsive', 'accessibility', 'visual', 'figma', 'branding'],
    description: 'Crafts interfaces, layouts, visual design, and user experience flows.',
  },
  {
    specialty: 'Research Scientist',
    keywords: ['research', 'study', 'experiment', 'hypothesis', 'analyze', 'analysis', 'science', 'scientific', 'paper', 'literature', 'data', 'correlation', 'causation', 'methodology', 'peer review', 'citation', 'theory', 'model', 'simulation'],
    description: 'Conducts research, experiments, and scientific analysis.',
  },
  {
    specialty: 'Security Auditor',
    keywords: ['security', 'vulnerability', 'vulnerable', 'exploit', 'hack', 'hacking', 'penetration', 'pentest', 'audit', 'compliance', 'encryption', 'auth', 'authentication', 'authorization', 'owasp', 'malware', 'breach', 'threat', 'risk assessment', 'secure'],
    description: 'Audits security, identifies vulnerabilities, and ensures compliance.',
  },
  {
    specialty: 'Financial Planner',
    keywords: ['finance', 'financial', 'budget', 'budgeting', 'investment', 'invest', 'revenue', 'expense', 'profit', 'loss', 'tax', 'cash flow', 'forecast', 'financial plan', 'roi', 'cost', 'pricing', 'valuation', 'audit trail', 'fiscal'],
    description: 'Manages budgets, forecasts, investments, and financial planning.',
  },
  {
    specialty: 'Teacher',
    keywords: ['teach', 'learn', 'explain', 'tutorial', 'lesson', 'course', 'education', 'educational', 'guide', 'instruction', 'curriculum', 'study', 'homework', 'quiz', 'exam', 'knowledge', 'concept', 'understand', 'breakdown'],
    description: 'Creates educational content, tutorials, and learning materials.',
  },
  {
    specialty: 'Data Analyst',
    keywords: ['data', 'analytics', 'report', 'dashboard', 'metrics', 'kpi', 'statistics', 'statistical', 'trends', 'insights', 'visualization', 'chart', 'graph', 'spreadsheet', 'excel', 'csv', 'analysis', 'summarize', 'reporting'],
    description: 'Analyzes data, builds reports, and extracts actionable insights.',
  },
  {
    specialty: 'Data Engineer',
    keywords: ['pipeline', 'etl', 'data pipeline', 'data warehouse', 'ingestion', 'transformation', 'schema', 'migration', 'infrastructure', 'data pipeline', 'airflow', 'spark', 'hadoop', 'data lake', 'data integration', 'batch', 'streaming'],
    description: 'Builds data pipelines, infrastructure, and ETL processes.',
  },
  {
    specialty: 'Data Scientist',
    keywords: ['machine learning', 'ml', 'ai model', 'model', 'neural', 'deep learning', 'predict', 'prediction', 'forecast', 'nlp', 'natural language', 'classification', 'regression', 'clustering', 'training', 'dataset', 'feature', 'tensorflow', 'pytorch'],
    description: 'Builds ML models, predictions, and AI-driven insights.',
  },
];

/**
 * Detects if the user is asking ATLAS to find/recommend a specialist.
 */
export function detectSpecialistFinderIntent(text) {
  const q = text.toLowerCase();
  if (/\b(who (should|can|could)\s+(handle|do|work on))\b/.test(q)) return true;
  if (/\b(which|what)\s+(specialist|agent|expert)\b/.test(q)) return true;
  if (/\b(find|assign|route)\s+(me\s+)?(a |the )?(specialist|agent|expert)\b/.test(q)) return true;
  if (/\b(best|right)\s+(specialist|agent|expert|person)\s+(for|to)\b/.test(q)) return true;
  if (/\b(who'?s (the )?best (at|for))\b/.test(q)) return true;
  if (/\b(who (is|would be) best)\b/.test(q)) return true;
  if (/\b(specialist (finder|finder|recommend|for))\b/.test(q)) return true;
  return false;
}

/**
 * Analyzes the request and returns the best-matching specialist profile.
 * Returns { specialty, description, confidence, matchedKeywords, score }.
 */
export function findBestSpecialist(text) {
  const q = text.toLowerCase();
  let bestMatch = null;
  let bestScore = 0;

  for (const profile of SPECIALIST_PROFILES) {
    let score = 0;
    const matched = [];

    for (const kw of profile.keywords) {
      if (q.includes(kw)) {
        score += kw.length > 6 ? 3 : 2; // longer keywords are more specific
        matched.push(kw);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = {
        specialty: profile.specialty,
        description: profile.description,
        confidence: Math.min(100, Math.round((score / 10) * 100)),
        matchedKeywords: matched,
        score,
      };
    }
  }

  return bestMatch || {
    specialty: 'General',
    description: 'Handles general-purpose tasks that don\'t fit a specific specialty.',
    confidence: 0,
    matchedKeywords: [],
    score: 0,
  };
}

/**
 * Full specialist finder execution — analyzes the request, finds the best
 * specialist, checks if one exists in the database, and returns a recommendation.
 */
export async function executeSpecialistFinder(text, onStep) {
  onStep('Analyzing your request...');

  const match = findBestSpecialist(text);

  onStep(`Matching to specialist: ${match.specialty}...`);

  // Check if we have an active specialist of this type in the database
  let specialist = null;
  try {
    const agents = await base44.entities.AgentRecord.filter({
      specialty: match.specialty,
      status: ['Active', 'Idle'],
    });
    if (agents && agents.length > 0) {
      // Pick the best performer
      specialist = agents.sort((a, b) => (b.performance_score || 0) - (a.performance_score || 0))[0];
    }
  } catch (_e) {
    // Non-blocking — we can still recommend even without a DB match
  }

  onStep('Building recommendation...');

  const parts = [];
  parts.push(`Based on your request, the best specialist is a **${match.specialty}**.`);
  parts.push(match.description);

  if (match.matchedKeywords.length > 0) {
    parts.push(`Matched on: ${match.matchedKeywords.slice(0, 8).join(', ')}.`);
  }

  if (match.confidence > 0) {
    parts.push(`Match confidence: ${match.confidence}%.`);
  }

  if (specialist) {
    const taskInfo = specialist.current_task ? ` Currently working on: "${specialist.current_task}".` : '';
    parts.push(`\nYou have an available ${match.specialty}: **${specialist.name}** (performance: ${specialist.performance_score || 'unrated'}, ${specialist.tasks_completed || 0} tasks completed).${taskInfo} I can assign this task to them.`);
  } else {
    parts.push(`\nNo ${match.specialty} specialist is currently active in your roster. I can create one for you — just say "create a ${match.specialty} specialist".`);
  }

  const response = parts.join('\n\n');

  return {
    response,
    content: {
      type: 'text',
      content: response,
      caption: `Specialist Recommendation: ${match.specialty}`,
    },
  };
}
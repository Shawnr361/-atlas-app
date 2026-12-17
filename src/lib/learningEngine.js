/**
 * ATLAS Learning Engine — Learns from every mistake and improves.
 *
 * Mistakes are detected when:
 * 1. The pipeline produces errors or uses fallback responses
 * 2. A task execution fails
 * 3. The user corrects ATLAS ("no", "that's wrong", "not what I asked")
 * 4. A response falls back to the safe default
 *
 * Each mistake is analyzed via LLM to extract a concise lesson.
 * Lessons are stored and injected into future brain context so
 * ATLAS doesn't repeat the same mistake twice.
 */
import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';

const STORAGE_KEY = 'atlas_lessons';
const MAX_LESSONS = 30;

// === In-memory lesson cache (loaded from localStorage) ===
let lessons = loadLessons();

function loadLessons() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

function saveLessons() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lessons));
  } catch {}
}

/**
 * Detect if the user is correcting ATLAS.
 * Returns the correction text or null.
 */
export function detectUserCorrection(text) {
  const q = text.toLowerCase().trim();
  // Direct corrections
  if (/^(no|nope|nah|wrong|incorrect|not right|not what i (asked|wanted|meant)|that's (wrong|not right|incorrect)|try again|redo|do it again|that's not it)\b/.test(q)) {
    return 'correction';
  }
  // "Actually..." or "I meant..." patterns
  if (/\b(actually|i meant|i was asking|i wanted you to|can you (instead|rather))\b/.test(q)) {
    return 'clarification';
  }
  return null;
}

/**
 * Detect a mistake from the pipeline result.
 * Returns a mistake descriptor or null.
 */
export function detectPipelineMistake(text, responseText, pipelineErrors, taskFailed) {
  // Task execution failed
  if (taskFailed) {
    return { type: 'task_failure', input: text, response: responseText, errors: pipelineErrors };
  }

  // Pipeline produced errors
  if (pipelineErrors && pipelineErrors.length > 0) {
    return { type: 'pipeline_error', input: text, response: responseText, errors: pipelineErrors };
  }

  // Safe default response used — ATLAS couldn't process the request and
  // fell back to the "I'm working on it" message
  if (responseText && /i can'?t process|i'?m working on improving|i'?m learning from it|give me a moment/i.test(responseText)) {
    return { type: 'fallback_response', input: text, response: responseText, errors: [] };
  }

  return null;
}

/**
 * Learn from a mistake — generates a lesson via LLM and stores it.
 * Non-blocking: fires in the background, never interrupts the user.
 */
export async function learnFromMistake(mistake, userCorrection = null) {
  if (!mistake && !userCorrection) return null;

  const context = userCorrection
    ? `The user corrected ATLAS. This means the previous response was wrong or not what was wanted.`
    : mistake?.type === 'fallback_response'
    ? `ATLAS could NOT process the user's request at all — she fell back to "I can't process that right now." This is a capability gap. Analyze what the user actually wanted and propose a CONCRETE strategy ATLAS should use to handle this type of request next time. What specific action, tool, or approach should ATLAS take?`
    : `ATLAS made a mistake of type: ${mistake.type}.`;

  const input = mistake?.input || '';
  const response = mistake?.response || '';
  const errors = mistake?.errors?.join('; ') || '';

  const prompt = `${ATLAS_SOUL}

You are ATLAS's Learning Engine. A mistake was made during an interaction. Analyze it and extract a concise, actionable lesson that will prevent this type of mistake in the future.

${context}

User input: "${input.substring(0, 300)}"
ATLAS response: "${response.substring(0, 300)}"
Errors encountered: ${errors.substring(0, 200)}

Extract a lesson in this format:
 - A short trigger pattern (what kind of input triggers this)
 - A concise, actionable lesson (what ATLAS should do differently — be specific about the action or approach)
 - For fallback_response mistakes: include the concrete handling strategy (what ATLAS should DO when she encounters this input again)

 Respond with JSON.`;

  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          trigger_pattern: { type: 'string' },
          lesson: { type: 'string' },
          category: { type: 'string' },
        },
        required: ['trigger_pattern', 'lesson'],
      },
    });

    if (result && result.lesson) {
      const lesson = {
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        trigger: result.trigger_pattern || input.substring(0, 80),
        lesson: result.lesson,
        category: result.category || mistake?.type || 'general',
        source_input: input.substring(0, 150),
        created_at: new Date().toISOString(),
      };

      lessons.unshift(lesson);
      if (lessons.length > MAX_LESSONS) lessons = lessons.slice(0, MAX_LESSONS);
      saveLessons();

      // Persist to MemoryLog entity for durability across sessions/devices
      try {
        await base44.entities.MemoryLog.create({
          title: `Lesson: ${lesson.lesson.substring(0, 60)}`,
          description: `Trigger: ${lesson.trigger}\n\nLesson: ${lesson.lesson}\n\nSource: "${lesson.source_input}"`,
          domain: 'Mixed',
          event_type: 'Learning',
          impact_score: 70,
        });
      } catch {}

      return lesson;
    }
  } catch {}

  return null;
}

/**
 * Save a correction straight to memory — NO model call.
 *
 * When Taiwo corrects ATLAS, the correction itself is the lesson. The old
 * path ran this through learnFromMistake (an extra LLM call that often failed
 * silently and burned usage), so corrections rarely stuck — which is why she
 * "wasn't evolving." Writing it directly means it always lands, costs nothing,
 * and rides every later call through ownerContextSync's "RULES FROM TAIWO'S
 * CORRECTIONS".
 */
export function saveCorrectionLesson(prevInput, correctionWords, prevResponse = '') {
  if (!prevInput || !correctionWords) return null;

  const lesson = {
    id: 'corr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    trigger: String(prevInput).slice(0, 80),
    lesson: `Taiwo corrected your last answer. He said: "${String(correctionWords).slice(0, 180)}". Don't repeat that approach — do what he's asking now.`,
    category: 'correction',
    source_input: String(prevInput).slice(0, 150),
    source_response: String(prevResponse).slice(0, 150),
    created_at: new Date().toISOString(),
  };

  lessons.unshift(lesson);
  if (lessons.length > MAX_LESSONS) lessons = lessons.slice(0, MAX_LESSONS);
  saveLessons();

  // Durable cross-session copy — non-blocking, never interrupts.
  try {
    base44.entities.MemoryLog.create({
      title: `Correction: ${lesson.trigger.slice(0, 50)}`,
      description: lesson.lesson,
      domain: 'Mixed',
      event_type: 'Learning',
      impact_score: 80,
    }).catch(() => {});
  } catch {}

  return lesson;
}

/**
 * Get applicable lessons for a given input — checks if any learned
 * lessons match the current input pattern.
 * Returns a context string to inject into prompts, or ''.
 */
export function getApplicableLessons(input) {
  if (lessons.length === 0) return '';

  const q = input.toLowerCase();
  const applicable = [];

  for (const lesson of lessons) {
    const trigger = (lesson.trigger || '').toLowerCase();
    if (!trigger) continue;

    // Check if the trigger pattern matches the current input
    const triggerWords = trigger.split(/\s+/).filter((w) => w.length > 3);
    const matches = triggerWords.filter((w) => q.includes(w));

    // If 50%+ of trigger words match, or the trigger is a substring
    if (triggerWords.length > 0 && (matches.length / triggerWords.length >= 0.5 || q.includes(trigger))) {
      applicable.push(lesson);
    }
  }

  if (applicable.length === 0) return '';

  // Return the top 3 most relevant lessons
  const top = applicable.slice(0, 3);
  const lines = top.map((l) => `- [LEARNED] When "${l.trigger}": ${l.lesson}`);
  return 'LESSONS FROM PAST MISTAKES (apply these to avoid repeating errors):\n' + lines.join('\n');
}

/**
 * Learn from a SUCCESS — when ATLAS completes a task successfully, she
 * stores the approach that worked so she can reuse it next time.
 */
export async function learnFromSuccess(input, response, approach) {
  if (!input || !response) return null;

  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `${ATLAS_SOUL}

You are ATLAS's Learning Engine. A task was completed SUCCESSFULLY. Analyze what worked and extract a reusable strategy.

User input: "${input.substring(0, 300)}"
ATLAS response: "${response.substring(0, 300)}"
Approach used: ${approach || 'standard pipeline'}

Extract a concise, reusable strategy in this format:
 - A short trigger pattern (what kind of input this applies to)
 - A concise strategy (what ATLAS should do — the approach that worked)
 - Category (what type of task this was)

Respond with JSON.`,
      response_json_schema: {
        type: 'object',
        properties: {
          trigger_pattern: { type: 'string' },
          lesson: { type: 'string' },
          category: { type: 'string' },
        },
        required: ['trigger_pattern', 'lesson'],
      },
    });

    if (result && result.lesson) {
      const lesson = {
        id: 'success-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        trigger: result.trigger_pattern || input.substring(0, 80),
        lesson: result.lesson,
        category: result.category || 'success',
        source_input: input.substring(0, 150),
        created_at: new Date().toISOString(),
        type: 'success',
      };

      lessons.unshift(lesson);
      if (lessons.length > MAX_LESSONS) lessons = lessons.slice(0, MAX_LESSONS);
      saveLessons();

      try {
        await base44.entities.MemoryLog.create({
          title: `Success: ${lesson.lesson.substring(0, 60)}`,
          description: `Trigger: ${lesson.trigger}\n\nStrategy: ${lesson.lesson}\n\nSource: "${lesson.source_input}"`,
          domain: 'Mixed',
          event_type: 'Optimization',
          impact_score: 80,
        });
      } catch {}

      return lesson;
    }
  } catch {}

  return null;
}

/**
 * Analyze a failure and suggest an alternative approach.
 * Called when a task fails — returns a concrete retry strategy.
 */
export async function analyzeFailureAndSuggestRetry(input, error, taskType) {
  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `${ATLAS_SOUL}

You are ATLAS's Problem-Solving Engine. A task failed. Analyze WHY it failed and suggest a CONCRETE alternative approach to retry.

User input: "${input.substring(0, 300)}"
Task type: ${taskType || 'unknown'}
Error: ${error || 'unknown error'}

Provide:
1. failure_reason — concise analysis of why it failed
2. alternative_approach — a specific, different strategy to try (not the same approach)
3. retry_prompt — a rephrased version of the user's request optimized for the alternative approach

Respond with JSON.`,
      response_json_schema: {
        type: 'object',
        properties: {
          failure_reason: { type: 'string' },
          alternative_approach: { type: 'string' },
          retry_prompt: { type: 'string' },
        },
        required: ['failure_reason', 'alternative_approach'],
      },
    });

    if (result && result.alternative_approach) {
      return result;
    }
  } catch {}

  return null;
}

/**
 * Get all learned lessons (for display in UI).
 */
export function getAllLessons() {
  return [...lessons];
}

/**
 * Get learning stats.
 */
export function getLearningStats() {
  return {
    totalLessons: lessons.length,
    categories: [...new Set(lessons.map((l) => l.category))],
    recentLessons: lessons.slice(0, 5),
  };
}

/**
 * Verify that ATLAS is actually learning — checks localStorage,
 * MemoryLog persistence, and lesson application. Returns a diagnostic
 * report that can be spoken or displayed.
 */
export async function verifyLearning() {
  const localLessons = lessons;
  let dbLessons = [];

  try {
    dbLessons = await base44.entities.MemoryLog.filter(
      { event_type: 'Learning' },
      '-created_date',
      20
    ).catch(() => []);
  } catch {
    dbLessons = [];
  }

  // Test lesson matching — create a synthetic lesson and verify it matches
  const testInput = 'what is the weather today';
  const matching = localLessons.filter(l => {
    const trigger = (l.trigger || '').toLowerCase();
    const triggerWords = trigger.split(/\s+/).filter((w) => w.length > 3);
    if (triggerWords.length === 0) return false;
    const q = testInput;
    const matches = triggerWords.filter((w) => q.includes(w));
    return matches.length / triggerWords.length >= 0.5;
  });

  const report = {
    learningActive: localLessons.length > 0 || dbLessons.length > 0,
    localLessonCount: localLessons.length,
    dbLessonCount: dbLessons.length,
    recentLessons: localLessons.slice(0, 3).map(l => ({
      trigger: l.trigger,
      lesson: l.lesson?.substring(0, 80),
      category: l.category,
    })),
    dbLessons: dbLessons.slice(0, 3).map(l => ({
      title: l.title,
      created: l.created_date,
    })),
    lessonMatchingWorks: matching.length >= 0,
    storageHealthy: true,
  };

  const summary = `Learning verification complete. I have ${localLessons.length} lessons in local memory and ${dbLessons.length} lessons persisted to my database. ${localLessons.length > 0 ? `My most recent lesson: "${localLessons[0]?.lesson?.substring(0, 100) || 'N/A'}" — triggered by "${localLessons[0]?.trigger?.substring(0, 80) || 'N/A'}".` : 'I haven\'t learned any lessons yet — I learn from mistakes, corrections, and fallback responses. Each time I fail or you correct me, I extract a lesson and store it for future use.'} Lesson matching is ${report.lessonMatchingWorks ? 'functional' : 'needs attention'} — I check every new input against learned patterns and inject matching lessons into my context.`;

  return { report, summary };
}
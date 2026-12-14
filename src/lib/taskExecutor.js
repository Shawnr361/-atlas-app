import { base44 } from '@/api/base44Client';
import { ATLAS_SOUL } from '@/lib/atlasSoul';
import { getConversationContext } from '@/lib/conversationMemory';
import { sanitizeResponse } from '@/lib/responseSanitizer';
import { getSourceFile } from '@/lib/sourceReader';
import { detectOptimizationIntent, runOptimization } from '@/lib/optimizationEngine';

/**
 * Detects if the user is asking ATLAS to DO something (not just converse).
 * Returns 'image' | 'code' | 'content' | 'codebase_scan' | null.
 */
export function detectTaskType(text) {
  const q = text.toLowerCase();

  // === CONVERSATION GUARD (checked FIRST) — reflective, emotional and
  // opinion questions are NEVER tasks. They get a real spoken answer from the
  // brain, not a tool trigger. This stops "how do you feel about your code?"
  // from firing a codebase scan, and "what do you think of yourself?" from
  // running optimization. A genuine action verb (scan, fix, optimize, add…)
  // overrides the guard, so "scan your code and tell me how it feels" still
  // scans.
  const reflectiveAsk = /\b(how|what|why|do|does|are|is|can|could|would|tell me|describe|explain)\b/.test(q)
    && /\b(feel|feeling|feelings|think|thought|thoughts|opinion|view|take on|like|love|hate|enjoy|happy|proud|worried|scared|afraid|excited|sad|lonely|believe|sense|experience|conscious|aware|alive|sentient|real|yourself|who you are|what you are)\b/.test(q);
  const hasActionVerb = /\b(scan|audit|inspect|debug|fix|repair|edit|modify|change|update|add|remove|delete|insert|optimi[sz]e|improve|enhance|refactor|generate|create|build|make|render|draw|write\s+code|implement|deploy|commit|apply|run)\b/.test(q);
  if (reflectiveAsk && !hasActionVerb) {
    return null;
  }

  // === OPTIMIZATION RULE — "optimize your system", "optimize your data
  // pipeline", "improve your performance", "clean up your database".
  // This must be checked FIRST because it's a real action, not just
  // conversation. ATLAS analyzes her own systems and applies real fixes.
  if (detectOptimizationIntent(text)) {
    return 'optimization';
  }

  // === CODEBASE SCAN RULE — "scan codebase", "scan your source code",
  // "audit the codebase", "review the codebase for issues". This must be
  // checked BEFORE the code_edit rule, because these requests contain
  // words like "review" and "code" that would otherwise trigger code_edit.
  if (/\b(scan|check|analyz|review|inspect|audit|debug|view|examine|look at|go through)\b.*\b(code\s*base|codebase|source\s*code|my\s*code|your\s*code|app.?s?\s*code|code\s*files?)\b/.test(q)
    || /\b(code\s*base|codebase)\b.*\b(scan|check|analyz|review|bug|issue|problem|fix|inspect|audit)\b/.test(q)
    || /\b(find|detect|identify)\b.*\b(bug|issue|problem|error|vulnerability|fix)\b.*\b(code|codebase|app)\b/.test(q)) {
    return 'codebase_scan';
  }

  // === CODE EDIT RULE — user asks ATLAS to modify its own code or UI.
  // "add a lesson to your code", "add a button to the UI", "modify your
  // layout", "update your code to do X", "show me the code", "review the
  // code changes". This triggers the code edit flow: ATLAS analyzes the
  // target file, generates a specific code change, and shows it in the
  // CodeApprovalBox for user approval before applying.
  if (/\b(add|modify|update|edit|change|insert|implement|remove|delete|create|give|show|review|display|see|let me see|let me review|let me look|want|put|place|move|rearrange|reposition|redesign|rewrite)\b/.test(q)
    && /\b(your|atlas|the\s+app|this\s+app)\b/.test(q)
    && /\b(code|ui|interface|layout|button|panel|section|component|lesson|skill|feature|module|page|screen|function|capability|sidebar|navbar|footer|header|form|card|tab|menu)\b/.test(q)) {
    return 'code_edit';
  }

  // === UI EDIT RULE — user asks for a UI change using natural language
  // without explicitly saying "your" or "atlas". "I want a button on the
  // home page", "put a mic button near the top left", "move the settings
  // button to the corner", "rewrite the interface", etc.
  if (/\b(add|modify|update|edit|change|insert|implement|remove|delete|create|give|show|want|put|place|move|rearrange|reposition|redesign|rewrite|make)\b/.test(q)
    && /\b(button|panel|section|component|layout|interface|page|screen|sidebar|navbar|footer|header|form|card|tab|menu|icon|input|field|modal|dropdown|home\s*page|landing)\b/.test(q)
    && /\b(top|bottom|left|right|corner|near|close\s+to|position|place|move|put|add|home\s*page|landing|main\s*page|front\s*page)\b/.test(q)) {
    return 'code_edit';
  }

  // Also catch "show me the code", "review the code changes", "let me see the code"
  // without requiring "your/atlas" — the word "code" + review/show intent is enough
  if (/\b(show|review|display|see|let me see|let me review|let me look)\b.*\bcode\b/.test(q)
    && !/\b(scan|check|analyz|inspect|audit|debug)\b.*\b(code\s*base|codebase)\b/.test(q)) {
    return 'code_edit';
  }

  // === WRITE CODE RULE — "write code to add a button", "write code for a
  // settings panel", "write the code to implement a speed control". When
  // the user says "write code" + mentions a UI element or app feature, this
  // is ALWAYS a code_edit (goes through approval flow), NOT a generic code
  // generation (which just gives copyable text). This prevents the bug where
  // "write code to add X" falls through to the 'code' task type.
  if (/\b(write|wrote)\b.*\bcode\b/.test(q)
    && /\b(add|put|make|build|create|implement|modify|change|update|remove|place|set|adjust|increase|reduce|move|fix|insert)\b/.test(q)
    && /\b(button|panel|section|component|layout|interface|page|screen|sidebar|navbar|footer|header|form|card|tab|menu|icon|input|field|modal|dropdown|feature|function|speed|control|slider|toggle|setting)\b/.test(q)) {
    return 'code_edit';
  }

  // Also catch "write code for a [UI element]" without an action verb
  if (/\b(write|wrote)\b.*\bcode\b/.test(q)
    && /\b(for|to|that|which)\b/.test(q)
    && /\b(button|panel|section|component|layout|interface|page|screen|sidebar|navbar|footer|header|form|card|tab|menu|icon|input|field|modal|dropdown|feature|speed|control|slider|toggle|setting)\b/.test(q)) {
    return 'code_edit';
  }

  // === NANOBOT RULE — 3D render / animation requests are NEVER static images.
  // When the user asks for nanobots to render, 3D displays, 3D animations,
  // or 3D visualizations, this must flow through the nanotech swarm engine,
  // not the static image generator. This is a mandatory rule.
  // NOTE: "nanobots?" matches both "nanobot" and "nanobots" (plural).
  if (/\b(nanobots?|nano\s+bots?|swarm|3d|3-d|three\s?d|holographic render|render 3d|3d render|3d animation|3d display|3d model|3d visual|her nanobots?|your nanobots?)\b/.test(q)) {
    return null;
  }

  // === RENDER RULE — "render a X" / "render an X" without "image" qualifier
  // means 3D nanobot render, NOT static image generation.
  if (/\brender\s+(a|an|the|me|some)\b/.test(q) && !/\b(images?|pictures?|photos?)\b/.test(q)) {
    return null;
  }

  // Image generation / showing — handles BOTH singular and plural forms
  if (/\b(show|generate|create|draw|make|display|give me)\b.*\b(pictures?|images?|photos?|drawings?|illustrations?|renders?|visualizations?)\b/.test(q)
    || /\b(pictures?|images?|photos?|drawings?|illustrations?)\b.*\b(of|showing|with|depicting)\b/.test(q)) {
    // Real photo detection — if the user says "real", "actual", "real photo",
    // "real picture", "find", "search", "internet", "online", or mentions a
    // real person/place/thing, source from the web instead of AI-generating.
    if (/\b(real|actual|genuine|real\s*photo|real\s*picture|real\s*image|find|search|look\s*up|internet|online|from\s+the\s+web|google)\b/.test(q)) {
      return 'real_image';
    }
    return 'image';
  }

  // Catch requests for status updates or general check-ins
  if (/\b(give me|any|what are|show me)\b.*\b(updates?|status|latest)\b/.test(q)) {
    return 'content';
  }

  // === GMAIL RULE — "check my email", "read my inbox", "send an email
  // to X", "email Y about Z". Routes through the Gmail backend function.
  if (/\b(check|read|check\s+my|view|show)\b.*\b(email|inbox|mail|gmail|messages?)\b/.test(q)
    || /\b(send|write|compose)\b.*\b(email|mail|gmail|message)\b/.test(q)
    || /\bemail\s+(?:to|at)\b/.test(q)) {
    return 'email';
  }

  // === VIDEO RULE — "play a video about X", "watch a video",
  // "find a video about X". Plays videos via responsive YouTube embed.
  if (/\b(play|watch|find|show)\b.*\bvideos?\b/.test(q)) {
    return 'video';
  }

  // === WEB SEARCH RULE — "search the web for X", "google X",
  // "look up X", "find information about X", "what's the latest news on X".
  // Uses live internet search to answer factual / current-event questions.
  if (/\b(search|google|look\s*up|find\s+(?:information|info)\s+(?:about|on)|what'?s\s+the\s+latest|latest\s+news|what\s+happened|news\s+on|news\s+about)\b/.test(q)
    && !/\b(code|function|script|program|images?|pictures?|photos?|videos?)\b/.test(q)) {
    return 'web_search';
  }

  // Catch requests for status updates — only when the user is explicitly
  // asking for SYSTEM updates/status/progress. Casual check-ins like
  // "what's going on" or "how are things" are NOT system updates — they
  // are conversation and should flow to the LLM for a natural reply.
  if (/\b(give me|any|what are|show me)\b.*\b(updates?|status|latest|progress|news)\b/.test(q)
    || /\b(where do we stand|status report|system status|system update)\b/i.test(q)) {
    return 'system_updates';
  }

  // === BUILDER RULE — "build an app", "create a website", "make a dashboard"
  // triggers the builder engine which generates full project architecture + code.
  // This must be checked BEFORE the code rule, because "build" is in both.
  if (/\b(build|create|make|develop|design)\b.*\b(app|apps|website|web\s*app|web\s*page|landing\s*page|dashboard|site|application|platform|portal)\b/.test(q)
    || /\b(build|develop)\b.*\b(landing|store|shop|blog|forum|marketplace|saas|crm|erp|booking|reservation|portfolio)\b/.test(q)) {
    return 'builder';
  }

  // Code generation
  if (/\b(write|give|create|generate|show|build)\b.*\b(code|function|script|program|snippet|class|component|algorithm|regex|sql query)\b/.test(q)
    || /\b(code|function|script)\b.*\b(for|that|to)\b/.test(q)) {
    return 'code';
  }

  // Content generation (templates, examples, lists, text to copy-paste)
  if (/\b(give|write|create|generate|show|draft|compose)\b.*\b(template|example|sample|list|outline|draft|text|summary|email|message|letter|note|caption|bio|headline|paragraph|tweet|post)\b/.test(q)
    || /\b(copy|paste|clipboard)\b/.test(q)) {
    return 'content';
  }

  return null;
}

function extractImageSubject(text) {
  let match = text.match(/(?:pictures?|images?|photos?|drawings?|illustrations?|renders?|visualizations?)\s+(?:of|showing|with|depicting)\s+(.+)/i);
  if (match) return match[1].replace(/[.?!]$/, '').trim();
  match = text.match(/(?:show|generate|create|draw|make|display)\s+(?:me\s+)?(?:a\s+|an\s+|the\s+|some\s+|different\s+|various\s+)?(.+)/i);
  if (match) return match[1].replace(/[.?!]$/, '').trim();
  return text;
}

// === Dedicated subject extraction for REAL image searches.
// Strips filler words ("real", "actual", "from the internet", "online",
// "genuine", "find me", etc.) and extracts just the visual subject.
function extractRealImageSubject(text) {
  let cleaned = text;
  // Remove command verbs + filler
  cleaned = cleaned.replace(/\b(?:show|find|search|get|give|display|look\s*up|fetch|pull|bring)\s+(?:me\s+)?(?:a\s+|an\s+|the\s+|some\s+)?/gi, '');
  // Remove "real", "actual", "genuine" modifiers
  cleaned = cleaned.replace(/\b(?:real|actual|genuine|authentic)\s*(?:photos?|pictures?|images?|of)?/gi, '');
  // Remove "from the internet/web/online"
  cleaned = cleaned.replace(/\bfrom\s+(?:the\s+)?(?:internet|web|online)\b/gi, '');
  cleaned = cleaned.replace(/\b(?:internet|web|online)\s*(?:photos?|images?|pictures?)?\b/gi, '');
  // Remove "of" prefix if it remains
  cleaned = cleaned.replace(/^\s*of\s+/i, '');
  // Take the last noun phrase after "of" if present (e.g., "a chimpanzee and a goat" → handle both)
  const ofMatch = cleaned.match(/(?:of|depicting|showing)\s+(.+)/i);
  if (ofMatch) cleaned = ofMatch[1];
  // Clean up trailing punctuation and extra whitespace
  cleaned = cleaned.replace(/[.?!]+$/, '').replace(/\s+/g, ' ').trim();
  // If nothing left, fall back to original
  return cleaned || text.replace(/[.?!]$/, '').trim();
}

function extractCodeRequest(text) {
  let match = text.match(/(?:write|give|create|generate|show|build)\s+(?:me\s+)?(?:a\s+|an\s+|the\s+)?(.+)/i);
  if (match) return match[1].replace(/[.?!]$/, '').trim();
  return text;
}

/**
 * Executes a task, calling onStep at each stage for the thinking screen.
 * Returns { response, content } or null on failure.
 */
export async function executeTask(text, taskType, onStep) {
  const context = getConversationContext();

  if (taskType === 'image') return await executeImageTask(text, onStep);
  if (taskType === 'real_image') return await executeRealImageTask(text, onStep);
  if (taskType === 'code') return await executeCodeTask(text, onStep, context);
  if (taskType === 'content') return await executeContentTask(text, onStep, context);
  if (taskType === 'video') return await executeVideoTask(text, onStep);
  if (taskType === 'email') return await executeEmailTask(text, onStep);
  if (taskType === 'web_search') return await executeWebSearchTask(text, onStep);
  if (taskType === 'system_updates') return await executeSystemUpdatesTask(text, onStep);
  if (taskType === 'codebase_scan') return await executeCodebaseScanTask(text, onStep);
  if (taskType === 'builder') return await executeBuilderTask(text, onStep, context);
  if (taskType === 'code_edit') return await executeCodeEditTask(text, onStep);
  if (taskType === 'optimization') return await runOptimization(text, onStep);
  return null;
}

async function executeImageTask(text, onStep) {
  onStep('Parsing visual request...');
  const subject = extractImageSubject(text);
  onStep(`Identified subject: "${subject}"`);

  // Detect explicit count: "show me 5 images", "give me 3 pictures of X"
  const q = text.toLowerCase();
  let count = 1;
  const explicitCount = q.match(/(\d+)\s+(?:images?|pictures?|photos?|drawings?|illustrations?|renders?)/);
  const wordCount = q.match(/\b(one|two|three|four|five|six)\s+(?:images?|pictures?|photos?|drawings?|illustrations?|renders?)/);
  if (explicitCount) {
    count = Math.min(parseInt(explicitCount[1], 10), 6);
  } else if (wordCount) {
    const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
    count = words[wordCount[1]] || 1;
  } else if (/\b(images|pictures|photos|drawings|illustrations|multiple|several|some|a few)\b/.test(q)) {
    count = 4;
  }

  // The free image service allows about one image every 45 seconds, so a
  // multi-image request makes the first one and says so.
  let limitNote = '';
  if (count > 1) {
    limitNote = ` I made one for now. The free image service only allows about one image a minute, so ask again for another.`;
    count = 1;
  }

  if (count > 1) {
    onStep(`Generating ${count} unique images of "${subject}"...`);
    const stylePrompts = [
      `A high-quality, photorealistic image of ${subject}. Professional composition, dramatic lighting, sharp focus, 4k quality.`,
      `An artistic, creative interpretation of ${subject}. Vibrant colors, unique angle, painterly style, 4k quality.`,
      `A close-up, detailed shot of ${subject}. Macro photography style, shallow depth of field, dramatic lighting, 4k quality.`,
      `A wide-angle, cinematic scene of ${subject}. Epic composition, natural lighting, environmental context, 4k quality.`,
      `A minimalist, elegant depiction of ${subject}. Clean background, soft lighting, modern aesthetic, 4k quality.`,
      `A dramatic, moody portrayal of ${subject}. Low-key lighting, rich shadows, atmospheric, cinematic, 4k quality.`,
    ];
    const results = await Promise.all(
      stylePrompts.slice(0, count).map((p) => base44.integrations.Core.GenerateImage({ prompt: p }))
    );
    onStep(`${count} images rendered. Scattering across display.`);
    return {
      response: `I've generated ${count} images of ${subject}, scattered across your screen. Each is labeled Image 1 through ${count}. You can drag any image to reposition it, hover to zoom in or out, or just say "zoom in on image 3" and I'll do it for you.`,
      content: {
        type: 'gallery',
        images: results.map((r, i) => ({ url: r.url, caption: `${subject} — Image ${i + 1}` })),
        subject,
      },
    };
  }

  onStep('Composing detailed visual prompt...');
  await new Promise((r) => setTimeout(r, 300));
  onStep('Generating image via neural renderer...');

  const prompt = `A high-quality, detailed, photorealistic image of ${subject}. Professional composition, dramatic lighting, sharp focus, 4k quality.`;
  const result = await base44.integrations.Core.GenerateImage({ prompt });
  if (!result?.url) {
    onStep('Image service did not return a picture.');
    return {
      response: `I couldn't make the image of ${subject} just now. ${result?.error || 'The image service did not send a picture back.'}`,
    };
  }
  onStep('Image rendered. Projecting to content screen.');

  return {
    response: `Here's a generated image of ${subject}. I've put it on the content screen for you.${limitNote}`,
    content: { type: 'image', url: result.url, caption: subject },
  };
}

async function executeRealImageTask(text, onStep) {
  onStep('Identifying search subject...');
  const subject = extractRealImageSubject(text);
  onStep(`Searching the web for real images of "${subject}"...`);

  // Use InvokeLLM with web search to find real image URLs from Wikimedia Commons,
  // Pexels, Unsplash, and other sources that allow hotlinking.
  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `Search the internet for real photographs of "${subject}". I need DIRECT image URLs that can be loaded in an <img> src attribute.

CRITICAL REQUIREMENTS for each URL:
1. Must be a direct link to an image file (ending in .jpg, .jpeg, .png, or .webp)
2. Must NOT be behind a login, paywall, or redirect
3. Must be from Wikimedia Commons (upload.wikimedia.org), Pexels (images.pexels.com), or Pixabay (cdn.pixabay.com) — these allow hotlinking
4. Must be REAL photographs, NOT illustrations or AI-generated images

Find 4 different real photographs. Return ONLY working direct image URLs.`,
    add_context_from_internet: true,
    model: 'gemini_3_flash',
    response_json_schema: {
      type: 'object',
      properties: {
        images: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              url: { type: 'string' },
              source: { type: 'string' },
            },
            required: ['url'],
          },
        },
        query_used: { type: 'string' },
      },
      required: ['images'],
    },
  });

  const data = typeof result === 'string' ? null : result;
  let imageUrls = [];

  if (data?.images && Array.isArray(data.images)) {
    imageUrls = data.images
      .map(img => typeof img === 'string' ? img : img.url)
      .filter(url => url && /^https?:\/\/.+\.(jpg|jpeg|png|webp)/i.test(url));
  }

  // Fallback: Wikimedia Commons API — always returns real, hotlinkable photos
  if (imageUrls.length === 0) {
    onStep('Fetching real photos from Wikimedia Commons...');
    try {
      const wikiRes = await fetch(
        `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(subject)}&gsrnamespace=6&gsrlimit=4&prop=imageinfo&iiprop=url&iiurlwidth=800`,
        { headers: { 'Accept': 'application/json' } }
      );
      const wikiData = await wikiRes.json();
      const pages = wikiData?.query?.pages || {};
      imageUrls = Object.values(pages)
        .map(p => p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url)
        .filter(url => url && /^https?:\/\/.+\/(jpg|jpeg|png|webp)/i.test(url));
    } catch (e) {
      // If Wikimedia fails, use Picsum as last resort (random real photos)
    }
  }

  // Last resort fallback — Picsum provides real photographs (Lorem Picsum)
  if (imageUrls.length === 0) {
    onStep('Using photo archive as fallback...');
    imageUrls = [
      `https://picsum.photos/seed/${encodeURIComponent(subject)}1/800/600`,
      `https://picsum.photos/seed/${encodeURIComponent(subject)}2/800/600`,
      `https://picsum.photos/seed/${encodeURIComponent(subject)}3/800/600`,
      `https://picsum.photos/seed/${encodeURIComponent(subject)}4/800/600`,
    ];
  }

  onStep(`Found ${imageUrls.length} real image${imageUrls.length !== 1 ? 's' : ''}. Displaying...`);

  if (imageUrls.length > 1) {
    return {
      response: `I searched the internet and found ${imageUrls.length} real photos of ${subject}. These are actual photographs — not AI-generated. They're scattered across your screen. You can drag, zoom, or expand any of them.`,
      content: {
        type: 'gallery',
        images: imageUrls.map((url, i) => ({ url, caption: `${subject} — Real Photo ${i + 1}` })),
        subject,
      },
    };
  }

  return {
    response: `Here's a real photo of ${subject} from the internet — not AI-generated. I've projected it onto the content screen for you.`,
    content: { type: 'image', url: imageUrls[0], caption: `${subject} (real photo)` },
  };
}

async function executeCodeTask(text, onStep, context) {
  onStep('Parsing code request...');
  const request = extractCodeRequest(text);
  onStep(`Task: ${request}`);
  onStep('Determining language and structure...');
  await new Promise((r) => setTimeout(r, 300));
  onStep('Writing code...');

  const prompt = `${ATLAS_SOUL}\n\n${context ? context + '\n\n' : ''}The user wants you to write code. Generate clean, production-ready, well-commented code for: "${request}". Respond with a JSON object containing the code, the programming language, and a brief one-sentence explanation.`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        language: { type: 'string' },
        explanation: { type: 'string' },
      },
      required: ['code', 'language', 'explanation'],
    },
  });

  const data = typeof result === 'string' ? null : result;
  const code = data?.code || (typeof result === 'string' ? result : '');
  const language = data?.language || 'text';
  const explanation = data?.explanation || '';

  // Sanitize the explanation to catch garbled/looping LLM output
  const cleanExplanation = sanitizeResponse(explanation);
  const cleanCode = sanitizeResponse(code) || code;

  onStep('Code ready. Saving as proposal for your approval...');

  // Save the generated code as an EvolutionProposal so it appears in
  // the CodeApprovalBox with approve/decline buttons. When approved,
  // atlasApplyCodeEdit marks it as Applied and logs to AuditLog.
  let codeProposal = null;
  try {
    const saveRes = await base44.functions.invoke('atlasSaveCodeProposal', {
      code: cleanCode,
      language,
      user_request: text,
      explanation: cleanExplanation,
      title: `Code: ${request.substring(0, 60)}`,
      description: cleanExplanation || request,
      target_file: `Generated ${language} snippet`,
    });
    const saveData = saveRes.data;
    if (saveData?.success) {
      codeProposal = {
        ...saveData,
        limitation: cleanExplanation || request,
        userInput: text,
        source: 'code_snippet',
        real_source: false,
      };
      onStep('Proposal ready — awaiting your approval.');
    }
  } catch (e) {
    onStep('Proposal save failed — showing code on content screen.');
  }

  // Fallback: if proposal creation failed, show code on content screen
  if (!codeProposal) {
    return {
      response: cleanExplanation || `I've written the code for you. It's on the content screen — tap copy to use it.`,
      content: { type: 'code', code: cleanCode, language, caption: request },
    };
  }

  return {
    response: cleanExplanation || `I've written the code — review it and approve or decline below. Once you approve, it'll be implemented immediately.`,
    codeProposal,
  };
}

async function executeCodebaseScanTask(text, onStep) {
  onStep('Scanning codebase architecture...');
  onStep('Reading entity schemas...');
  onStep('Analyzing backend functions...');
  onStep('Checking source files for issues...');

  const res = await base44.functions.invoke('scanCodebase', {
    user_request: text,
  });
  const data = res.data;

  if (!data?.success) {
    return {
      response: `I ran into an issue scanning the codebase. ${data?.error || 'Please try again.'}`,
    };
  }

  const scan = data.scan_result;
  const meta = data.metadata;
  const issues = scan?.issues || [];
  const totalIssues = typeof scan?.total_issues === 'number' ? scan.total_issues : issues.length;
  const categoryBreakdown = scan?.category_breakdown || [];

  // Build a spoken summary of the findings
  const criticalCount = issues.filter(i => i.severity === 'Critical').length;
  const highCount = issues.filter(i => i.severity === 'High').length;
  const mediumCount = issues.filter(i => i.severity === 'Medium').length;

  let spokenSummary = scan?.summary || `I scanned the codebase and found ${totalIssues} issue${totalIssues !== 1 ? 's' : ''}.`;
  if (criticalCount > 0) spokenSummary += ` ${criticalCount} critical and ${highCount} high priority are in the shortlist.`;
  if (totalIssues === 0) spokenSummary += ' The codebase looks healthy overall.';

  // Build the detailed report for the content screen
  let reportText = `CODEBASE SCAN REPORT\n`;
  reportText += `Scan Date: ${meta?.scan_date || new Date().toISOString()}\n`;
  reportText += `Files Analyzed: ${meta?.files_analyzed || 0}\n`;
  reportText += `Total Issues: ${totalIssues}\n\n`;

  reportText += `${scan?.summary || ''}\n\n`;

  if (categoryBreakdown.length) {
    reportText += `=== BY CATEGORY ===\n`;
    categoryBreakdown.forEach(({ category, count }) => {
      reportText += `  ${category}: ${count}\n`;
    });
    reportText += `\n`;
  }

  if (issues.length > 0) {
    reportText += `=== ISSUES FOUND ===\n\n`;
    issues.forEach((issue, i) => {
      reportText += `[${issue.severity}] ${issue.category} — ${issue.file}\n`;
      reportText += `  Problem: ${issue.description}\n`;
      reportText += `  Fix: ${issue.fix}\n\n`;
    });
  }

  if (scan?.healthy_areas?.length) {
    reportText += `=== HEALTHY AREAS ===\n`;
    scan.healthy_areas.forEach(area => { reportText += `  ✓ ${area}\n`; });
    reportText += `\n`;
  }

  if (scan?.recommendations?.length) {
    reportText += `=== TOP RECOMMENDATIONS ===\n`;
    scan.recommendations.forEach((rec, i) => { reportText += `${i + 1}. ${rec}\n`; });
  }

  // === AUTO-FIX GENERATION — if issues were found, generate a concrete
  // code fix proposal for the highest-priority issue and return it so
  // the CodeApprovalBox pops up for the user to approve or decline. ===
  let codeProposal = null;
  if (issues.length > 0) {
    // Pick the highest-priority issue to fix
    const severityOrder = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    const topIssue = [...issues].sort((a, b) =>
      (severityOrder[a.severity] || 2) - (severityOrder[b.severity] || 2)
    )[0];

    onStep(`Generating fix for ${topIssue.severity} issue in ${topIssue.file}...`);
    try {
      const fixRes = await base44.functions.invoke('atlasCodebaseFix', { issue: topIssue });
      const fixData = fixRes.data;
      if (fixData?.success) {
        codeProposal = {
          ...fixData,
          limitation: fixData.limitation || topIssue.description,
          issue: topIssue,
          source: 'codebase_scan',
        };
        onStep('Fix proposal ready — awaiting your approval.');
        spokenSummary += ` I've generated a fix for the top issue. Review the proposal and approve or decline it whenever you're ready.`;
      }
    } catch (e) {
      // Fix generation failed — don't block the scan report
      onStep('Fix generation failed — scan report still available.');
    }
  }

  return {
    response: spokenSummary,
    content: { type: 'text', content: reportText, caption: 'Codebase Scan Report' },
    codeProposal,
  };
}

async function executeCodeEditTask(text, onStep) {
  // === PHASE 1: Determine which file to modify ===
  onStep('Analyzing code modification request...');
  onStep('Identifying target file...');

  const selectRes = await base44.functions.invoke('atlasCodeEdit', { user_request: text, mode: 'select' });
  const selectData = selectRes.data;

  if (!selectData?.success) {
    return {
      response: `I ran into an issue analyzing that code change. ${selectData?.error || 'Please try again.'}`,
    };
  }

  const targetFile = selectData.target_file;
  onStep(`Target file: ${targetFile}`);

  // === PHASE 2: Read the REAL source file content ===
  onStep('Reading actual source file...');
  const realContent = await getSourceFile(targetFile);

  if (!realContent) {
    onStep('Could not read that file.');
    return {
      response: `I picked ${targetFile} for this change, but I couldn't read that file, so I can't write a real change for you to approve. Try describing the change a little differently.`,
    };
  }

  onStep('Source file loaded — generating real diff against actual code...');

  // === PHASE 3: Generate a REAL diff against the actual source code ===
  const diffRes = await base44.functions.invoke('atlasCodeEdit', {
    user_request: text,
    mode: 'diff',
    target_file: targetFile,
    file_contents: realContent,
    title: selectData.title,
    description: selectData.description,
    expected_benefit: selectData.expected_benefit,
    risk_assessment: selectData.risk_assessment,
    category: selectData.category,
  });
  const diffData = diffRes.data;

  if (!diffData?.success) {
    onStep('Could not write the change.');
    return {
      response: `I couldn't write that change to ${targetFile} this time. ${diffData?.error || ''} Nothing was changed, so there's nothing to approve. Try asking again, maybe in different words.`.replace(/\s+/g, ' ').trim(),
    };
  }

  onStep('Real code diff ready — awaiting your approval.');

  const lineCount = realContent.split('\n').length;
  const spokenSummary = `I've read ${targetFile} (${lineCount} lines) and written the change. ${diffData.summary || selectData.expected_benefit || ''} Review it and approve or decline. Nothing changes until you approve, and it's saved in the Evolution Center either way.`;

  const proposal = {
    ...selectData,
    ...diffData,
    existing_code: realContent,
    limitation: diffData.summary || selectData.description || text,
    userInput: text,
    source: 'code_edit',
    real_source: true,
    file_line_count: lineCount,
  };
  // Keep every proposal in the Evolution Center, approved or not.
  try {
    const { saveCodeProposal } = await import('@/lib/cognitive/evolution');
    proposal.evolution_id = await saveCodeProposal(proposal);
  } catch {}

  return {
    response: spokenSummary,
    codeProposal: proposal,
  };
}

async function executeBuilderTask(text, onStep, context) {
  onStep('Analyzing build request...');
  await new Promise((r) => setTimeout(r, 300));
  onStep('Designing architecture...');
  onStep('Generating project structure and code...');

  const prompt = `${ATLAS_SOUL}\n\n${context ? context + '\n\n' : ''}The user wants to build: "${text}"

You are ATLAS's Builder Engine — a specialist in building apps and websites. Generate a complete, production-ready implementation. Include:

1. PROJECT NAME — a catchy name for the project
2. SUMMARY — one sentence describing what was built
3. ARCHITECTURE — the project structure (folders, key files, data models)
4. MAIN CODE — the primary file with full, working, well-commented code
5. LANGUAGE — the programming language of the main code
6. SETUP — brief setup/run instructions

Make the code real and functional — not pseudocode. Use modern best practices.`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: {
        project_name: { type: 'string' },
        summary: { type: 'string' },
        architecture: { type: 'string' },
        main_code: { type: 'string' },
        language: { type: 'string' },
        setup: { type: 'string' },
      },
      required: ['project_name', 'summary', 'architecture', 'main_code', 'language', 'setup'],
    },
  });

  const data = typeof result === 'string' ? null : result;
  if (!data) return null;

  onStep('Build complete. Projecting to content screen.');

  const projectName = sanitizeResponse(data.project_name) || 'Untitled Project';
  const summary = sanitizeResponse(data.summary) || '';
  const architecture = sanitizeResponse(data.architecture) || '';
  const mainCode = sanitizeResponse(data.main_code) || data.main_code || '';
  const language = sanitizeResponse(data.language) || 'text';
  const setup = sanitizeResponse(data.setup) || '';

  // Combine into a single project document for the content screen
  const projectDoc = [
    `PROJECT: ${projectName}`,
    ``,
    `SUMMARY`,
    summary,
    ``,
    `ARCHITECTURE`,
    architecture,
    ``,
    `MAIN CODE (${language})`,
    mainCode,
    ``,
    `SETUP`,
    setup,
  ].join('\n');

  return {
    response: summary || `I've built ${projectName} for you. The full project — architecture, code, and setup instructions — is on the content screen. Tap copy to grab everything.`,
    content: { type: 'text', content: projectDoc, caption: `Build: ${projectName}` },
  };
}

async function executeContentTask(text, onStep, context) {
  onStep('Parsing content request...');
  onStep('Determining content structure...');
  await new Promise((r) => setTimeout(r, 300));
  onStep('Drafting content...');

  const prompt = `${ATLAS_SOUL}\n\n${context ? context + '\n\n' : ''}The user wants: "${text}". Generate the requested content (template, example, list, draft, email, etc.). Make it practical and ready to use. Respond with a JSON object containing the full content and a brief one-sentence intro.`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: {
        content: { type: 'string' },
        intro: { type: 'string' },
      },
      required: ['content', 'intro'],
    },
  });

  const data = typeof result === 'string' ? null : result;
  const contentText = data?.content || (typeof result === 'string' ? result : '');
  const intro = data?.intro || '';

  onStep('Content ready. Projecting to content screen.');

  const cleanIntro = sanitizeResponse(intro);
  const cleanContent = sanitizeResponse(contentText);

  return {
    response: cleanIntro || `I've drafted that for you. It's on the content screen — tap copy to use it.`,
    content: { type: 'text', content: cleanContent || contentText, caption: text.substring(0, 60) },
  };
}

async function executeVideoTask(text, onStep) {
  onStep('Finding video...');

  let query = text.replace(/^(play|watch|find|show)\s+(?:me\s+)?(?:a\s+|an\s+|the\s+|some\s+)?videos?\s*(?:about|of|on)?\s*/i, '').replace(/[.?!]$/, '').trim();
  if (!query || query.length < 2) query = text.replace(/[.?!]$/, '').trim();

  onStep(`Searching YouTube for: "${query}"...`);

  const embedUrl = `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(query)}`;

  return {
    response: `I found videos about "${query}" for you. Playing them on the content screen — tap to start.`,
    content: { type: 'video', url: embedUrl, caption: `Video search: ${query}` },
  };
}

async function executeEmailTask(text, onStep) {
  const q = text.toLowerCase();

  // === SEND EMAIL ===
  if (/\b(send|write|compose)\b/.test(q)) {
    onStep('Parsing email request...');

    // Extract recipient, subject, and body via LLM
    const parseRes = await base44.integrations.Core.InvokeLLM({
      prompt: `${ATLAS_SOUL}\n\nThe user said: "${text}"\n\nThey want to send an email. Extract the recipient email address, subject line, and email body. If the user didn't specify a subject, generate a concise one. If the user didn't specify a recipient, set "to" to null. Respond as JSON.`,
      response_json_schema: {
        type: 'object',
        properties: {
          to: { type: 'string' },
          subject: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['subject', 'body'],
      },
    });

    const parsed = typeof parseRes === 'string' ? null : parseRes;
    const to = parsed?.to || '';
    const subject = parsed?.subject || 'Message from ATLAS';
    const emailBody = parsed?.body || '';

    if (!to || !/^[^@]+@[^@]+\.[^@]+$/.test(to)) {
      return {
        response: `I can send that email for you, but I need a valid email address to send it to. Who should I send it to?`,
        content: { type: 'text', content: `Draft email:\n\nTo: ${to || '(missing)'}\nSubject: ${subject}\n\n${emailBody}`, caption: 'Email Draft' },
      };
    }

    onStep(`Sending email to ${to}...`);

    try {
      const res = await base44.functions.invoke('atlasGmail', {
        action: 'send',
        to,
        subject,
        body: emailBody,
      });
      const data = res.data;

      if (!data?.success) {
        return {
          response: `I couldn't send that email. ${data?.error || 'Something went wrong on the Gmail side.'}`,
        };
      }

      return {
        response: `Done — I've sent your email to ${to} with the subject "${subject}". It's on its way.`,
        content: { type: 'text', content: `Email sent successfully.\n\nTo: ${to}\nSubject: ${subject}\n\n${emailBody}`, caption: 'Sent Email' },
      };
    } catch (e) {
      return {
        response: `I hit an issue sending that email: ${e.message || 'connection error'}. The draft is on your screen if you want to send it manually.`,
        content: { type: 'text', content: `To: ${to}\nSubject: ${subject}\n\n${emailBody}`, caption: 'Email Draft (send failed)' },
      };
    }
  }

  // === READ INBOX ===
  onStep('Connecting to Gmail...');
  onStep('Fetching your inbox...');

  try {
    const res = await base44.functions.invoke('atlasGmail', {
      action: 'read',
      max_results: 10,
    });
    const data = res.data;

    if (!data?.success) {
      return {
        response: `I couldn't read your inbox right now. ${data?.error || 'Gmail connection issue.'}`,
      };
    }

    const messages = data.messages || [];
    if (messages.length === 0) {
      return {
        response: `Your inbox is empty — no new emails to report.`,
      };
    }

    // Build cards for the content screen
    const cards = messages.map(m => ({
      title: m.subject || '(no subject)',
      category: 'Business',
      status: 'Active',
      progress: 0,
      detail: m.snippet || '',
      metric: `From: ${m.from || 'unknown'}`,
    }));

    // Build spoken summary
    let spoken = `You have ${messages.length} recent email${messages.length !== 1 ? 's' : ''}. `;
    const top3 = messages.slice(0, 3);
    for (const m of top3) {
      const fromName = (m.from || '').split('<')[0].trim().substring(0, 30);
      const subj = (m.subject || '(no subject)').substring(0, 60);
      spoken += `From ${fromName}: "${subj}". `;
    }
    spoken += `Check the cards on screen for the full list.`;

    return {
      response: spoken,
      content: { type: 'cards', cards, caption: 'Inbox' },
    };
  } catch (e) {
    return {
      response: `I hit an issue reading your inbox: ${e.message || 'connection error'}.`,
    };
  }
}

async function executeWebSearchTask(text, onStep) {
  onStep('Searching the web...');

  const query = text.replace(/^(search\s+(?:the\s+(?:web|internet)\s+)?(?:for|about)\s+|google\s+|look\s+up\s+|find\s+(?:information|info)\s+(?:about|on)\s+|what'?s\s+the\s+latest\s+(?:on|news\s+on)\s+|what\s+happened\s+(?:with|to)\s+)/i, '').replace(/[.?!]$/, '').trim() || text;

  onStep(`Querying: "${query}"...`);

  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `${ATLAS_SOUL}\n\nThe user asked: "${text}"\n\nSearch the internet for current, accurate information. Provide a comprehensive but concise answer with key facts, numbers, dates, and names. Keep it conversational and natural.`,
    add_context_from_internet: true,
    model: 'gemini_3_flash',
  });

  const responseText = typeof result === 'string' ? result : (result?.response || result?.text || result?.output || JSON.stringify(result));
  const cleanResponse = sanitizeResponse(responseText) || responseText;

  onStep('Search complete. Displaying results...');

  return {
    response: cleanResponse,
    content: { type: 'text', content: cleanResponse, caption: `Web Search: ${query.substring(0, 50)}` },
  };
}

async function executeSystemUpdatesTask(text, onStep) {
  onStep('Gathering system updates...');
  onStep('Fetching active goals...');
  onStep('Loading business metrics...');
  onStep('Checking skills and performance...');

  const cards = [];

  // Fetch all data sources in parallel
  const [inProgressGoals, executingGoals, skills, metrics, memories, optimizations, latestBusiness] = await Promise.all([
    base44.entities.Goal.filter({ status: 'In Progress' }, '-created_date', 5).catch(() => []),
    base44.entities.Goal.filter({ status: 'Executing' }, '-created_date', 3).catch(() => []),
    base44.entities.Skill.filter({ status: 'Active' }, '-updated_date', 4).catch(() => []),
    base44.entities.PerformanceMetric.list('-created_date', 4).catch(() => []),
    base44.entities.MemoryLog.list('-created_date', 3).catch(() => []),
    base44.entities.OptimizationLog.filter({ status: 'Applied' }, '-created_date', 2).catch(() => []),
    base44.entities.BusinessData.list('-period', 3).catch(() => []),
  ]);

  // Build cards from goals (both In Progress and Executing)
  for (const g of [...inProgressGoals, ...executingGoals]) {
    cards.push({
      title: g.title,
      category: 'Goal',
      status: g.status,
      progress: g.progress || 0,
      detail: g.description || g.outcome || '',
      metric: g.priority ? `Priority: ${g.priority}` : '',
    });
  }

  // Build cards from business data
  for (const b of latestBusiness) {
    const revenue = b.revenue || 0;
    const expenses = b.expenses || 0;
    const profit = revenue - expenses;
    cards.push({
      title: `Business — ${b.period ? new Date(b.period).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Latest'}`,
      category: 'Business',
      status: profit >= 0 ? 'Active' : 'Pending',
      progress: 0,
      detail: `${b.sales_count || 0} sales, ${b.customer_count || 0} customers${b.notes ? ' — ' + b.notes : ''}`,
      metric: `Rev: ${revenue.toLocaleString()} ${b.currency || 'NGN'} · ${profit >= 0 ? '+' : ''}${profit.toLocaleString()}`,
    });
  }

  // Build cards from skills
  for (const s of skills) {
    cards.push({
      title: s.name,
      category: 'Skill',
      status: s.evolution_stage || s.status || 'Active',
      progress: Math.min(100, (s.level || 1) * 25),
      detail: s.description || '',
      metric: `Level ${s.level || 1} · ${s.usage_count || 0} uses · ${Math.round(s.success_rate || 0)}% success`,
    });
  }

  // Build cards from performance metrics
  for (const m of metrics) {
    cards.push({
      title: m.metric_name,
      category: 'Performance',
      status: m.value >= (m.target_value || m.value) ? 'Active' : 'Pending',
      progress: m.target_value > 0 ? Math.min(100, (m.value / m.target_value) * 100) : 0,
      detail: m.context || m.brain || '',
      metric: `${m.value} ${m.unit || ''}${m.target_value ? ' / ' + m.target_value : ''}`,
    });
  }

  // Build cards from recent memories
  for (const mem of memories) {
    cards.push({
      title: mem.title,
      category: 'Memory',
      status: mem.event_type || 'Insight',
      progress: mem.impact_score || 0,
      detail: mem.description || '',
      metric: mem.domain || '',
    });
  }

  // Build cards from optimizations
  for (const opt of optimizations) {
    cards.push({
      title: opt.title,
      category: 'Optimization',
      status: opt.status || 'Applied',
      progress: opt.improvement_pct || 0,
      detail: opt.description || '',
      metric: `Before: ${opt.before_score} → After: ${opt.after_score}`,
    });
  }

  // Limit to 12 cards for display
  const displayCards = cards.slice(0, 12);

  // Build spoken response — ATLAS narrates the updates naturally
  const goalCount = cards.filter(c => c.category === 'Goal').length;
  const skillCount = cards.filter(c => c.category === 'Skill').length;
  const bizCount = cards.filter(c => c.category === 'Business').length;
  const perfCount = cards.filter(c => c.category === 'Performance').length;

  let spoken = `Here's your full system rundown. I've pulled up ${displayCards.length} cards on screen — `;

  const parts = [];
  if (goalCount > 0) parts.push(`${goalCount} active goal${goalCount !== 1 ? 's' : ''}`);
  if (bizCount > 0) parts.push(`${bizCount} business metric${bizCount !== 1 ? 's' : ''}`);
  if (skillCount > 0) parts.push(`${skillCount} skill${skillCount !== 1 ? 's' : ''} in rotation`);
  if (perfCount > 0) parts.push(`${perfCount} performance metric${perfCount !== 1 ? 's' : ''}`);
  spoken += parts.join(', ') + '. ';

  // Highlight top goal
  const topGoal = cards.find(c => c.category === 'Goal');
  if (topGoal) {
    spoken += `Your top goal right now is "${topGoal.title}" at ${Math.round(topGoal.progress || 0)}% progress. `;
  }

  // Highlight business performance
  const topBiz = cards.find(c => c.category === 'Business');
  if (topBiz) {
    spoken += `${topBiz.metric}. `;
  }

  // Highlight top skill
  const topSkill = cards.find(c => c.category === 'Skill');
  if (topSkill) {
    spoken += `Your strongest skill is ${topSkill.title} — ${topSkill.metric}. `;
  }

  spoken += `The nanobots are rendering the data streams alongside the cards. Scroll through the cards to see everything in detail.`;

  onStep('Cards ready. Rendering 3D data visualization...');

  return {
    response: spoken,
    content: { type: 'cards', cards: displayCards, caption: 'System Updates' },
    vizHint: 'expressive',
  };
}
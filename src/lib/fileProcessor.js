import { base44 } from '@/api/base44Client';

/**
 * File Processor — ATLAS's smart file reading engine.
 *
 * Detects file type and routes to the right integration:
 * - Images → InvokeLLM with file_urls (vision analysis)
 * - Audio → TranscribeAudio → then process transcript
 * - PDF/CSV/Excel/JSON/HTML → ExtractDataFromUploadedFile
 * - Text/Code/Docs → InvokeLLM with file_urls
 *
 * Returns { response, content } where content is optional
 * deliverable content for the ContentScreen.
 */

function getFileCategory(file) {
  const type = file.type || '';
  const name = (file.name || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('audio/')) return 'audio';
  if (/\.(csv|xlsx?|ods)$/.test(name) || type.includes('spreadsheet') || type.includes('csv')) return 'spreadsheet';
  if (/\.(json|xml|yaml|yml|html)$/.test(name) || type.includes('json') || type.includes('xml')) return 'structured';
  if (/\.(txt|md|rtf|log|pdf|docx?|odt|pages)$/.test(name) || type.includes('text') || type.includes('pdf') || type.includes('document') || type.includes('msword')) return 'document';
  if (/\.(js|ts|jsx|tsx|py|java|c|cpp|go|rs|rb|php|sh|sql|css)$/.test(name) || type.includes('code') || type.includes('javascript') || type.includes('typescript')) return 'code';
  return 'file';
}

/**
 * Process an uploaded file and return a smart response.
 * @param {File} file - the original file object
 * @param {string} fileUrl - the uploaded file URL
 * @param {string} userMessage - optional user text accompanying the file
 * @param {function} pushStep - callback to add thinking steps
 * @returns {Promise<{response: string, content?: object}>}
 */
export async function processFile(file, fileUrl, userMessage, pushStep) {
  const category = getFileCategory(file);
  const fileName = file.name || 'the file';
  const prompt = userMessage?.trim()
    ? `${userMessage}\n\nI've attached: ${fileName}`
    : `I've attached: ${fileName}. Please analyze and tell me what this file is, what it contains, and any key insights.`;

  // === IMAGE — vision analysis via InvokeLLM ===
  if (category === 'image') {
    pushStep('Analyzing image with vision...');
    const res = await base44.integrations.Core.InvokeLLM({
      prompt: `${prompt}\n\nAnalyze this image in detail. Describe what you see, identify objects/people/text/colors, and provide insights. If the user asked a specific question, answer it based on what's visible.`,
      file_urls: [fileUrl],
      response_json_schema: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          key_details: { type: 'array', items: { type: 'string' } },
          insights: { type: 'string' },
        },
      },
    });
    const r = res || {};
    const parts = [];
    if (r.description) parts.push(r.description);
    if (r.key_details?.length) parts.push('Key details: ' + r.key_details.join('; '));
    if (r.insights) parts.push(r.insights);
    return {
      response: parts.join('\n\n') || 'I analyzed the image but could not extract details.',
      content: { type: 'image', url: fileUrl, caption: fileName },
    };
  }

  // === AUDIO — transcribe first, then process ===
  if (category === 'audio') {
    pushStep('Transcribing audio...');
    const transcriptRes = await base44.integrations.Core.TranscribeAudio({ audio_url: fileUrl });
    const transcript = typeof transcriptRes === 'string' ? transcriptRes : transcriptRes?.text || '';
    if (!transcript) {
      return { response: `I couldn't transcribe ${fileName}. The audio may be too long or in an unsupported format.` };
    }
    pushStep('Analyzing transcript...');
    const llmRes = await base44.integrations.Core.InvokeLLM({
      prompt: `${prompt}\n\nHere is the transcript of the audio file:\n\n${transcript}\n\nAnalyze this content and respond to the user's request.`,
      response_json_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          key_points: { type: 'array', items: { type: 'string' } },
          response: { type: 'string' },
        },
      },
    });
    const r = llmRes || {};
    const parts = [];
    if (r.summary) parts.push(r.summary);
    if (r.key_points?.length) parts.push('Key points: ' + r.key_points.join('; '));
    if (r.response) parts.push(r.response);
    return {
      response: parts.join('\n\n') || `I transcribed the audio. Here's what was said:\n\n${transcript.substring(0, 1000)}`,
      content: { type: 'text', content: transcript, caption: `Transcript: ${fileName}` },
    };
  }

  // === STRUCTURED DATA (CSV/Excel/JSON/HTML/XML) — extract ===
  if (category === 'structured' || category === 'spreadsheet') {
    pushStep('Extracting structured data...');
    try {
      const extractRes = await base44.integrations.Core.ExtractDataFromUploadedFile({
        file_url: fileUrl,
        json_schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            record_count: { type: 'number' },
            columns: { type: 'array', items: { type: 'string' } },
            sample_records: { type: 'array', items: { type: 'object' } },
            insights: { type: 'string' },
          },
        },
      });
      const data = extractRes?.output || extractRes;
      if (data && typeof data === 'object') {
        const parts = [];
        if (data.summary) parts.push(data.summary);
        if (data.record_count != null) parts.push(`Records: ${data.record_count}`);
        if (data.columns?.length) parts.push(`Columns: ${data.columns.join(', ')}`);
        if (data.insights) parts.push(data.insights);
        if (data.sample_records?.length) {
          const sampleStr = JSON.stringify(data.sample_records.slice(0, 3), null, 2);
          parts.push(`Sample records:\n${sampleStr}`);
        }
        if (parts.length) {
          return {
            response: parts.join('\n\n'),
            content: { type: 'text', content: JSON.stringify(data, null, 2), caption: `Extracted: ${fileName}` },
          };
        }
      }
    } catch (e) {
      // Fall through to LLM
    }
  }

  // === DOCUMENT / CODE / FALLBACK — LLM with file_urls ===
  pushStep('Reading file contents...');
  const llmRes = await base44.integrations.Core.InvokeLLM({
    prompt: `${prompt}\n\nRead and analyze the attached file. Provide a summary, key insights, and respond to any specific questions the user has.`,
    file_urls: [fileUrl],
    response_json_schema: {
      type: 'object',
      properties: {
        file_type: { type: 'string' },
        summary: { type: 'string' },
        key_points: { type: 'array', items: { type: 'string' } },
        response: { type: 'string' },
      },
    },
  });
  const r = llmRes || {};
  const parts = [];
  if (r.file_type) parts.push(`File type: ${r.file_type}`);
  if (r.summary) parts.push(r.summary);
  if (r.key_points?.length) parts.push('Key points: ' + r.key_points.join('; '));
  if (r.response) parts.push(r.response);
  return {
    response: parts.join('\n\n') || `I've read ${fileName} but could not extract detailed information.`,
  };
}
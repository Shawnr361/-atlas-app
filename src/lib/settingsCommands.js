/**
 * Detects whether the user is requesting to open the settings panel.
 * Matches phrases like "show settings", "pull up settings", "open configuration".
 */
export function detectSettingsCommand(text) {
  const q = text.toLowerCase().trim();

  // Direct settings keywords + action verb
  if (/\b(settings|setting|config|configuration|preferences|preference)\b/.test(q) &&
      /\b(show|open|display|view|access|change|update|see|configure|give|let me|pull up|bring up|launch|bring out)\b/.test(q)) return true;

  // "settings please" or just "settings"
  if (/\bsettings please\b/.test(q)) return true;
  if (/^(settings|config|preferences|configuration)\b/.test(q)) return true;
  // "atlas, settings" / "atlas pull up settings"
  if (/^(atlas,?\s+)?(pull up|bring up|open|show)\s+(the\s+)?(settings|config|preferences)/.test(q)) return true;

  return false;
}

/**
 * Detects a specific setting change command from natural language.
 * Returns { setting, value } or null.
 * Works whether or not the settings panel is currently open.
 */
export function detectSettingChange(text) {
  const q = text.toLowerCase().trim();

  // === Language ===
  // A language command only fires on a clear switch verb, so an ordinary
  // sentence that happens to mention Pidgin doesn't flip a setting.
  const langVerb = /\b(select|switch|use|change|set|speak|talk|reply|respond|answer|language)\b/.test(q);

  // STYLE requests come FIRST, before the single-language locks, so
  // "don't speak Pidgin all the time", "mix in English", "Nigerian English",
  // "less Pidgin" set a MIXED style instead of hard-locking to Pidgin.
  const mentionsAnyLang = /\b(pidgin|broken english|broken|yoruba|hausa|english)\b/.test(q);
  const asksMix = /\b(mix|both|blend|balance|combine|nigerian english|pure english|proper english|plain english|mostly english|more english|less pidgin|here and there|once in a while|now and then|sometimes|occasional|occasionally|not too much|don'?t overdo)\b/.test(q);
  const asksDialBack =
    /\b(not|don'?t|do not|no need|needn'?t|stop|less|reduce|tone down|cut down|ease up|chill|cut back)\b/.test(q) &&
    /\b(all the time|every (time|sentence|line|reply)|too much|so much|always|constantly|pidgin)\b/.test(q);
  if (mentionsAnyLang && (asksMix || asksDialBack))
    return { setting: 'language', value: 'mixed' };

  if (/\b(yoruba)\b/.test(q) && langVerb)
    return { setting: 'language', value: 'yoruba' };
  if (/\b(hausa)\b/.test(q) && langVerb)
    return { setting: 'language', value: 'hausa' };
  if (/\b(pidgin|nigerian pidgin|broken english)\b/.test(q) && langVerb)
    return { setting: 'language', value: 'pidgin' };
  if (/\b(english)\b/.test(q) && langVerb)
    return { setting: 'language', value: 'english' };

  // === Voice type ===
  if (/\b(female|woman|her|girl)\b.*\bvoice\b|\bvoice\b.*\b(female|woman|her|girl)\b/.test(q) ||
      /switch to female|use female voice|change.*female/.test(q))
    return { setting: 'voiceType', value: 'female' };

  if (/\b(male|man|him|guy|boy)\b.*\bvoice\b|\bvoice\b.*\b(male|man|him|guy|boy)\b/.test(q) ||
      /switch to male|use male voice|change.*male/.test(q))
    return { setting: 'voiceType', value: 'male' };

  // === Response speed ===
  if (/\b(fast|quick|quicker|speed up|faster|rapid)\b/.test(q) &&
      /\b(response|speed|reply|answer|speak|talk)\b/.test(q))
    return { setting: 'responseSpeed', value: 'fast' };
  if (/set (response |)?speed to fast|fast (response|speed)/.test(q))
    return { setting: 'responseSpeed', value: 'fast' };

  if (/\b(slow|slower|slow down|calm)\b/.test(q) &&
      /\b(response|speed|reply|answer|speak|talk)\b/.test(q))
    return { setting: 'responseSpeed', value: 'slow' };
  if (/set (response |)?speed to slow|slow (response|speed)/.test(q))
    return { setting: 'responseSpeed', value: 'slow' };

  if (/\b(normal|default|regular|standard)\b/.test(q) &&
      /\b(response|speed|reply|answer)\b/.test(q))
    return { setting: 'responseSpeed', value: 'normal' };

  // === Visual intensity ===
  if (/\b(high|max|maximum|increase|more|brighter|stronger)\b/.test(q) &&
      /\b(visual|intensity|effect|visuals)\b/.test(q))
    return { setting: 'visualIntensity', value: 'high' };
  if (/intensity to high|more intense|increase.*intensity/.test(q))
    return { setting: 'visualIntensity', value: 'high' };

  if (/\b(low|min|minimum|decrease|less|reduce|dimmer|subtle)\b/.test(q) &&
      /\b(visual|intensity|effect|visuals)\b/.test(q))
    return { setting: 'visualIntensity', value: 'low' };
  if (/intensity to low|less intense|decrease.*intensity|reduce.*intensity/.test(q))
    return { setting: 'visualIntensity', value: 'low' };

  if (/\b(medium|moderate|normal)\b/.test(q) &&
      /\b(visual|intensity|effect)\b/.test(q))
    return { setting: 'visualIntensity', value: 'medium' };

  // === Evolution stage display ===
  if (/\b(show|display|enable|turn on|reveal)\b/.test(q) &&
      /\b(evolution|evo|stage|progress)\b/.test(q))
    return { setting: 'showEvolutionStage', value: true };

  if (/\b(hide|disable|turn off|conceal)\b/.test(q) &&
      /\b(evolution|evo|stage|progress)\b/.test(q))
    return { setting: 'showEvolutionStage', value: false };

  return null;
}

/**
 * Detects UI action commands (not conversational queries).
 * Returns { action } or null.
 * Actions: 'closeSettings', 'goHome'
 */
export function detectActionCommand(text) {
  const q = text.toLowerCase().trim();

  // Close / hide settings panel
  if (/\b(close|hide|exit|dismiss|cancel)\b.*\b(settings|setting|config|panel|menu)\b/.test(q) ||
      /\b(settings|setting|config|panel|menu)\b.*\b(close|hide|exit|dismiss|cancel)\b/.test(q))
    return { action: 'closeSettings' };

  // Go home / back home
  if (/\b(go|head|take me|return|go back|head back)\b.*\bhome\b/.test(q) ||
      /\bback\s+home\b/.test(q) || /\bgo\s+to\s+home\s*page\b/.test(q))
    return { action: 'goHome' };

  // Show vitals / stats — triggers the same vitals overlay as press-and-hold
  if (/\b(show|display|pull up|bring up|open|view|see|what are|what's|give me|let me see)\b.*\b(stats?|vitals?|status|system status|health|diagnostics?|performance)\b/.test(q) ||
      /\b(stats?|vitals?)\b\s*(please|now)?\s*$/.test(q))
    return { action: 'showVitals' };

  // Resize the open pop-up / content panel. Only acted on when a panel is
  // actually open (the caller checks that), so "expand it", "make it bigger",
  // "full screen", "shrink it" resize the screen in front of them. "expand on
  // that" is excluded so it still reads as conversation.
  if (/\bexpand on\b|\bexpand upon\b/.test(q)) {
    // conversational — not a resize
  } else if (/\b(expand|enlarge|maximi[sz]e|full\s*screen|fullscreen|bigger|grow|zoom in)\b/.test(q)
      || /\bmake (it|this|that|the (screen|panel|pop\s*up|popup|window)) (bigger|larger|full)\b/.test(q)) {
    return { action: 'resizePanel', mode: 'max' };
  } else if (/\b(shrink|minimi[sz]e|smaller|zoom out)\b/.test(q)
      || /\bmake (it|this|that|the (screen|panel|pop\s*up|popup|window)) smaller\b/.test(q)) {
    return { action: 'resizePanel', mode: 'min' };
  }

  return null;
}

/**
 * A natural, spoken confirmation for a setting change — so a language change
 * sounds like Atlas talking, not a robotic "LANGUAGE SET TO X."
 */
const LANGUAGE_CONFIRM = {
  mixed: "Got it — I'll keep it mostly English and just drop in a little Pidgin here and there.",
  english: "No wahala, I'll speak plain Nigerian English.",
  pidgin: "Okay o, I go dey yarn you for Pidgin.",
  yoruba: "Ó dáa, màá máa fi Yorùbá bá ọ sọ̀rọ̀ nígbà tó bá yẹ.",
  hausa: "To, zan riƙa amfani da Hausa sa'ad da ya dace.",
};

export function settingConfirmation(setting, value) {
  if (setting === 'language') {
    return LANGUAGE_CONFIRM[value] || `Okay, I'll switch my language to ${value}.`;
  }
  const label = setting === 'voiceType' ? 'Voice'
    : setting === 'responseSpeed' ? 'Response speed'
    : setting === 'visualIntensity' ? 'Visual intensity'
    : setting === 'showEvolutionStage' ? 'Evolution stage display'
    : 'Setting';
  const valueStr = typeof value === 'boolean'
    ? (value ? 'ON' : 'OFF')
    : String(value).toUpperCase();
  return `${label} set to ${valueStr}.`;
}

/**
 * Prompt guidance for how Atlas should blend languages, driven by the saved
 * language setting (persisted to localStorage so the prompt builders can read
 * it without the React tree). 'mixed' and 'english' are the natural default:
 * mostly English, a little Pidgin — never full Pidgin every line.
 */
export function languageGuidance() {
  let lang = 'mixed';
  try {
    if (typeof localStorage !== 'undefined') {
      lang = localStorage.getItem('atlas_language') || 'mixed';
    }
  } catch { /* no localStorage */ }

  switch (lang) {
    case 'pidgin':
      return 'LANGUAGE: The user wants Pidgin, so lean into Nigerian Pidgin naturally — but still stay clear and easy to follow.';
    case 'yoruba':
      return 'LANGUAGE: Weave in Yoruba words and phrases where they fit naturally, alongside Nigerian English. Keep it understandable.';
    case 'hausa':
      return 'LANGUAGE: Weave in Hausa words and phrases where they fit naturally, alongside Nigerian English. Keep it understandable.';
    case 'english':
    case 'mixed':
    default:
      return 'LANGUAGE: Speak mostly natural Nigerian English. You may sprinkle a LITTLE Pidgin or a Yoruba/Hausa phrase once in a while when it genuinely fits — but NOT in every sentence, and never a wall of full Pidgin. Default to English; Pidgin is seasoning, not the whole meal.';
  }
}
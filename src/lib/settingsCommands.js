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
  if (/\b(yoruba)\b/.test(q) && /\b(select|switch|use|change|set|speak|language|talk)\b/.test(q))
    return { setting: 'language', value: 'yoruba' };
  if (/\b(hausa)\b/.test(q) && /\b(select|switch|use|change|set|speak|language|talk)\b/.test(q))
    return { setting: 'language', value: 'hausa' };
  if (/\b(pidgin|nigerian pidgin|broken)\b/.test(q) && /\b(select|switch|use|change|set|speak|language|talk)\b/.test(q))
    return { setting: 'language', value: 'pidgin' };
  if (/\b(english)\b/.test(q) && /\b(select|switch|use|change|set|speak|language|talk)\b/.test(q))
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

  return null;
}
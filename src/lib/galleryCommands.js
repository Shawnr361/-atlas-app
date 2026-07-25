/**
 * Gallery Commands — parses voice/text commands targeting images in the gallery.
 *
 * Supports:
 *  - "zoom in on image 3" / "zoom in image 2"
 *  - "zoom out image 1" / "zoom out on image 4"
 *  - "expand image 2" / "open image 5" / "show image 3"
 *  - "close gallery" / "close images" / "clear images"
 *  - "reset image 2" / "reset zoom on image 1"
 *
 * Returns { targetIndex, action } or null if not a gallery command.
 * targetIndex is 1-based.
 */

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6,
};

function parseImageNumber(q) {
  // "image 3", "image three", "picture 2", "photo 5"
  let m = q.match(/(?:image|picture|photo|pic|img)\s+(?:number\s+)?(\d+)/i);
  if (m) return parseInt(m[1], 10);

  m = q.match(/(?:image|picture|photo|pic|img)\s+(one|two|three|four|five|six|first|second|third|fourth|fifth|sixth)/i);
  if (m) return NUMBER_WORDS[m[1].toLowerCase()] || null;

  // "the third image", "the 2nd picture"
  m = q.match(/(?:the\s+)?(\d+)(?:st|nd|rd|th)?\s+(?:image|picture|photo)/i);
  if (m) return parseInt(m[1], 10);

  m = q.match(/(?:the\s+)?(one|two|three|four|five|six|first|second|third|fourth|fifth|sixth)\s+(?:image|picture|photo)/i);
  if (m) return NUMBER_WORDS[m[1].toLowerCase()] || null;

  return null;
}

/**
 * Detect if a user input is a gallery command.
 * Only call this when the gallery is currently visible.
 */
export function detectGalleryCommand(text) {
  const q = text.toLowerCase().trim();

  // Close gallery
  if (/\b(close|clear|hide|dismiss|remove)\s+(the\s+)?(gallery|images?|pictures?|photos?|all)/i.test(q) || /\bclose\s+gallery\b/i.test(q)) {
    return { action: 'close', targetIndex: 0 };
  }

  // Zoom in
  if (/\b(zoom\s+in|magnify|enlarge)\b/i.test(q)) {
    const idx = parseImageNumber(q);
    if (idx) return { action: 'zoom_in', targetIndex: idx };
    // "zoom in" without specific image — expand first or current
    return { action: 'zoom_in', targetIndex: 1 };
  }

  // Zoom out
  if (/\b(zoom\s+out|shrink|reduce)\b/i.test(q)) {
    const idx = parseImageNumber(q);
    if (idx) return { action: 'zoom_out', targetIndex: idx };
    return { action: 'zoom_out', targetIndex: 1 };
  }

  // Reset zoom
  if (/\b(reset|restore)\b/i.test(q) && /\b(image|picture|photo|zoom)\b/i.test(q)) {
    const idx = parseImageNumber(q);
    if (idx) return { action: 'reset', targetIndex: idx };
    return { action: 'reset', targetIndex: 1 };
  }

  // Expand / open / show specific image
  if (/\b(expand|open|show|view|focus|full\s*screen|maximize)\b/i.test(q) && /\b(image|picture|photo|pic)\b/i.test(q)) {
    const idx = parseImageNumber(q);
    if (idx) return { action: 'expand', targetIndex: idx };
  }

  // Just "image 3" or "picture 2" — expand it
  const idx = parseImageNumber(q);
  if (idx && /\b(image|picture|photo|pic)\b/i.test(q) && q.length < 40) {
    return { action: 'expand', targetIndex: idx };
  }

  return null;
}

/**
 * Generate a human-readable confirmation message for a gallery command.
 */
export function galleryCommandResponse(command) {
  const { action, targetIndex } = command;
  switch (action) {
    case 'zoom_in':
      return `Zooming in on image ${targetIndex}.`;
    case 'zoom_out':
      return `Zooming out on image ${targetIndex}.`;
    case 'reset':
      return `Resetting image ${targetIndex}.`;
    case 'expand':
      return `Expanding image ${targetIndex} to full screen.`;
    case 'close':
      return 'Closing the gallery.';
    default:
      return '';
  }
}
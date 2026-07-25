export const CREATOR_PHRASES = [
  'atlas creator access',
  'creator override',
  'creator command',
  'atlas creator mode',
];

export function detectCreatorAccess(text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  return CREATOR_PHRASES.some((p) => lower.includes(p));
}
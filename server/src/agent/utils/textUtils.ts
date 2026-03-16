/**
 * Returns true if two terms stem-match (share first 5 chars, both > 4 chars long,
 * or one contains the other).
 */
export function stemMatch(a: string, b: string): boolean {
  if (a.includes(b) || b.includes(a)) return true;
  const minLen = Math.min(a.length, b.length);
  if (minLen >= 5) return a.slice(0, 5) === b.slice(0, 5);
  return false;
}

/**
 * Checks if a keyword (possibly multi-word) has any stem match in the description words.
 */
export function termInDesc(term: string, descWords: string[]): boolean {
  const termWords = term.split(/\s+/);
  return termWords.every((tw) => descWords.some((dw) => stemMatch(tw, dw)));
}

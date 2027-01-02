/**
 * insideSentence.ts — KAN-706: a thing's words in the middle of a sentence.
 * "Eggs" → "eggs"; "Coca-Cola", "USB cable" and "A4 paper" stay. Also read by
 * the Cloud Functions (KAN-711), so it imports nothing.
 */
export function insideSentence(text: string): string {
  const [first] = text.split(/\s/);
  return /^\p{Lu}(\p{Ll}[^\p{Lu}]*)?$/u.test(first) ? text[0].toLowerCase() + text.slice(1) : text;
}

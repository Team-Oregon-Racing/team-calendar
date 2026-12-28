/** Lowercase words without accents or punctuation, so "cafe" finds "Café" and "no drop" finds "No-drop". */
const wordsIn = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** The ways a searched word may appear: as typed, and without a plural ending, so "rides" finds "ride". */
function formsOf(word: string) {
  const single = /(s|x|z|ch|sh)es$/.test(word) ? word.slice(0, -2) : word.endsWith("s") ? word.slice(0, -1) : word;
  return single.length >= 3 ? [word, single] : [word];
}

/** Whether each word of a search starts a word in the text, in any order: "sat cof" finds "Saturday Coffee Ride". */
export function matchesSearch(search: string, text: string) {
  const words = wordsIn(text);
  return wordsIn(search).every((s) => formsOf(s).some((f) => words.some((w) => w.startsWith(f))));
}

/** The address's ?q=, tidied. Empty when there's nothing to look for. */
export function cleanSearch(asked: unknown) {
  const q = typeof asked === "string" ? asked.trim().slice(0, 100) : "";
  return wordsIn(q).length > 0 ? q : "";
}

/** Lowercase words without accents or punctuation, so "cafe" finds "Café" and "no drop" finds "No-drop". */
const wordsIn = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Whether each word of a search starts a word in the text, in any order: "sat cof" finds "Saturday Coffee Ride". */
export function matchesSearch(search: string, text: string) {
  const words = wordsIn(text);
  return wordsIn(search).every((s) => words.some((w) => w.startsWith(s)));
}

/** The address's ?q=, tidied. Empty when there's nothing to look for. */
export function cleanSearch(asked: unknown) {
  const q = typeof asked === "string" ? asked.trim().slice(0, 100) : "";
  return wordsIn(q).length > 0 ? q : "";
}

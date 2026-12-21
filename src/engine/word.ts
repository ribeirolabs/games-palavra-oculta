import type { Letter } from "./types";

// Word helpers. A position is an index into the NFC characters of the word,
// spaces and hyphens included.

function chars(word: string): string[] {
  return Array.from(word.normalize("NFC"));
}

export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
}

/** What makes two words the same: accents, case and extra spaces don't count. */
export function wordKey(word: string): string {
  return fold(word).trim().replace(/\s+/g, " ");
}

/** How a typed word is saved: lower case, no extra spaces, accents in one character. */
export function cleanWord(word: string): string {
  return word.toLowerCase().normalize("NFC").trim().replace(/\s+/g, " ");
}

// rules.md: words hold only letters, spaces and hyphens; anything not A to Z after folding shows like a space.
export function letterAt(word: string, position: number): Letter | null {
  const char = chars(word)[position];
  if (char === undefined) return null;
  const folded = fold(char);
  return /^[A-Z]$/.test(folded) ? (folded as Letter) : null;
}

export function letterCount(word: string): number {
  return chars(word).filter((_, i) => letterAt(word, i) !== null).length;
}

export function positionsOf(word: string, letter: Letter): number[] {
  return chars(word).flatMap((_, i) =>
    letterAt(word, i) === letter ? [i] : [],
  );
}

// One tile per position: a revealed letter keeps its accent, a hidden one is
// null, and anything that isn't a letter always shows.
export function mask(
  word: string,
  revealed: readonly number[],
): (string | null)[] {
  return chars(word).map((char, i) =>
    letterAt(word, i) === null || revealed.includes(i) ? char : null,
  );
}

/** Letter positions not yet revealed, in ascending order. */
export function hiddenPositions(
  word: string,
  revealed: readonly number[],
): number[] {
  return chars(word).flatMap((_, i) =>
    letterAt(word, i) !== null && !revealed.includes(i) ? [i] : [],
  );
}

export function hiddenCount(word: string, revealed: readonly number[]): number {
  return hiddenPositions(word, revealed).length;
}

// Strictly greater: exactly half hidden is not "more than half".
export function hiddenAboveLimit(
  word: string,
  revealed: readonly number[],
  limit: number,
): boolean {
  return hiddenCount(word, revealed) > letterCount(word) * limit;
}

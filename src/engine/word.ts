import type { Letter } from "./types";

// Word helpers. A position is an index into the NFC characters of the word,
// spaces and hyphens included.

function chars(word: string): string[] {
  return Array.from(word.normalize("NFC"));
}

export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
}

// Pending G32: anything that is not A to Z after folding is treated like a space.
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

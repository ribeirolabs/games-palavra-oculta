import { words, type WordEntry } from "../../words";
import { pick, type Rng } from "../rng";
import type { ActionHandlers } from "../types";
import { letterAt } from "../word";

const vowels: readonly string[] = ["A", "E", "I", "O", "U"];

/** A word not used in this game yet, or any word once every one is used. */
export function pickWord(rng: Rng, used: readonly string[]): WordEntry {
  const fresh = words.filter((entry) => !used.includes(entry.word));
  return pick(rng, fresh.length > 0 ? fresh : words);
}

/** getting-cards.md: the star is on a letter, never a vowel. */
export function pickPrizePosition(word: string, rng: Rng): number | null {
  const consonants = Array.from(word.normalize("NFC")).flatMap((_, i) => {
    const letter = letterAt(word, i);
    return letter !== null && !vowels.includes(letter) ? [i] : [];
  });
  return consonants.length > 0 ? pick(rng, consonants) : null;
}

// reduce.ts loads every action file and needs a default map.
const handlers = {} satisfies ActionHandlers;

export default handlers;

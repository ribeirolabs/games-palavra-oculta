import type { Messages } from "../engine/types";
import list from "./pt-BR.json";

export interface WordEntry {
  word: string;
  category: keyof Messages["categories"];
}

type Category = keyof Messages["categories"];

// Keyed by category, so every entry has one; a missing category fails typecheck.
const byCategory = list satisfies Record<Category, string[]>;

export const words: WordEntry[] = Object.entries(byCategory).flatMap(
  ([category, entries]) =>
    entries.map((word) => ({ word, category: category as Category })),
);

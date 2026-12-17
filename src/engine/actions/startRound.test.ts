import { afterEach, describe, expect, it, vi } from "vitest";
import type { WordEntry } from "../../words";
import { createRng } from "../rng";
import { letterAt } from "../word";
import { pickPrizePosition, pickWord } from "./startRound";

// The word list, replaced per test.
const { list } = vi.hoisted(() => ({ list: [] as WordEntry[] }));
vi.mock("../../words", () => ({ words: list }));

const sample: WordEntry[] = [
  { word: "jacaré", category: "animals" },
  { word: "pão de queijo", category: "food" },
  { word: "açaí", category: "food" },
];

function useWords(...entries: WordEntry[]) {
  list.splice(0, list.length, ...entries);
}

afterEach(() => {
  list.length = 0;
});

const seeds = (count: number) => Array.from({ length: count }, (_, i) => i);

describe("word and star", () => {
  it("the word comes from the list with its category", () => {
    useWords(...sample);
    for (const seed of seeds(20)) {
      expect(sample).toContainEqual(pickWord(createRng(seed), []));
    }
  });

  it("the same seed picks the same word", () => {
    useWords(...sample);
    expect(pickWord(createRng(7), [])).toEqual(pickWord(createRng(7), []));
  });

  it("a word never repeats within a game", () => {
    useWords(...sample);
    for (const seed of seeds(50)) {
      expect(pickWord(createRng(seed), ["jacaré", "pão de queijo"])).toEqual(
        sample[2],
      );
    }
  });

  it("a list with every word used still gives a word", () => {
    useWords({ word: "onça", category: "animals" });
    expect(pickWord(createRng(0), ["onça"])).toEqual({
      word: "onça",
      category: "animals",
    });
  });

  it("the star is never on a vowel, space or hyphen", () => {
    const word = "pão de queijo";
    for (const seed of seeds(100)) {
      const position = pickPrizePosition(word, createRng(seed));
      expect(position).not.toBeNull();
      const letter = letterAt(word, position ?? -1);
      expect(letter).not.toBeNull();
      expect(["A", "E", "I", "O", "U"]).not.toContain(letter);
      expect([1, 2, 3, 5, 6, 8, 9, 10, 12]).not.toContain(position);
    }
  });

  it("the star never lands on an accented vowel", () => {
    for (const seed of seeds(50)) {
      expect(pickPrizePosition("açaí", createRng(seed))).toBe(1);
    }
  });

  it("a hyphenated word's star skips the hyphen", () => {
    for (const seed of seeds(100)) {
      expect(pickPrizePosition("beija-flor", createRng(seed))).not.toBe(5);
    }
  });

  it("a word with no consonant has no star", () => {
    expect(pickPrizePosition("aí", createRng(0))).toBeNull();
  });
});

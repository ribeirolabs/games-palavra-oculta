import { describe, expect, it } from "vitest";
import { makeRound, makeState } from "../../fixtures";
import type { CardDefinition, GameState, Letter } from "../types";
import removeOne from "./remove-1-letter";
import removeThree from "./remove-3-letters";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

function play(card: CardDefinition, state: GameState, seed: number) {
  return card.play(state, { player: "ana", card: card.id }, { now: 0, seed });
}

function sweep(card: CardDefinition, state: GameState): Set<Letter> {
  const seen = new Set<Letter>();
  for (let seed = 1; seed <= 300; seed++) {
    for (const letter of play(card, state, seed).round?.removed ?? []) {
      seen.add(letter);
    }
  }
  return seen;
}

/** A state where only `left` can still be removed from "pão de queijo". */
function onlyLeft(left: Letter[], extra?: Partial<GameState["round"]>) {
  const inWord: Letter[] = ["P", "A", "O", "D", "E", "Q", "U", "I", "J"];
  const others = alphabet.filter(
    (l) => !inWord.includes(l) && !left.includes(l),
  );
  return makeState({ round: makeRound({ called: others, ...extra }) });
}

describe("remove letters edge cases", () => {
  it("letters at the end of the alphabet in the word are never removed", () => {
    const seen = sweep(
      removeThree,
      makeState({ round: makeRound({ word: "kiwi" }) }),
    );
    for (const letter of ["K", "I", "W"] as const) {
      expect(seen).not.toContain(letter);
    }
    expect(seen.size).toBe(23);
  });

  it("hyphens and spaces in a phrase don't hide its letters", () => {
    const seen = sweep(
      removeThree,
      makeState({ round: makeRound({ word: "bem-te-vi" }) }),
    );
    for (const letter of ["B", "E", "M", "T", "V", "I"] as const) {
      expect(seen).not.toContain(letter);
    }
  });

  it("exactly three letters left: Remove 3 takes them all and both cards stop", () => {
    const state = onlyLeft(["F", "X", "Z"]);
    const next = play(removeThree, state, 4);
    expect(next.round?.removed.slice().sort()).toEqual(["F", "X", "Z"]);
    expect(removeOne.canPlay(next, "ana")).toBe(false);
    expect(removeThree.canPlay(next, "ana")).toBe(false);
  });

  it("the last letter left goes to Remove 1, then it can't be played", () => {
    const state = onlyLeft(["Y"]);
    const next = play(removeOne, state, 9);
    expect(next.round?.removed).toEqual(["Y"]);
    expect(removeOne.canPlay(next, "ana")).toBe(false);
    expect(play(removeOne, next, 10)).toBe(next);
  });

  it("called, removed and banned letters together leave only the rest", () => {
    const state = onlyLeft(["B", "F", "G", "H"], {
      removed: ["F"],
      banned: [{ letter: "G", by: "bruno" }],
    });
    for (let seed = 1; seed <= 50; seed++) {
      const removed = play(removeThree, state, seed).round?.removed;
      expect(removed?.slice().sort()).toEqual(["B", "F", "H"]);
    }
  });

  it("a ban on a letter in the word doesn't free another letter", () => {
    const state = onlyLeft(["B"], { banned: [{ letter: "P", by: "bruno" }] });
    expect(play(removeThree, state, 1).round?.removed).toEqual(["B"]);
  });

  it("every removed letter is a real letter, never a space or hyphen", () => {
    const seen = sweep(
      removeThree,
      makeState({ round: makeRound({ word: "pé-de-moleque" }) }),
    );
    for (const letter of seen) expect(alphabet).toContain(letter);
  });
});

import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import type { CardDefinition, GameState, Letter } from "../types";
import { getCard } from "./index";
import removeOne from "./remove-1-letter";
import removeThree from "./remove-3-letters";

const inWord: Letter[] = ["P", "A", "O", "D", "E", "Q", "U", "I", "J"];
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];
const candidates = alphabet.filter((letter) => !inWord.includes(letter));

function play(card: CardDefinition, state: GameState, seed: number) {
  return card.play(state, { player: "ana", card: card.id }, { now: 0, seed });
}

/** Every letter removed across seeds 1 to 300. */
function sweep(card: CardDefinition, state: GameState): Set<Letter> {
  const seen = new Set<Letter>();
  for (let seed = 1; seed <= 300; seed++) {
    for (const letter of play(card, state, seed).round?.removed ?? []) {
      seen.add(letter);
    }
  }
  return seen;
}

describe("remove letters cards", () => {
  it("both cards are registered", () => {
    for (const id of ["remove-1-letter", "remove-3-letters"] as const) {
      expect(getCard(id)).toMatchObject({
        id,
        type: "advantage",
        timing: "turn",
        needs: "nothing",
      });
    }
  });

  it("Remove 1 Letter shows one letter", () => {
    expect(play(removeOne, makeState(), 1).round?.removed).toHaveLength(1);
  });

  it("Remove 3 Letters shows three different letters", () => {
    const removed = play(removeThree, makeState(), 1).round?.removed ?? [];
    expect(removed).toHaveLength(3);
    expect(new Set(removed).size).toBe(3);
  });

  it("a removed letter is never in the word", () => {
    for (const card of [removeOne, removeThree]) {
      const seen = sweep(card, makeState());
      for (const letter of inWord) expect(seen).not.toContain(letter);
    }
  });

  it("accented letters count as in the word", () => {
    const seen = sweep(
      removeThree,
      makeState({ round: makeRound({ word: "ação" }) }),
    );
    expect(seen).not.toContain("A");
    expect(seen).not.toContain("C");
  });

  it("a letter already called is never removed", () => {
    const seen = sweep(
      removeThree,
      makeState({ round: makeRound({ called: ["B", "C"] }) }),
    );
    expect(seen).not.toContain("B");
    expect(seen).not.toContain("C");
  });

  it("a letter already removed isn't removed again", () => {
    const removed =
      play(removeThree, makeState({ round: makeRound({ removed: ["F"] }) }), 1)
        .round?.removed ?? [];
    expect(removed).toHaveLength(4);
    expect(removed.filter((letter) => letter === "F")).toHaveLength(1);
  });

  it("a banned letter isn't removed", () => {
    const seen = sweep(
      removeThree,
      makeState({
        round: makeRound({ banned: [{ letter: "K", by: "bruno" }] }),
      }),
    );
    expect(seen).not.toContain("K");
  });

  it("fewer letters left than the card removes removes those left", () => {
    const state = makeState({
      round: makeRound({ called: candidates.slice(2) }),
    });
    expect(play(removeThree, state, 1).round?.removed.slice().sort()).toEqual(
      candidates.slice(0, 2),
    );
  });

  it("no letter left means the card can't be played", () => {
    const state = makeState({ round: makeRound({ called: candidates }) });
    for (const card of [removeOne, removeThree]) {
      expect(card.canPlay(state, "ana")).toBe(false);
      expect(play(card, state, 1)).toBe(state);
    }
  });

  it("has no hidden-word limit", () => {
    // "pão de queijo": letter positions 0-2, 4-5, 7-12; all but the last revealed
    const almost = makeState({
      round: makeRound({ revealed: [0, 1, 2, 4, 5, 7, 8, 9, 10, 11] }),
    });
    expect(removeOne.canPlay(almost, "ana")).toBe(true);
    expect(removeOne.canPlay(makeState(), "ana")).toBe(true);
  });

  it("no round, no play", () => {
    const state = makeState({ round: null });
    expect(removeOne.canPlay(state, "ana")).toBe(false);
    expect(removeThree.canPlay(state, "ana")).toBe(false);
  });

  it("the same seed removes the same letters", () => {
    expect(play(removeThree, makeState(), 7).round?.removed).toEqual(
      play(removeThree, makeState(), 7).round?.removed,
    );
  });

  it("the letters come from the action's seed", () => {
    expect(sweep(removeOne, makeState()).size).toBeGreaterThan(1);
  });

  it("two plays in a row draw fresh", () => {
    const first = play(removeOne, makeState(), 1);
    const removed = play(removeOne, first, 2).round?.removed ?? [];
    expect(removed).toHaveLength(2);
    expect(new Set(removed).size).toBe(2);
  });

  it("removing letters changes nothing else", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { score: 5, streak: 2 }),
        makePlayer("bruno"),
      ],
      round: makeRound({ revealed: [0], called: ["P"] }),
      nextId: 9,
    });
    const next = play(removeThree, state, 3);
    expect({
      ...next,
      round: { ...next.round, removed: [] },
      events: [],
      nextId: 9,
    }).toEqual(state);
    expect(next.events).toHaveLength(1);
    expect(next.nextId).toBe(10);
  });

  it("Remove 1 Letter names its player, card and letter in one event", () => {
    const next = play(removeOne, makeState({ nextId: 9 }), 1);
    expect(next.events).toEqual([
      {
        id: 9,
        kind: "lettersRemoved",
        player: "ana",
        card: "remove-1-letter",
        index: 0,
        letters: next.round?.removed,
      },
    ]);
    expect(next.round?.removed).toHaveLength(1);
  });

  it("Remove 3 Letters names its three letters in one event", () => {
    const next = play(removeThree, makeState(), 1);
    expect(next.round?.removed).toHaveLength(3);
    expect(next.events).toMatchObject([
      {
        kind: "lettersRemoved",
        card: "remove-3-letters",
        letters: next.round?.removed,
      },
    ]);
  });

  it("letters removed earlier aren't named again", () => {
    const state = makeState({ round: makeRound({ removed: ["F", "G"] }) });
    const next = play(removeThree, state, 1);
    expect(next.round?.removed).toHaveLength(5);
    expect(next.events).toMatchObject([
      { letters: next.round?.removed.slice(2) },
    ]);
  });

  it("with two letters left, Remove 3 Letters names two", () => {
    const state = makeState({
      round: makeRound({ called: candidates.slice(2) }),
    });
    const next = play(removeThree, state, 1);
    expect(next.round?.removed).toHaveLength(2);
    expect(next.events).toMatchObject([{ letters: next.round?.removed }]);
  });
});

import { describe, expect, it } from "vitest";
import { cardWait, makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  Letter,
  PlayerId,
} from "../types";
import { hostView, publicView, singleView } from "../view";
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

describe("the removed letters' event in unusual sequences", () => {
  const act = (state: GameState, input: ActionInput, now = 1000, seed = 1) =>
    reduce(state, { ...input, now, seed });
  const playCard = (card: CardId, player: PlayerId = "ana"): ActionInput => ({
    type: "playCard",
    player,
    card,
  });
  const game = (
    hands: Partial<Record<PlayerId, CardId[]>>,
    overrides?: Partial<GameState>,
  ) =>
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { hand: (hands[id] ?? []).map(toHeldCard) }),
      ),
      nextId: 20,
      ...overrides,
    });

  it("the TV, the host and the single screen get the same event and mark its letters removed", () => {
    const next = act(
      game({ ana: ["shield", "remove-3-letters"] }),
      playCard("remove-3-letters"),
    );
    const removed = next.round!.removed;
    expect(removed).toHaveLength(3);
    for (const view of [publicView(next), hostView(next), singleView(next)]) {
      expect(view.events).toMatchObject([
        { kind: "lettersRemoved", index: 1, letters: removed },
      ]);
      for (const letter of removed)
        expect(view.letters[letter]).toBe("removed");
    }
  });

  it("a second click on the card or a click on its letter is refused and leaves the event alone", () => {
    const next = act(
      game({ ana: ["remove-1-letter"] }),
      playCard("remove-1-letter"),
    );
    expect(next.events).toHaveLength(1);
    expect(act(next, playCard("remove-1-letter"))).toBe(next);
    const letter = next.round!.removed[0]!;
    expect(act(next, { type: "callLetter", letter })).toBe(next);
  });

  it("after a correct letter, only the removed letters are announced", () => {
    const called = act(game({ ana: ["remove-3-letters"] }), {
      type: "callLetter",
      letter: "O",
    });
    const next = act(called, playCard("remove-3-letters"));
    expect(next.events.map((e) => e.kind)).toEqual(["lettersRemoved"]);
    expect(next.players[0]).toMatchObject({ score: 2, streak: 1 });
  });

  it("a ban on the last letter left blocks the card until it lifts, then that letter is removed", () => {
    const banned = game(
      { ana: ["remove-3-letters"], bruno: ["remove-3-letters"] },
      {
        round: onlyLeft(["Z"], { banned: [{ letter: "Z", by: "bruno" }] })
          .round,
      },
    );
    expect(act(banned, playCard("remove-3-letters"))).toBe(banned);
    // Bruno's turn starts, so his ban lifts.
    const lifted = act(banned, { type: "passTurn" });
    const next = act(lifted, playCard("remove-3-letters", "bruno"));
    expect(next.events).toMatchObject([
      { kind: "lettersRemoved", player: "bruno", letters: ["Z"] },
    ]);
  });

  it("bruno's Pressure on ana holds her card while he aims, then it works in her 5 seconds", () => {
    const start = startTimer(
      game({
        ana: ["remove-1-letter", "remove-3-letters"],
        bruno: ["pressure"],
      }),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60000 },
      0,
    );
    const first = act(start, playCard("remove-1-letter"), 15000);
    const aiming = act(first, playCard("pressure", "bruno"), 15000);
    expect(aiming.events.map((e) => e.kind)).toEqual(["cardPlayed"]);
    expect(act(aiming, playCard("remove-3-letters"), 16000)).toBe(aiming);

    const hit = act(aiming, { type: "chooseTarget", target: "ana" }, 18000);
    const next = act(hit, playCard("remove-3-letters"), 20000);
    expect(next.events).toMatchObject([
      {
        kind: "lettersRemoved",
        player: "ana",
        index: 0,
        letters: next.round!.removed.slice(1),
      },
    ]);
    expect(next.turnTimer?.endsAt).toBe(23000 + cardWait("hit") + 2800);
  });

  it("played again from the saved state, the same seed gives the same game and the state before is untouched", () => {
    const before = game({ ana: ["double", "remove-3-letters"] });
    const saved = structuredClone(before);
    const first = act(before, playCard("remove-3-letters"), 1000, 7);
    expect(before).toEqual(saved);
    expect(act(saved, playCard("remove-3-letters"), 1000, 7)).toEqual(first);
  });
});

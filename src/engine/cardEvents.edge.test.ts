import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import { allCards } from "./cards";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import type { ActionInput, CardId, GameState, Letter, PlayerId } from "./types";

// Edge cases of `cardPlayed`, `letterBanned` and `lettersRemoved`, with the real cards.

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );

const play = (card: CardId, player: PlayerId = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const pause = (paused: boolean): ActionInput => ({
  type: "setPause",
  reason: "manual",
  paused,
});
const banB: ActionInput = { type: "chooseLetter", letter: "B" };

/** Ana to play with 2 points this round, so All or Nothing is open too. */
const game = (hands: Partial<Record<PlayerId, CardId[]>>): GameState =>
  makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map(toHeldCard),
        score: 2,
        roundPoints: 2,
      }),
    ),
    nextId: 20,
  });

const kinds = (state: GameState) => state.events.map((e) => e.kind);

describe("which plays are announced", () => {
  const turnCards = allCards().filter(
    (c) => c.timing === "turn" || c.timing === "anyTurn",
  );
  const ids = (choice: boolean) =>
    turnCards
      .filter((c) => (c.needs !== "nothing") === choice)
      .map((c) => c.id);

  it.each(ids(true))("%s opens a choice and is announced once", (card) => {
    // Bruno's face-down defense gives Card Steal a target.
    const next = act(game({ ana: [card], bruno: ["shield"] }), play(card));
    expect(next.phase.kind).toMatch(/^choosing/);
    expect(next.events).toEqual([
      { id: 20, kind: "cardPlayed", player: "ana", card, index: 0 },
    ]);
  });

  it.each(ids(false))("%s acts at once and isn't announced", (card) => {
    const next = act(game({ ana: [card] }), play(card));
    expect(next.players[0]!.hand).toEqual([]);
    expect(kinds(next)).not.toContain("cardPlayed");
  });

  it("Second Chance after a miss and Cut In on another player's turn aren't announced", () => {
    const start = game({ ana: ["second-chance"], bruno: ["cut-in"] });
    const saved = act(
      start,
      { type: "callLetter", letter: "Z" },
      play("second-chance"),
    );
    expect(saved.phase.kind).toBe("turn");
    expect(saved.events).toEqual([]);

    const cutIn = act(start, play("cut-in", "bruno"));
    expect(cutIn.phase).toMatchObject({ kind: "cutInGuess", player: "bruno" });
    expect(cutIn.events).toEqual([]);
  });

  it("a Card Steal sent back by Reverse isn't announced again for its new thief", () => {
    const aimed = act(
      game({ ana: ["card-steal", "x-ray", "curse"], bruno: ["reverse"] }),
      play("card-steal"),
      { type: "chooseTarget", target: "bruno" },
    );
    expect(kinds(aimed)).toEqual(["defensesRevealed"]);
    const back = act(aimed, { type: "playDefense", card: "reverse" });
    expect(back.phase).toMatchObject({
      kind: "choosingSteal",
      play: { player: "bruno" },
    });
    expect(kinds(back)).toEqual(["attackRedirected", "attackHit"]);
  });
});

describe("what happens between the play and the ban", () => {
  const open = act(
    game({ ana: ["x-ray", "banned-letter"], bruno: ["curse"] }),
    play("banned-letter"),
  );

  it("a refused letter or second card doesn't announce the play again", () => {
    const used: GameState = {
      ...open,
      round: { ...open.round!, called: ["B"] },
    };
    expect(act(used, banB)).toBe(used);
    expect(act(used, play("x-ray"))).toBe(used);
    expect(act(used, play("banned-letter"))).toBe(used);
  });

  it("a pause clears the play's event, refuses the letter, and the resume doesn't bring it back", () => {
    const paused = act(open, pause(true));
    expect(paused.events).toEqual([]);
    expect(act(paused, banB)).toBe(paused);
    const resumed = act(paused, pause(false));
    expect(resumed.events).toEqual([]);
    expect(act(resumed, banB).events).toEqual([
      { id: open.nextId, kind: "letterBanned", player: "ana", letter: "B" },
    ]);
  });

  it("open details hold the ban, which is announced once they close", () => {
    const details = act(open, {
      type: "openCardDetails",
      details: { owner: "bruno", index: 0 },
    });
    expect(act(details, banB)).toBe(details);
    const closed = act(details, { type: "closeCardDetails" });
    expect(closed.events).toEqual([]);
    expect(kinds(act(closed, banB))).toEqual(["letterBanned"]);
  });

  it("another player leaving announces nothing, and the ban is still ana's", () => {
    const left = act(open, { type: "playerLeaves", player: "bruno" });
    expect(left.events).toEqual([]);
    expect(left.phase.kind).toBe("choosingLetter");
    expect(act(left, banB).events).toMatchObject([
      { kind: "letterBanned", player: "ana", letter: "B" },
    ]);
  });

  it("the player leaving mid-choice announces no ban, and a late letter is refused", () => {
    const left = act(open, { type: "playerLeaves", player: "ana" });
    expect(left.events).toEqual([]);
    expect(left.turn?.player).toBe("bruno");
    expect(act(left, banB)).toBe(left);
  });
});

it("three cards played in one turn each name their place then, with ids that only go up", () => {
  const inputs: ActionInput[] = [
    play("banned-letter"),
    banB,
    play("double"),
    play("x-ray"),
    { type: "choosePosition", position: 0 },
  ];
  let state = game({ ana: ["double", "banned-letter", "x-ray"] });
  const events = inputs.flatMap((input) => {
    state = act(state, input);
    return state.events;
  });
  expect(events).toMatchObject([
    { kind: "cardPlayed", card: "banned-letter", index: 1 },
    { kind: "letterBanned" },
    { kind: "doublePlayed" },
    { kind: "cardPlayed", card: "x-ray", index: 0 },
    { kind: "letterRevealed" },
  ]);
  const ids = events.map((e) => e.id);
  expect(ids).toEqual([...new Set(ids)].sort((a, b) => a - b));
  expect(state.nextId).toBeGreaterThan(ids.at(-1)!);
});

describe("the letters a card removes", () => {
  it.each(["remove-1-letter", "remove-3-letters"] as const)(
    "%s sends only its letters, with its place in the hand",
    (card) => {
      const next = act(game({ ana: ["x-ray", card, "block"] }), play(card));
      expect(next.events).toEqual([
        {
          id: 20,
          kind: "lettersRemoved",
          player: "ana",
          card,
          index: 1,
          letters: next.round!.removed,
        },
      ]);
    },
  );

  it("with a Double waiting, the place is among the held cards and the Double still waits", () => {
    const next = act(
      game({ ana: ["double", "x-ray", "remove-1-letter"] }),
      play("double"),
      play("remove-1-letter"),
    );
    expect(next.events).toMatchObject([{ kind: "lettersRemoved", index: 1 }]);
    expect(next.effects).toMatchObject([{ card: "double", on: "ana" }]);
  });

  it("two plays in a row each have only their own event, with a higher id", () => {
    const first = act(
      game({ ana: ["remove-1-letter", "remove-3-letters"] }),
      play("remove-1-letter"),
    );
    const second = act(first, play("remove-3-letters"));
    expect(first.events).toMatchObject([{ letters: first.round!.removed }]);
    expect(second.events).toMatchObject([
      { letters: second.round!.removed.slice(1) },
    ]);
    expect(second.events[0]!.id).toBeGreaterThan(first.events[0]!.id);
  });

  it("with no letter left the play is refused: same state, no event", () => {
    const start = game({ ana: ["remove-1-letter"] });
    const none: GameState = {
      ...start,
      round: {
        ...start.round!,
        called: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[],
      },
    };
    expect(act(none, play("remove-1-letter"))).toBe(none);
    expect(none.events).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { toHeldCard } from "../hand";
import type { CardId, GameState, PendingCard, Player } from "../types";
import details from "./cardDetails";
import handlers from "./resolveIncomingCard";

const resolve = (state: GameState, pending: number, discard: number | "new") =>
  handlers.resolveIncomingCard(state, {
    type: "resolveIncomingCard",
    pending,
    discard,
    now: 0,
    seed: 0,
  });

function player(id: string, cards: CardId[]): Player {
  return {
    id,
    name: id,
    score: 0,
    hand: cards.map(toHeldCard),
    joinedRound: 1,
    streak: 0,
    streakFrozen: false,
    roundPoints: 0,
    wrongGuesses: 0,
    wrongLetters: 0,
    out: false,
  };
}

const waiting = (id: number, card: CardId, who = "p1"): PendingCard => ({
  id,
  player: who,
  card,
  source: "streak",
});

function game(players: Player[], pendingCards: PendingCard[]): GameState {
  return {
    phase: { kind: "turn" },
    settings: {
      gameEnd: { kind: "endless" },
      turnSeconds: 60,
      screenMode: "single",
      maxWrongGuesses: 3,
      maxWrongLetters: null,
      hints: true,
      shop: false,
      streakLength: 3,
      shopPrices: { defense: 2, common: 2, uncommon: 4, rare: 7 },
    },
    players,
    round: null,
    roundNumber: 1,
    turn: null,
    effects: [],
    pendingCards,
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    events: [],
    lastAction: null,
    nextId: 10,
    usedWords: [],
  };
}

const full: CardId[] = ["block", "double", "x-ray"];
const handOf = (state: GameState, i = 0) =>
  state.players[i]?.hand.map((h) => h.card);

describe("resolveIncomingCard", () => {
  it("the full-hand choice is refused while card details are open", () => {
    const state: GameState = {
      ...game([player("p1", full)], [waiting(1, "curse")]),
      cardDetails: { kind: "pending", id: 1 },
      pauseReasons: ["cardDetails"],
    };
    expect(resolve(state, 1, "new")).toBe(state);
    const closed = details.closeCardDetails(state, {
      type: "closeCardDetails",
      now: 0,
      seed: 0,
    });
    expect(resolve(closed, 1, "new").pendingCards).toEqual([]);
  });

  it("keeps the hand and gives up the new card", () => {
    const state = game([player("p1", full)], [waiting(1, "curse")]);
    const next = resolve(state, 1, "new");
    expect(handOf(next)).toEqual(full);
    expect(next.pendingCards).toEqual([]);
  });

  it("swaps a card in the hand for the new one", () => {
    const state = game([player("p1", full)], [waiting(1, "curse")]);
    const next = resolve(state, 1, 1);
    expect(handOf(next)).toEqual(["block", "curse", "x-ray"]);
    expect(next.pendingCards).toEqual([]);
  });

  it("swaps out a face-down defense", () => {
    const state = game(
      [player("p1", ["shield", "double", "x-ray"])],
      [waiting(1, "curse")],
    );
    const next = resolve(state, 1, 0);
    expect(next.players[0]?.hand[0]).toEqual(toHeldCard("curse"));
    expect(handOf(next)).not.toContain("shield");
  });

  it("gives an incoming rare card its rounds", () => {
    const state = game([player("p1", full)], [waiting(1, "toll")]);
    const next = resolve(state, 1, 2);
    expect(next.players[0]?.hand[2]).toEqual({
      card: "toll",
      faceUp: true,
      roundsLeft: 3,
    });
  });

  it("keeps an incoming defense face down", () => {
    const state = game([player("p1", full)], [waiting(1, "deflect")]);
    const next = resolve(state, 1, 0);
    expect(next.players[0]?.hand[0]).toEqual({
      card: "deflect",
      faceUp: false,
      roundsLeft: null,
    });
  });

  it("resolves several waiting cards one after another", () => {
    const state = game(
      [player("p1", full)],
      [waiting(1, "curse"), waiting(2, "toll")],
    );
    const first = resolve(state, 1, "new");
    expect(first.pendingCards).toEqual([waiting(2, "toll")]);
    const second = resolve(first, 2, 0);
    expect(second.pendingCards).toEqual([]);
    expect(handOf(second)).toEqual(["toll", "double", "x-ray"]);
  });

  it("leaves the first card waiting when the second is resolved first", () => {
    const state = game(
      [player("p1", full)],
      [waiting(1, "curse"), waiting(2, "toll")],
    );
    expect(resolve(state, 2, "new").pendingCards).toEqual([
      waiting(1, "curse"),
    ]);
  });

  it("leaves another player's waiting card alone", () => {
    const state = game(
      [player("p1", full), player("p2", full)],
      [waiting(1, "curse"), waiting(2, "toll", "p2")],
    );
    const next = resolve(state, 1, 0);
    expect(next.pendingCards).toEqual([waiting(2, "toll", "p2")]);
    expect(handOf(next, 1)).toEqual(full);
  });

  it("keeps a waiting card without a discard when the hand has room", () => {
    const state = game(
      [player("p1", ["block", "double"])],
      [waiting(1, "curse")],
    );
    const next = resolve(state, 1, 2);
    expect(handOf(next)).toEqual(["block", "double", "curse"]);
    expect(next.pendingCards).toEqual([]);
  });

  it("has no empty slot with a full hand", () => {
    const state = game([player("p1", full)], [waiting(1, "curse")]);
    expect(resolve(state, 1, 3)).toBe(state);
  });

  it("ignores an unknown waiting card", () => {
    const state = game([player("p1", full)], [waiting(1, "curse")]);
    expect(resolve(state, 99, 0)).toBe(state);
  });

  it("ignores a hand index out of range", () => {
    const state = game(
      [player("p1", ["block", "double"])],
      [waiting(1, "curse")],
    );
    expect(resolve(state, 1, 4)).toBe(state);
    expect(resolve(state, 1, -1)).toBe(state);
  });
});

describe("resolveIncomingCard edge cases", () => {
  it("ignores a slot that is not a whole number", () => {
    const state = game(
      [player("p1", ["block", "double"])],
      [waiting(1, "curse")],
    );
    for (const bad of [1.5, Number.NaN, Infinity, -Infinity]) {
      expect(resolve(state, 1, bad)).toBe(state);
    }
  });

  it("keeps a waiting card in an empty hand", () => {
    const state = game([player("p1", [])], [waiting(1, "capture")]);
    const next = resolve(state, 1, 0);
    expect(next.players[0]?.hand).toEqual([
      { card: "capture", faceUp: false, roundsLeft: null },
    ]);
    expect(next.pendingCards).toEqual([]);
  });

  it("keeps a waiting card in the slot freed after the hand shrank", () => {
    const state = game([player("p1", ["block"])], [waiting(1, "curse")]);
    expect(handOf(resolve(state, 1, 1))).toEqual(["block", "curse"]);
    expect(resolve(state, 1, 2)).toBe(state);
  });

  it("swaps one slot and leaves the others' face and rounds as they were", () => {
    const state = game(
      [player("p1", ["shield", "toll", "double"])],
      [waiting(1, "curse")],
    );
    const hand = state.players[0]!.hand;
    hand[1] = { ...hand[1]!, roundsLeft: 1 };
    const next = resolve(state, 1, 2);
    expect(next.players[0]?.hand).toEqual([
      { card: "shield", faceUp: false, roundsLeft: null },
      { card: "toll", faceUp: true, roundsLeft: 1 },
      { card: "curse", faceUp: true, roundsLeft: null },
    ]);
  });

  it("only offers the empty slot to the first waiting card that fills the hand", () => {
    const state = game(
      [player("p1", ["block", "double"])],
      [waiting(1, "curse"), waiting(2, "toll")],
    );
    const first = resolve(state, 1, 2);
    expect(handOf(first)).toEqual(["block", "double", "curse"]);
    expect(resolve(first, 2, 3)).toBe(first);
    expect(handOf(resolve(first, 2, 0))).toEqual(["toll", "double", "curse"]);
  });

  it("never grows a hand past 3 cards", () => {
    const state = game(
      [player("p1", ["block", "double", "x-ray", "shield"])],
      [waiting(1, "curse")],
    );
    expect(resolve(state, 1, 4)).toBe(state);
  });

  it("tells what was chosen without naming a card, which may be a face-down defense", () => {
    const state = game(
      [player("p1", ["reverse", "double", "x-ray"])],
      [waiting(1, "shield")],
    );
    for (const discard of [0, "new"] as const) {
      const next = resolve(state, 1, discard);
      expect(next.events).toEqual([
        { id: 10, kind: "incomingCardResolved", pending: 1, discard },
      ]);
      expect(next.nextId).toBe(11);
    }
  });

  it("leaves the state it was given untouched", () => {
    const state = game(
      [player("p1", ["shield", "double", "x-ray"]), player("p2", ["block"])],
      [waiting(1, "curse"), waiting(2, "toll", "p2")],
    );
    const before = structuredClone(state);
    resolve(state, 1, 0);
    resolve(state, 1, "new");
    resolve(state, 2, 1);
    expect(state).toEqual(before);
  });

  it("keeps a second copy of a held defense in place of the discard", () => {
    const state = game(
      [player("p1", ["shield", "double", "x-ray"])],
      [waiting(1, "shield")],
    );
    const next = resolve(state, 1, 1);
    expect(next.players[0]?.hand).toEqual(
      (["shield", "shield", "x-ray"] as const).map(toHeldCard),
    );
    expect(next.pendingCards).toEqual([]);
  });

  it("keeps a defense copy in an empty slot", () => {
    const state = game([player("p1", ["reverse"])], [waiting(1, "reverse")]);
    const next = resolve(state, 1, 1);
    expect(handOf(next)).toEqual(["reverse", "reverse"]);
    expect(next.pendingCards).toEqual([]);
  });

  it("never puts a second copy of a held card into the hand", () => {
    const state = game(
      [player("p1", ["block", "curse", "x-ray"])],
      [waiting(1, "curse")],
    );
    for (const slot of [0, 2]) {
      const cards = handOf(resolve(state, 1, slot)) ?? [];
      expect(new Set(cards).size).toBe(cards.length);
    }
    const roomy = game([player("p1", ["curse"])], [waiting(1, "curse")]);
    const cards = handOf(resolve(roomy, 1, 1)) ?? [];
    expect(new Set(cards).size).toBe(cards.length);
  });
});

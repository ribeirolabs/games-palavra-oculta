import { describe, expect, it } from "vitest";
import { cardsOf, giveCard, toHeldCard } from "./hand";
import type { GameState, HeldCard, PendingCard, Player } from "./types";

const up = (card: HeldCard["card"]): HeldCard => toHeldCard(card);

function player(id: string, hand: HeldCard[] = []): Player {
  return {
    id,
    name: id,
    score: 0,
    hand,
    joinedRound: 1,
    streak: 0,
    streakFrozen: false,
    roundPoints: 0,
    wrongGuesses: 0,
    wrongLetters: 0,
    out: false,
  };
}

function game(players: Player[], pendingCards: PendingCard[] = []): GameState {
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

const fullHand = () => [up("block"), up("double"), up("x-ray")];

describe("toHeldCard", () => {
  it("gives a common card face up with no rounds left", () => {
    expect(toHeldCard("block")).toEqual({
      card: "block",
      faceUp: true,
      roundsLeft: null,
    });
  });

  it("deals a defense face down", () => {
    expect(toHeldCard("capture").faceUp).toBe(false);
  });

  it("starts a rare card with 3 rounds left", () => {
    expect(toHeldCard("toll").roundsLeft).toBe(3);
  });
});

describe("giveCard", () => {
  it("puts a card into a hand with room", () => {
    const state = game([player("p1", [up("shield"), up("double")])]);
    const next = giveCard(state, "p1", "block", "lastPlace");
    expect(next.players[0]?.hand).toHaveLength(3);
    expect(next.players[0]?.hand[2]).toEqual({
      card: "block",
      faceUp: true,
      roundsLeft: null,
    });
    expect(next.pendingCards).toEqual([]);
    expect(next.events).toEqual([
      {
        id: 10,
        kind: "cardEarned",
        player: "p1",
        card: "block",
        source: "lastPlace",
        fullHand: false,
      },
    ]);
    expect(next.nextId).toBe(11);
  });

  it("a streak card waits for Continuar even with room in the hand", () => {
    const state = game([player("p1", [up("shield")])]);
    const next = giveCard(state, "p1", "block", "streak");
    expect(next.players[0]?.hand).toEqual([up("shield")]);
    expect(next.pendingCards).toEqual([
      { id: 10, player: "p1", card: "block", source: "streak" },
    ]);
    expect(next.events).toEqual([
      expect.objectContaining({ kind: "cardEarned", fullHand: true }),
    ]);
  });

  it("makes a card wait when the hand is full", () => {
    const state = game([player("p1", fullHand())]);
    const next = giveCard(state, "p1", "curse", "streak");
    expect(next.players[0]?.hand).toEqual(fullHand());
    expect(next.pendingCards).toEqual([
      { id: 10, player: "p1", card: "curse", source: "streak" },
    ]);
    expect(next.events).toEqual([
      {
        id: 11,
        kind: "cardEarned",
        player: "p1",
        card: "curse",
        source: "streak",
        fullHand: true,
      },
    ]);
    expect(next.nextId).toBe(12);
  });

  it("keeps a waiting defense's id in the engine", () => {
    const state = game([player("p1", fullHand())]);
    const next = giveCard(state, "p1", "reverse", "lastPlace");
    expect(next.pendingCards[0]?.card).toBe("reverse");
  });

  it("keeps several waiting cards in order", () => {
    const state = game([player("p1", fullHand())]);
    const next = giveCard(
      giveCard(state, "p1", "curse", "streak"),
      "p1",
      "toll",
      "prize",
    );
    expect(next.pendingCards.map((p) => p.card)).toEqual(["curse", "toll"]);
    expect(next.pendingCards[0]?.id).not.toBe(next.pendingCards[1]?.id);
  });

  it("makes a card wait behind another even if the hand has room", () => {
    const state = game(
      [player("p1", [up("block"), up("double")])],
      [{ id: 1, player: "p1", card: "curse", source: "streak" }],
    );
    const next = giveCard(state, "p1", "toll", "prize");
    expect(next.players[0]?.hand).toHaveLength(2);
    expect(next.pendingCards.map((p) => p.card)).toEqual(["curse", "toll"]);
  });

  it("never gives two copies of a held card", () => {
    const state = game([player("p1", [up("double")])]);
    expect(giveCard(state, "p1", "double", "streak")).toBe(state);
  });

  it("never gives a copy of a waiting card", () => {
    const state = game(
      [player("p1", fullHand())],
      [{ id: 1, player: "p1", card: "curse", source: "streak" }],
    );
    expect(giveCard(state, "p1", "curse", "streak")).toBe(state);
  });

  it("gives a second copy of a held defense", () => {
    const state = game([player("p1", [toHeldCard("shield")])]);
    const next = giveCard(state, "p1", "shield", "lastPlace");
    expect(next.players[0]?.hand).toEqual([
      toHeldCard("shield"),
      toHeldCard("shield"),
    ]);
    expect(next.events).toEqual([
      expect.objectContaining({ kind: "cardEarned", fullHand: false }),
    ]);
  });

  it("a defense copy waits behind a full hand", () => {
    const hand = [toHeldCard("reverse"), up("double"), up("x-ray")];
    const next = giveCard(
      game([player("p1", hand)]),
      "p1",
      "reverse",
      "streak",
    );
    expect(next.players[0]?.hand).toEqual(hand);
    expect(next.pendingCards.map((p) => p.card)).toEqual(["reverse"]);
  });

  it("a second copy of a waiting defense also waits", () => {
    const state = game(
      [player("p1", fullHand())],
      [{ id: 1, player: "p1", card: "capture", source: "streak" }],
    );
    const next = giveCard(state, "p1", "capture", "streak");
    expect(next.pendingCards.map((p) => p.card)).toEqual([
      "capture",
      "capture",
    ]);
    expect(next.pendingCards[0]?.id).not.toBe(next.pendingCards[1]?.id);
  });

  it("ignores an unknown player", () => {
    const state = game([player("p1")]);
    expect(giveCard(state, "nobody", "block", "streak")).toBe(state);
  });

  it("doesn't let another player's waiting card block this player", () => {
    const state = game(
      [player("p1", fullHand()), player("p2")],
      [{ id: 1, player: "p1", card: "curse", source: "streak" }],
    );
    const next = giveCard(state, "p2", "curse", "lastPlace");
    expect(next.players[1]?.hand).toEqual([up("curse")]);
    expect(next.pendingCards).toHaveLength(1);
  });
});

describe("cardsOf", () => {
  it("lists the hand and the waiting cards", () => {
    const state = game(
      [player("p1", [up("block")])],
      [{ id: 1, player: "p1", card: "curse", source: "streak" }],
    );
    expect(cardsOf(state, "p1")).toEqual(["block", "curse"]);
  });
});

describe("giveCard with two cards at once", () => {
  it("fills the last free slot with the first of two cards and makes the second wait", () => {
    const state = game([player("p1", [up("block"), up("double")])]);
    const next = giveCard(
      giveCard(state, "p1", "x-ray", "lastPlace"),
      "p1",
      "curse",
      "streak",
    );
    expect(next.players[0]?.hand.map((h) => h.card)).toEqual([
      "block",
      "double",
      "x-ray",
    ]);
    expect(next.pendingCards).toEqual([
      { id: 11, player: "p1", card: "curse", source: "streak" },
    ]);
    expect(
      next.events.map((e) => e.kind === "cardEarned" && e.fullHand),
    ).toEqual([false, true]);
  });
});

describe("giveCard purity", () => {
  it("leaves the state it was given untouched", () => {
    const state = game(
      [player("p1", fullHand()), player("p2", [up("shield")])],
      [{ id: 1, player: "p1", card: "curse", source: "streak" }],
    );
    const before = structuredClone(state);
    giveCard(state, "p1", "toll", "prize");
    giveCard(state, "p2", "reverse", "lastPlace");
    expect(state).toEqual(before);
  });
});

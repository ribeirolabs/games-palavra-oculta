import { describe, expect, it } from "vitest";
import { toHeldCard } from "../hand";
import type { CardId, GameState, PendingCard, Player } from "../types";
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
    status: "playing",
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
      hiddenLimit: 0.5,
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
  };
}

const full: CardId[] = ["block", "double", "x-ray"];
const handOf = (state: GameState, i = 0) =>
  state.players[i]?.hand.map((h) => h.card);

describe("resolveIncomingCard", () => {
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

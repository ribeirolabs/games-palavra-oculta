import { describe, expect, it } from "vitest";
import { config } from "./config";
import { countDownRareCards } from "./expiry";
import type { CardId, GameState, HeldCard, Player } from "./types";

const rare = (card: CardId, roundsLeft: number): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});

const plain = (card: CardId, faceUp = true): HeldCard => ({
  card,
  faceUp,
  roundsLeft: null,
});

const fresh = (card: CardId) => rare(card, config.rareExpiryRounds);

function player(id: string, hand: HeldCard[], score = 0): Player {
  return {
    id,
    name: id,
    score,
    hand,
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

function game(players: Player[]): GameState {
  return {
    phase: { kind: "roundEnd", end: { kind: "nobody" } },
    settings: {
      gameEnd: { kind: "endless" },
      turnSeconds: 60,
      screenMode: "single",
      maxWrongGuesses: 3,
      maxWrongLetters: null,
      hints: true,
      shop: false,
      streakLength: 3,
      shopPrices: { ...config.shopPrices },
      hiddenLimit: config.hiddenLimit,
    },
    players,
    round: null,
    roundNumber: 1,
    turn: null,
    effects: [],
    pendingCards: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    events: [],
    lastAction: null,
    nextId: 1,
  };
}

const handOf = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)?.hand;

const addCard = (state: GameState, id: string, card: HeldCard): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === id ? { ...p, hand: [...p.hand, card] } : p,
  ),
});

describe("countDownRareCards", () => {
  it("drops a rare card's count by one at the end of a round", () => {
    const next = countDownRareCards(game([player("p1", [rare("toll", 3)])]));
    expect(handOf(next, "p1")).toEqual([rare("toll", 2)]);
  });

  it("removes a rare card when it reaches zero and keeps the other cards in order", () => {
    const next = countDownRareCards(
      game([player("p1", [plain("block"), rare("toll", 1), plain("double")])]),
    );
    expect(handOf(next, "p1")).toEqual([plain("block"), plain("double")]);
  });

  it("counts the round a card is received as its first", () => {
    // Received during round 1.
    let state = addCard(game([player("p1", [])]), "p1", fresh("toll"));
    state = countDownRareCards(state); // end of round 1
    state = countDownRareCards(state); // end of round 2
    expect(handOf(state, "p1")).toEqual([rare("toll", 1)]);
    state = countDownRareCards(state); // end of round 3
    expect(handOf(state, "p1")).toEqual([]);
  });

  it("counts the next round as the first for a card given between rounds", () => {
    let state = countDownRareCards(game([player("p1", [])])); // end of round 1
    state = addCard(state, "p1", fresh("toll")); // last place or shop
    state = countDownRareCards(state); // end of round 2
    state = countDownRareCards(state); // end of round 3
    expect(handOf(state, "p1")).toEqual([rare("toll", 1)]);
    state = countDownRareCards(state); // end of round 4
    expect(handOf(state, "p1")).toEqual([]);
  });

  it("never changes cards that aren't rare", () => {
    const hand = [plain("block"), plain("shield", false)];
    const next = countDownRareCards(game([player("p1", hand)]));
    expect(handOf(next, "p1")).toEqual(hand);
  });

  it("counts every rare card down separately", () => {
    const next = countDownRareCards(
      game([player("p1", [rare("cut-in", 3), rare("toll", 1)])]),
    );
    expect(handOf(next, "p1")).toEqual([rare("cut-in", 2)]);
  });

  it("lets a stolen rare card keep its own count", () => {
    const next = countDownRareCards(
      game([player("p1", [rare("toll", 1)]), player("p2", [rare("toll", 3)])]),
    );
    expect(handOf(next, "p1")).toEqual([]);
    expect(handOf(next, "p2")).toEqual([rare("toll", 2)]);
  });

  it("counts down every player's cards", () => {
    const next = countDownRareCards(
      game([
        player("p1", [rare("toll", 3)]),
        player("p2", [rare("cut-in", 2)]),
        player("p3", [rare("all-or-nothing", 3)]),
      ]),
    );
    expect(handOf(next, "p1")).toEqual([rare("toll", 2)]);
    expect(handOf(next, "p2")).toEqual([rare("cut-in", 1)]);
    expect(handOf(next, "p3")).toEqual([rare("all-or-nothing", 2)]);
  });

  it("changes nothing else in the state", () => {
    const state: GameState = {
      ...game([player("p1", [rare("toll", 2)], 7)]),
      pendingCards: [{ id: 3, player: "p1", card: "toll", source: "shop" }],
      effects: [
        {
          id: 4,
          card: "block",
          from: "p1",
          on: "p1",
          sinceRound: 1,
          spent: false,
        },
      ],
      nextId: 5,
    };
    const next = countDownRareCards(state);
    expect(next.players[0]?.score).toBe(7);
    expect(next.pendingCards).toBe(state.pendingCards);
    expect(next.effects).toBe(state.effects);
    expect(next.nextId).toBe(5);
    expect({ ...next, players: state.players }).toEqual(state);
  });
});

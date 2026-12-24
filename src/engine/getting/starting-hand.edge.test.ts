import { describe, expect, it } from "vitest";
import { defaultSettings, newLobby } from "../actions/lobby";
import { config } from "../config";
import { isDefense } from "../deck";
import { reduce } from "../reduce";
import type { ActionInput, GameState, Settings } from "../types";

// getting-cards.md, Starting hand: 0 to 3 cards each. Whole games from the
// lobby, so the deal meets every other way to get a card.

const seeds = Array.from({ length: 25 }, (_, i) => i + 1);

const act = (state: GameState, action: ActionInput, seed = 1): GameState => {
  const next = reduce(state, { ...action, now: 1000, seed });
  for (const p of next.players) {
    // cards.md: at most three cards, and only a defense repeats.
    expect(p.hand.length).toBeLessThanOrEqual(3);
    const others = p.hand.map((h) => h.card).filter((c) => !isDefense(c));
    expect(new Set(others).size).toBe(others.length);
  }
  return next;
};

/** A new game on "tucano", with the start's pause off. */
function opening(
  settings: Partial<Settings>,
  seed: number,
  names = ["Ana", "Bia"],
): GameState {
  let state = newLobby();
  for (const name of names) state = act(state, { type: "addPlayer", name });
  state = act(state, {
    type: "updateSettings",
    settings: { screenMode: "single", ...settings },
  });
  state = act(state, { type: "createGame" }, seed);
  state = act(state, { type: "setPause", reason: "manual", paused: false });
  const round = { ...state.round!, word: "tucano", prizePosition: null };
  return { ...state, round };
}

const sizes = (state: GameState) => state.players.map((p) => p.hand.length);
const score = (state: GameState) => state.players.map((p) => p.score);

/** Ana calls T, U and C: a streak of 3, with the star on the C. */
function streakAndStar(startingCards: number, seed: number): GameState {
  const state = opening({ startingCards }, seed);
  return (["T", "U", "C"] as const).reduce<GameState>(
    (s, letter) => act(s, { type: "callLetter", letter }, seed),
    { ...state, round: { ...state.round!, prizePosition: 2 } },
  );
}

const resolve = (state: GameState, discard: number | "new", seed: number) =>
  act(
    state,
    {
      type: "resolveIncomingCard",
      pending: state.pendingCards[0]!.id,
      discard,
    },
    seed,
  );

const guess = (state: GameState, seed: number) =>
  act(state, { type: "guessWord", guess: "tucano" }, seed);

describe("starting cards meet the other ways to get a card", () => {
  it.each(seeds)(
    "a first-turn streak and star with 3 starting cards asks twice what to discard (seed %i)",
    (seed) => {
      let state = streakAndStar(3, seed);
      expect(state.pendingCards.map((p) => p.source)).toEqual(["streak"]);
      const before = state.players[0]!.hand;
      state = resolve(state, "new", seed);
      expect(state.players[0]!.hand).toEqual(before);
      expect(state.pendingCards.map((p) => p.source)).toEqual(["prize"]);
      const prize = state.pendingCards[0]!.card;
      state = resolve(state, 0, seed);
      expect(state.players[0]!.hand[0]!.card).toBe(prize);
      expect(state.pendingCards).toEqual([]);
      expect(sizes(state)).toEqual([3, 3]);
      expect(score(state)).toEqual([3, 0]);
      expect(state.turn?.player).toBe(state.players[0]!.id);
    },
  );

  it.each(seeds)(
    "a first-turn streak and star with no starting cards fill two empty slots (seed %i)",
    (seed) => {
      let state = streakAndStar(0, seed);
      expect(sizes(state)).toEqual([0, 0]);
      state = resolve(state, 0, seed);
      state = resolve(state, 1, seed);
      expect(state.pendingCards).toEqual([]);
      expect(sizes(state)).toEqual([2, 0]);
    },
  );

  it.each(seeds)(
    "with 3 starting cards the last-place card is a choice, then the shop sells for a discard (seed %i)",
    (seed) => {
      let state = guess(opening({ startingCards: 3, shop: true }, seed), seed);
      expect(score(state)).toEqual([12, 0]);
      state = act(state, { type: "nextRound" }, seed);
      expect(state.pendingCards).toMatchObject([
        { player: state.players[1]!.id, source: "lastPlace" },
      ]);
      expect(state.phase.kind).toBe("roundEnd");
      state = resolve(state, 2, seed);
      expect(state.phase.kind).toBe("shop");

      // Bia starts round 2, so she shops first, and has no points.
      state = act(state, { type: "shopSkip" }, seed);
      state = act(state, { type: "shopChoose", option: "uncommon" }, seed);
      const refused = act(state, { type: "shopBuy" }, seed);
      expect(refused).toBe(state);
      state = act(state, { type: "shopBuy", discard: 1 }, seed);
      expect(score(state)).toEqual([12 - config.shopPrices.uncommon, 0]);
      expect(sizes(state)).toEqual([3, 3]);
      state = act(state, { type: "shopContinue" }, seed);
      expect(state.phase.kind).toBe("turn");
      expect(state.turn?.player).toBe(state.players[1]!.id);
    },
  );

  it.each(seeds)(
    "players tied for last with 3 starting cards each choose before round 2 (seed %i)",
    (seed) => {
      let state = opening({ startingCards: 3 }, seed, ["Ana", "Bia", "Leo"]);
      state = act(guess(state, seed), { type: "nextRound" }, seed);
      state = act(state, { type: "closeLastPlaceCards" }, seed);
      expect(state.pendingCards).toHaveLength(2);
      state = resolve(state, 0, seed);
      expect(state.phase.kind).toBe("roundEnd");
      state = resolve(state, "new", seed);
      expect(state.phase.kind).toBe("turn");
      expect(state.roundNumber).toBe(2);
      expect(sizes(state)).toEqual([3, 3, 3]);
    },
  );

  it("with no starting cards the last-place card and a purchase go to empty hands", () => {
    let state = guess(opening({ startingCards: 0, shop: true }, 1), 1);
    state = act(state, { type: "nextRound" });
    state = act(state, { type: "closeLastPlaceCards" });
    expect(sizes(state)).toEqual([0, 1]);
    state = act(state, { type: "shopSkip" });
    state = act(state, { type: "shopChoose", option: "rare" });
    state = act(state, { type: "shopBuy" });
    expect(sizes(state)).toEqual([1, 1]);
    expect(score(state)).toEqual([12 - config.shopPrices.rare, 0]);
  });
});

describe("a save from before the setting", () => {
  const older: Settings = { ...defaultSettings };
  delete older.startingCards;

  it("deals 1 card in a new game, on play again and after back to lobby", () => {
    let state: GameState = { ...newLobby(), settings: older };
    for (const name of ["Ana", "Bia"])
      state = act(state, { type: "addPlayer", name });
    state = act(state, { type: "createGame" });
    expect(sizes(state)).toEqual([1, 1]);

    state = act(act(state, { type: "endGame" }), { type: "playAgain" }, 2);
    expect(state.phase.kind).toBe("turn");
    expect(sizes(state)).toEqual([1, 1]);

    state = act(act(state, { type: "endGame" }), { type: "backToLobby" });
    expect(sizes(state)).toEqual([0, 0]);
    // Another setting still changes, and the number can now be chosen.
    state = act(state, { type: "updateSettings", settings: { shop: true } });
    expect(state.settings.shop).toBe(true);
    expect(sizes(act(state, { type: "createGame" }, 3))).toEqual([1, 1]);
    state = act(state, {
      type: "updateSettings",
      settings: { startingCards: 3 },
    });
    expect(sizes(act(state, { type: "createGame" }, 3))).toEqual([3, 3]);
  });
});

describe("the lobby's number after a game", () => {
  it("no starting cards stay none on play again and after back to lobby", () => {
    let state = act(opening({ startingCards: 0 }, 1), { type: "endGame" });
    expect(sizes(act(state, { type: "playAgain" }))).toEqual([0, 0]);
    state = act(state, { type: "backToLobby" });
    expect(state.settings.startingCards).toBe(0);
    expect(sizes(act(state, { type: "createGame" }))).toEqual([0, 0]);
  });
});

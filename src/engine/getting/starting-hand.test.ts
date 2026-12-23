import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { defaultSettings } from "../actions/lobby";
import { config } from "../config";
import { defenses, drawCard } from "../deck";
import type { CardId, GameState } from "../types";
import { startingHand } from "./starting-hand";

// Wraps the real draw so the odds test can read the pool it was called with.
vi.mock("../deck", async (importActual) => {
  const actual = await importActual<typeof import("../deck")>();
  return { ...actual, drawCard: vi.fn(actual.drawCard) };
});

const meta = { now: 0, seed: 1 };
const seeds = Array.from({ length: 300 }, (_, i) => i + 1);

const dealing = (startingCards?: number, shop = false): GameState => {
  const state = makeState();
  return { ...state, settings: { ...state.settings, shop, startingCards } };
};

const sweep = (state = dealing(2)): GameState[] =>
  seeds.map((seed) => startingHand(state, { now: 0, seed }));

const hands = (states: GameState[]): CardId[][] =>
  states.flatMap((s) => s.players.map((p) => p.hand.map((h) => h.card)));

const isIn = (list: readonly CardId[], card: CardId) => list.includes(card);

describe("startingHand", () => {
  it.each([false, true])(
    "each player gets 1 card by default (shop %s)",
    (shop) => {
      const settings = { ...defaultSettings, shop };
      const next = startingHand(makeState({ settings }), meta);
      for (const p of next.players) expect(p.hand).toHaveLength(1);
    },
  );

  it("an older save without the setting deals 1 card", () => {
    const next = startingHand(dealing(undefined), meta);
    for (const p of next.players) expect(p.hand).toHaveLength(1);
  });

  it.each([0, 1, 2, 3])("each player gets the lobby's %i cards", (count) => {
    for (const shop of [false, true]) {
      const next = startingHand(dealing(count, shop), meta);
      for (const p of next.players) expect(p.hand).toHaveLength(count);
      expect(next.pendingCards).toEqual([]);
    }
  });

  it.each([1, 2, 3])("no rare card in a starting hand of %i", (count) => {
    for (const card of hands(sweep(dealing(count))).flat()) {
      expect(isIn(config.rarity.rare, card)).toBe(false);
    }
  });

  it("no two copies of a card that isn't a defense in one hand", () => {
    for (const hand of hands(sweep(dealing(3)))) {
      const others = hand.filter((card) => !isIn(defenses, card));
      expect(new Set(others).size).toBe(others.length);
    }
  });

  it("the draw uses the 2 in 3 common odds", () => {
    vi.mocked(drawCard).mockClear();
    startingHand(dealing(2), meta);
    const calls = vi.mocked(drawCard).mock.calls;
    expect(calls).toHaveLength(6);
    for (const [pool] of calls) {
      expect(pool).toEqual({ odds: config.startingHandOdds });
    }
  });

  it("common and uncommon both come up", () => {
    const cards = hands(sweep()).flat();
    expect(cards.some((c) => isIn(config.rarity.common, c))).toBe(true);
    expect(cards.some((c) => isIn(config.rarity.uncommon, c))).toBe(true);
  });

  it("a defense is dealt face down", () => {
    const held = sweep().flatMap((s) => s.players.flatMap((p) => p.hand));
    expect(held.some((h) => isIn(defenses, h.card))).toBe(true);
    for (const h of held) expect(h.faceUp).toBe(!isIn(defenses, h.card));
  });

  it("the same seed deals the same hands", () => {
    const state = makeState();
    expect(startingHand(state, { now: 0, seed: 7 })).toEqual(
      startingHand(state, { now: 0, seed: 7 }),
    );
  });

  it("each card dealt is announced", () => {
    const next = startingHand(dealing(2), meta);
    const earned = next.events.filter((e) => e.kind === "cardEarned");
    expect(earned).toHaveLength(6);
    for (const e of earned) {
      expect(e).toMatchObject({ source: "start", waits: false });
    }
  });

  it("eight players each get their cards", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const next = startingHand(
      { ...dealing(2), players: ids.map((id) => makePlayer(id)) },
      meta,
    );
    expect(next.players.flatMap((p) => p.hand)).toHaveLength(16);
    for (const hand of hands([next])) {
      expect(hand).toHaveLength(2);
      const others = hand.filter((card) => !isIn(defenses, card));
      expect(new Set(others).size).toBe(others.length);
    }
  });
});

describe("startingHand edge cases", () => {
  it("two players may open with the same card", () => {
    const shared = sweep().some((s) => {
      const [a, b] = s.players.map((p) => p.hand.map((h) => h.card));
      return a!.some((card) => b!.includes(card));
    });
    expect(shared).toBe(true);
  });

  it("two defenses in one hand are both face down", () => {
    const both = sweep()
      .flatMap((s) => s.players.map((p) => p.hand))
      .find((hand) => hand.every((h) => isIn(defenses, h.card)));
    expect(both).toBeDefined();
    for (const h of both!) expect(h.faceUp).toBe(false);
  });

  it("no starting card counts down like a rare card", () => {
    for (const s of sweep()) {
      for (const p of s.players) {
        for (const h of p.hand) expect(h.roundsLeft).toBeNull();
      }
    }
  });

  it("dealing changes no score, streak or turn", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { score: 3, streak: 1 }),
        makePlayer("bruno"),
      ],
    });
    const next = startingHand(state, meta);
    expect(next.players.map((p) => [p.score, p.streak])).toEqual([
      [3, 1],
      [0, 0],
    ]);
    expect(next.turn).toEqual(state.turn);
    expect(next.phase).toEqual(state.phase);
  });

  it("the deal depends on the seed, not on the time", () => {
    const state = makeState();
    expect(startingHand(state, { now: 0, seed: 7 })).toEqual(
      startingHand(state, { now: 99999, seed: 7 }),
    );
    const differs = seeds.some(
      (seed) =>
        JSON.stringify(hands([startingHand(state, { now: 0, seed })])) !==
        JSON.stringify(hands([startingHand(state, { now: 0, seed: 1 })])),
    );
    expect(differs).toBe(true);
  });

  it("each announcement has its own id and nextId moves past them", () => {
    const next = startingHand({ ...dealing(2), nextId: 10 }, meta);
    const ids = next.events.map((e) => e.id);
    expect(ids).toEqual([10, 11, 12, 13, 14, 15]);
    expect(next.nextId).toBe(16);
  });

  it("the deal goes in turn order, two cards per player", () => {
    const next = startingHand(dealing(2), meta);
    const order = next.events.flatMap((e) =>
      e.kind === "cardEarned" ? [e.player] : [],
    );
    expect(order).toEqual(["ana", "ana", "bruno", "bruno", "carla", "carla"]);
  });

  it("a two-player game deals two cards each", () => {
    const next = startingHand(
      { ...dealing(2), players: [makePlayer("ana"), makePlayer("bruno")] },
      meta,
    );
    expect(next.players.map((p) => p.hand.length)).toEqual([2, 2]);
  });
});

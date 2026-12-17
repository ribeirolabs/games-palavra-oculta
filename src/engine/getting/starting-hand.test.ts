import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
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

const sweep = (state = makeState()): GameState[] =>
  seeds.map((seed) => startingHand(state, { now: 0, seed }));

const hands = (states: GameState[]): CardId[][] =>
  states.flatMap((s) => s.players.map((p) => p.hand.map((h) => h.card)));

const isIn = (list: readonly CardId[], card: CardId) => list.includes(card);

describe("startingHand", () => {
  it("each player gets 2 cards with the shop off", () => {
    const next = startingHand(makeState(), meta);
    for (const p of next.players) expect(p.hand).toHaveLength(2);
    expect(next.pendingCards).toEqual([]);
  });

  it("each player gets 1 card with the shop on", () => {
    const state = makeState();
    const next = startingHand(
      { ...state, settings: { ...state.settings, shop: true } },
      meta,
    );
    for (const p of next.players) expect(p.hand).toHaveLength(1);
  });

  it("no rare card in a starting hand", () => {
    for (const card of hands(sweep()).flat()) {
      expect(isIn(config.rarity.rare, card)).toBe(false);
    }
  });

  it("no two copies in one hand", () => {
    for (const hand of hands(sweep())) {
      expect(new Set(hand).size).toBe(hand.length);
    }
  });

  it("the draw uses the 2 in 3 common odds", () => {
    vi.mocked(drawCard).mockClear();
    startingHand(makeState(), meta);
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
    const next = startingHand(makeState(), meta);
    const earned = next.events.filter((e) => e.kind === "cardEarned");
    expect(earned).toHaveLength(6);
    for (const e of earned) {
      expect(e).toMatchObject({ source: "start", fullHand: false });
    }
  });

  it("eight players each get their cards", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const next = startingHand(
      makeState({ players: ids.map((id) => makePlayer(id)) }),
      meta,
    );
    expect(next.players.flatMap((p) => p.hand)).toHaveLength(16);
    for (const p of next.players) {
      expect(new Set(p.hand.map((h) => h.card)).size).toBe(2);
    }
  });
});

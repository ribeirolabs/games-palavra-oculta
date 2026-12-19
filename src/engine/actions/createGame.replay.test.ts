import { describe, expect, it } from "vitest";
import { makePlayer } from "../../fixtures";
import { config } from "../config";
import { isDefense } from "../deck";
import { reduce } from "../reduce";
import type { Action, CardId, GameState } from "../types";
import { newLobby } from "./lobby";

const rare: readonly CardId[] = config.rarity.rare;

// Real reduce, deal and round start: whatever has merged, these must hold.

const lobby = (shop: boolean, count = 8): GameState => ({
  ...newLobby(),
  settings: { ...newLobby().settings, shop },
  players: Array.from({ length: count }, (_, i) =>
    makePlayer(`p${i}`, { name: `Player ${i}` }),
  ),
});

const create = (seed: number): Action => ({
  type: "createGame",
  now: 1000,
  seed,
});

describe("createGame replay", () => {
  it.each([false, true])(
    "the same lobby and seed give the same game (shop %s)",
    (shop) => {
      for (const seed of [0, 1, 7, 123456]) {
        expect(reduce(lobby(shop), create(seed))).toEqual(
          reduce(lobby(shop), create(seed)),
        );
      }
    },
  );

  it.each([false, true])(
    "no seed deals a copy of a card that isn't a defense, more than three cards or any points (shop %s)",
    (shop) => {
      for (let seed = 0; seed < 200; seed++) {
        const game = reduce(lobby(shop), create(seed));
        expect(game).not.toBe(lobby(shop));
        for (const p of game.players) {
          expect(p.score).toBe(0);
          expect(p.hand.length).toBeLessThanOrEqual(config.handSize);
          const cards = p.hand.map((h) => h.card);
          const others = cards.filter((c) => !isDefense(c));
          expect(new Set(others).size).toBe(others.length);
          expect(cards.filter((c) => rare.includes(c))).toEqual([]);
        }
        expect(game.pendingCards).toEqual([]);
      }
    },
  );

  it("a game of 2 keeps both players in lobby order", () => {
    const game = reduce(lobby(false, 2), create(5));
    expect(game.players.map((p) => p.id)).toEqual(["p0", "p1"]);
  });
});

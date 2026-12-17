import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { config } from "../config";
import { defenses } from "../deck";
import type { CardId, GameState, HeldCard, Player } from "../types";
import { lastPlaceCard } from "./last-place";

/** Values the mocked rng returns in order; `null` uses the real one. */
const mocked = vi.hoisted(() => ({ values: null as number[] | null }));

vi.mock("../rng", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../rng")>();
  return {
    ...actual,
    createRng: (seed: number, stream?: string) => {
      const values = mocked.values;
      if (!values) return actual.createRng(seed, stream);
      let i = 0;
      return () => values[i++] ?? 0;
    },
  };
});

/** Makes the next rng return these values in order. */
function seq(...values: number[]) {
  mocked.values = values;
}

beforeEach(() => {
  mocked.values = null;
});

const meta = { now: 0, seed: 1 };

const held = (card: CardId): HeldCard => ({
  card,
  faceUp: !(defenses as readonly CardId[]).includes(card),
  roundsLeft: null,
});

function scores(
  values: Record<string, number>,
  overrides?: Partial<GameState>,
  players?: Record<string, Partial<Player>>,
): GameState {
  return makeState({
    players: Object.entries(values).map(([id, score]) =>
      makePlayer(id, { score, ...players?.[id] }),
    ),
    ...overrides,
  });
}

const handOf = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand.map((h) => h.card);

const earned = (state: GameState) =>
  state.events.flatMap((e) => (e.kind === "cardEarned" ? [e] : []));

const isDefense = (card: CardId | undefined) =>
  (defenses as readonly (CardId | undefined)[]).includes(card);

const rare = config.rarity.rare as readonly (CardId | undefined)[];
const common = config.rarity.common as readonly (CardId | undefined)[];

describe("lastPlaceCard", () => {
  it("gives no card before round 2", () => {
    const state = scores({ ana: 5, bruno: 2, carla: 8 }, { roundNumber: 0 });
    expect(lastPlaceCard(state, meta)).toBe(state);
  });

  it("gives last place a card from round 2", () => {
    const next = lastPlaceCard(scores({ ana: 5, bruno: 2, carla: 8 }), meta);
    expect(handOf(next, "ana")).toEqual([]);
    expect(handOf(next, "carla")).toEqual([]);
    expect(handOf(next, "bruno")).toHaveLength(1);
    expect(earned(next)).toEqual([
      expect.objectContaining({ player: "bruno", source: "lastPlace" }),
    ]);
  });

  it("can give last place a rare card, 1 in 10", () => {
    seq(0.09, 0, 0);
    const next = lastPlaceCard(scores({ ana: 5, bruno: 2, carla: 8 }), meta);
    expect(rare).toContain(handOf(next, "bruno")[0]);
  });

  it("gives no rare card above 1 in 10", () => {
    seq(0.1, 0, 0);
    const next = lastPlaceCard(scores({ ana: 5, bruno: 2, carla: 8 }), meta);
    const [card] = next.players.find((p) => p.id === "bruno")!.hand;
    expect(isDefense(card?.card)).toBe(true);
    expect(card?.faceUp).toBe(false);
  });

  it("gives Shield or Deflect 2 times in 3, Reverse or Capture 1 in 3", () => {
    const state = scores({ ana: 5, bruno: 2, carla: 8 });
    seq(0.5, 0.66, 0);
    expect(["shield", "deflect"]).toContain(
      handOf(lastPlaceCard(state, meta), "bruno")[0],
    );
    seq(0.5, 0.67, 0);
    expect(["reverse", "capture"]).toContain(
      handOf(lastPlaceCard(state, meta), "bruno")[0],
    );
  });

  it("gives a player who holds a defense a common card instead", () => {
    seq(0.5, 0, 0);
    const state = scores({ ana: 5, bruno: 2, carla: 8 }, undefined, {
      bruno: { hand: [held("shield")] },
    });
    const card = handOf(lastPlaceCard(state, meta), "bruno")[1];
    expect(common).toContain(card);
    expect(isDefense(card)).toBe(false);
  });

  it("counts a waiting defense as held", () => {
    seq(0.5, 0, 0);
    const state = scores(
      { ana: 5, bruno: 2, carla: 8 },
      {
        pendingCards: [
          { id: 1, player: "bruno", card: "reverse", source: "streak" },
        ],
        nextId: 2,
      },
    );
    const card = earned(lastPlaceCard(state, meta))[0]?.card;
    expect(common).toContain(card);
    expect(isDefense(card)).toBe(false);
  });

  it("gives each player tied for last a card with no chance of rare", () => {
    seq(0, 0, 0, 0);
    const next = lastPlaceCard(scores({ ana: 2, bruno: 2, carla: 8 }), meta);
    for (const id of ["ana", "bruno"]) {
      const [card] = handOf(next, id);
      expect(isDefense(card)).toBe(true);
      expect(rare).not.toContain(card);
    }
    expect(handOf(next, "carla")).toEqual([]);
  });

  it("gives nobody a card when all scores are equal", () => {
    const state = scores({ ana: 4, bruno: 4, carla: 4 });
    expect(lastPlaceCard(state, meta)).toBe(state);
  });

  it("leaves out a player who just joined", () => {
    seq(0.5, 0, 0);
    const state = scores(
      { ana: 5, bruno: 2, carla: 0 },
      { roundNumber: 3 },
      { carla: { joinedRound: 3 } },
    );
    const next = lastPlaceCard(state, meta);
    expect(handOf(next, "carla")).toEqual([]);
    expect(handOf(next, "bruno")).toHaveLength(1);
  });

  it("doesn't turn last place into a tie when a player joins", () => {
    seq(0, 0, 0);
    const state = scores(
      { ana: 5, bruno: 2, carla: 2 },
      { roundNumber: 3 },
      { carla: { joinedRound: 3 } },
    );
    const next = lastPlaceCard(state, meta);
    expect(handOf(next, "carla")).toEqual([]);
    expect(rare).toContain(handOf(next, "bruno")[0]);
  });

  it("counts a joined player after one full round", () => {
    seq(0, 0, 0, 0);
    const state = scores(
      { ana: 5, bruno: 2, carla: 2 },
      { roundNumber: 4 },
      { carla: { joinedRound: 3 } },
    );
    const next = lastPlaceCard(state, meta);
    for (const id of ["bruno", "carla"]) {
      expect(handOf(next, id)).toHaveLength(1);
      expect(rare).not.toContain(handOf(next, id)[0]);
    }
  });

  it("gives no card with only one player left to compare", () => {
    const state = scores(
      { ana: 5, carla: 0 },
      { roundNumber: 3 },
      { carla: { joinedRound: 3 } },
    );
    expect(lastPlaceCard(state, meta)).toBe(state);
  });

  it("never gives a copy of a held card", () => {
    const state = scores({ ana: 5, bruno: 2, carla: 8 }, undefined, {
      bruno: { hand: [held("remove-1-letter"), held("shield")] },
    });
    for (let seed = 0; seed < 200; seed++) {
      const card = handOf(lastPlaceCard(state, { now: 0, seed }), "bruno")[2];
      expect(card).toBeDefined();
      expect(card).not.toBe("remove-1-letter");
    }
  });

  it("falls back when every rare card is held", () => {
    seq(0, 0, 0, 0, 0);
    const state = scores(
      { ana: 5, bruno: 2, carla: 8 },
      {
        pendingCards: [
          { id: 1, player: "bruno", card: "remove-3-letters", source: "prize" },
        ],
        nextId: 2,
      },
      {
        bruno: {
          hand: [held("cut-in"), held("all-or-nothing"), held("toll")],
        },
      },
    );
    const card = earned(lastPlaceCard(state, meta))[0]?.card;
    expect(card).toBeDefined();
    expect(rare).not.toContain(card);
  });

  it("makes the card wait when the hand is full", () => {
    seq(0.5, 0, 0);
    const state = scores({ ana: 5, bruno: 2, carla: 8 }, undefined, {
      bruno: {
        hand: [held("remove-1-letter"), held("double"), held("x-ray")],
      },
    });
    const next = lastPlaceCard(state, meta);
    expect(next.pendingCards).toEqual([
      expect.objectContaining({ player: "bruno", source: "lastPlace" }),
    ]);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { config } from "../config";
import { defenses } from "../deck";
import type { CardId, GameState, HeldCard, Player } from "../types";
import { lastPlaceCard, lastPlaceRecipients } from "./last-place";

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

describe("lastPlaceCard with players away", () => {
  const away = { ana: { away: true } };

  it("an away player in last place gets no card and the next present one does", () => {
    const next = lastPlaceCard(
      scores({ ana: 1, bruno: 5, carla: 9 }, {}, away),
      meta,
    );
    expect(earned(next).map((e) => e.player)).toEqual(["bruno"]);
  });

  it("a player back again in last place gets the card at once", () => {
    expect(lastPlaceRecipients(scores({ ana: 1, bruno: 5, carla: 9 }))).toEqual(
      ["ana"],
    );
  });

  it("an away player tied for last doesn't make it a tie", () => {
    expect(
      lastPlaceRecipients(scores({ ana: 1, bruno: 1, carla: 9 }, {}, away)),
    ).toEqual(["bruno"]);
  });

  it("nobody gets a card when all present scores are equal", () => {
    expect(
      lastPlaceRecipients(scores({ ana: 1, bruno: 5, carla: 5 }, {}, away)),
    ).toEqual([]);
  });
});

describe("lastPlaceCard edge cases", () => {
  it("gives nobody a card when the only two players are tied", () => {
    const state = scores({ ana: 0, bruno: 0 });
    expect(lastPlaceCard(state, meta)).toBe(state);
  });

  it("gives the lower of two players the card", () => {
    const next = lastPlaceCard(scores({ ana: 3, bruno: 1 }), meta);
    expect(handOf(next, "ana")).toEqual([]);
    expect(handOf(next, "bruno")).toHaveLength(1);
  });

  it("gives nobody a card when a joiner is below and the rest are tied", () => {
    const state = scores(
      { ana: 5, bruno: 5, carla: 2 },
      { roundNumber: 3 },
      { carla: { joinedRound: 3 } },
    );
    expect(lastPlaceCard(state, meta)).toBe(state);
  });

  it("leaves out a player who joined after round 1 at the start of round 2", () => {
    const state = scores(
      { ana: 5, bruno: 3, carla: 3 },
      { roundNumber: 1 },
      { carla: { joinedRound: 1 } },
    );
    const next = lastPlaceCard(state, meta);
    expect(handOf(next, "carla")).toEqual([]);
    expect(handOf(next, "bruno")).toHaveLength(1);
  });

  it("gives a tied player who holds a defense a common card and the other a defense", () => {
    seq(0, 0, 0, 0);
    const state = scores({ ana: 1, bruno: 1, carla: 8 }, undefined, {
      ana: { hand: [held("deflect")] },
    });
    const next = lastPlaceCard(state, meta);
    const anaCard = handOf(next, "ana")[1];
    expect(common).toContain(anaCard);
    expect(isDefense(anaCard)).toBe(false);
    expect(isDefense(handOf(next, "bruno")[0])).toBe(true);
  });

  it("gives a tied player with a full hand a waiting card and the other one in hand", () => {
    const state = scores({ ana: 1, bruno: 1, carla: 8 }, undefined, {
      ana: { hand: [held("double"), held("x-ray"), held("block")] },
    });
    const next = lastPlaceCard(state, meta);
    expect(handOf(next, "ana")).toEqual(["double", "x-ray", "block"]);
    expect(next.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "lastPlace" }),
    ]);
    expect(handOf(next, "bruno")).toHaveLength(1);
  });

  it("gives 7 of 8 players tied for last a card each in turn order, never rare", () => {
    const values = Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => [`p${i}`, i === 3 ? 4 : 0]),
    );
    const state = scores(values);
    for (let seed = 0; seed < 100; seed++) {
      const next = lastPlaceCard(state, { now: 0, seed });
      const events = earned(next);
      expect(events.map((e) => e.player)).toEqual([
        "p0",
        "p1",
        "p2",
        "p4",
        "p5",
        "p6",
        "p7",
      ]);
      expect(events.every((e) => !rare.includes(e.card))).toBe(true);
      const ids = events.map((e) => e.id);
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
      expect(handOf(next, "p3")).toEqual([]);
    }
  });

  it("gives a rare card face up with all 3 rounds left", () => {
    seq(0, 0, 0);
    const next = lastPlaceCard(scores({ ana: 5, bruno: 2, carla: 8 }), meta);
    const card = next.players.find((p) => p.id === "bruno")!.hand[0];
    expect(rare).toContain(card?.card);
    expect(card).toMatchObject({ faceUp: true, roundsLeft: 3 });
  });

  it("gives no card when a defense holder has every common card", () => {
    const state = scores(
      { ana: 5, bruno: 2, carla: 8 },
      {
        pendingCards: [
          { id: 1, player: "bruno", card: "pressure", source: "prize" },
          { id: 2, player: "bruno", card: "banned-letter", source: "prize" },
        ],
        nextId: 3,
      },
      {
        bruno: {
          hand: [
            held("shield"),
            held("remove-1-letter"),
            held("second-chance"),
          ],
        },
      },
    );
    seq(0.5, 0, 0);
    expect(lastPlaceCard(state, meta)).toBe(state);
  });

  it("never changes a score, a full hand or holds two equal cards", () => {
    const state = scores({ ana: 5, bruno: 2, carla: 2 }, undefined, {
      bruno: { hand: [held("shield"), held("double")] },
      carla: { hand: [held("remove-1-letter")] },
    });
    for (let seed = 0; seed < 200; seed++) {
      const next = lastPlaceCard(state, { now: 0, seed });
      for (const p of next.players) {
        const before = state.players.find((q) => q.id === p.id)!;
        expect(p.score).toBe(before.score);
        expect(p.hand.length).toBeLessThanOrEqual(config.handSize);
        const all = [
          ...p.hand.map((h) => h.card),
          ...next.pendingCards
            .filter((c) => c.player === p.id)
            .map((c) => c.card),
        ];
        expect(new Set(all).size).toBe(all.length);
      }
    }
  });

  it("gives the same cards for the same seed and leaves the given state alone", () => {
    const state = scores({ ana: 5, bruno: 2, carla: 2 });
    const copy = structuredClone(state);
    const a = lastPlaceCard(state, { now: 0, seed: 42 });
    const b = lastPlaceCard(state, { now: 0, seed: 42 });
    expect(a).toEqual(b);
    expect(state).toEqual(copy);
  });
});

describe("lastPlaceRecipients", () => {
  it("names the players tied for last", () => {
    expect(lastPlaceRecipients(scores({ ana: 2, bruno: 2, carla: 8 }))).toEqual(
      ["ana", "bruno"],
    );
  });

  it("names nobody before round 2", () => {
    const state = scores({ ana: 5, bruno: 2, carla: 8 }, { roundNumber: 0 });
    expect(lastPlaceRecipients(state)).toEqual([]);
  });

  it("names nobody when all scores are equal", () => {
    expect(lastPlaceRecipients(scores({ ana: 4, bruno: 4, carla: 4 }))).toEqual(
      [],
    );
  });

  it("leaves out a player who just joined", () => {
    const state = scores(
      { ana: 5, bruno: 2, carla: 0 },
      { roundNumber: 3 },
      { carla: { joinedRound: 3 } },
    );
    expect(lastPlaceRecipients(state)).toEqual(["bruno"]);
  });
});

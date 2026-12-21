import { afterEach, describe, expect, it, vi } from "vitest";
import { makeRound, makeState } from "../../fixtures";
import { continueHeldCards } from "../../fixtures/fix-streak-card-dismiss";
import resolveHandlers from "../actions/resolveIncomingCard";
import xRay from "../cards/x-ray";
import { config } from "../config";
import { cardType } from "../deck";
import type { CardId, GameState, HeldCard, Reveal } from "../types";
import { afterReveal } from "./index";
import { drawPrize, prizeCard } from "./prize";

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12. Star on the D.

const { fixed } = vi.hoisted(() => ({
  fixed: { values: null as number[] | null },
}));
vi.mock("../rng", async (importOriginal) => {
  const real = await importOriginal<typeof import("../rng")>();
  return {
    ...real,
    createRng: (seed: number, stream?: string) => {
      const values = fixed.values;
      if (!values) return real.createRng(seed, stream);
      let i = 0;
      return () => values[i++] ?? 0;
    },
  };
});

afterEach(() => {
  fixed.values = null;
});

const meta = { now: 0, seed: 1 };
const reveal: Reveal = { player: "ana", positions: [4], source: "letter" };
const advantages = (Object.keys(cardType) as CardId[]).filter(
  (c) => cardType[c] === "advantage",
);

const held = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

function withPrize(overrides?: Partial<GameState>): GameState {
  return makeState({ round: makeRound({ prizePosition: 4 }), ...overrides });
}

function setAna(
  state: GameState,
  changes: Partial<GameState["players"][number]>,
): GameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === "ana" ? { ...p, ...changes } : p,
    ),
  };
}

const hand = (state: GameState, id = "ana") =>
  state.players.find((p) => p.id === id)!.hand.map((h) => h.card);

const earnedEvents = (state: GameState) =>
  state.events.flatMap((e) => (e.kind === "cardEarned" ? [e] : []));

const prizeEarned = (state: GameState) =>
  earnedEvents(state).find((e) => e.source === "prize");

const resolve = (
  state: GameState,
  pending: number,
  discard: number | "new",
): GameState =>
  (
    resolveHandlers.resolveIncomingCard as unknown as (
      s: GameState,
      a: { pending: number; discard: number | "new" },
    ) => GameState
  )(state, { pending, discard });

describe("prize: how the star is revealed", () => {
  it("an X-Ray on the star loses the prize, so a later reveal of it earns nothing", () => {
    const afterXRay = xRay.play(
      withPrize(),
      { player: "ana", card: "x-ray" },
      meta,
      { kind: "position", position: 4 },
    );
    expect(afterXRay.round?.prizeLost).toBe(true);
    const later: Reveal = {
      player: "bruno",
      positions: [4],
      source: "letter",
    };
    expect(prizeCard(afterXRay, later, meta)).toBe(afterXRay);
  });

  it("a lost prize still lets the streak card through on the same letter", () => {
    const state = setAna(
      makeState({ round: makeRound({ prizePosition: 4, prizeLost: true }) }),
      { streak: 3 },
    );
    const next = afterReveal(state, reveal, meta);
    expect(earnedEvents(next).map((e) => e.source)).toEqual(["streak"]);
  });

  it("a word guess that reveals the star and completes a streak earns only the streak card", () => {
    const state = setAna(withPrize(), { streak: 3 });
    const guess: Reveal = {
      player: "ana",
      positions: [0, 1, 2, 4, 5],
      source: "guess",
    };
    const next = afterReveal(state, guess, meta);
    expect(earnedEvents(next).map((e) => e.source)).toEqual(["streak"]);
    expect(next.heldBack ?? []).toEqual([]);
  });
});

describe("prize and streak on the same letter", () => {
  it("with two cards in hand the streak card fills it after Continuar and the prize waits, never the same card", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const state = setAna(withPrize(), {
        streak: 3,
        hand: [held("remove-1-letter"), held("curse")],
      });
      const shown = afterReveal(state, reveal, { now: 0, seed });
      const next = continueHeldCards(shown, 0, seed);
      const [streak, prize] = earnedEvents(next);
      expect(streak?.source).toBe("streak");
      expect(prize?.source).toBe("prize");
      expect(prize?.fullHand).toBe(true);
      expect(hand(next)).toHaveLength(3);
      expect(hand(next)).not.toContain(prize!.card);
      expect(next.pendingCards).toEqual([
        expect.objectContaining({ player: "ana", source: "prize" }),
      ]);
      expect(next.heldBack ?? []).toEqual([]);
    }
  });

  it("with one card in hand both go into the hand, two different cards", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const state = setAna(withPrize(), {
        streak: 3,
        hand: [held("second-chance")],
      });
      const next = continueHeldCards(
        afterReveal(state, reveal, { now: 0, seed }),
        0,
        seed,
      );
      expect(earnedEvents(next).map((e) => e.source)).toEqual([
        "streak",
        "prize",
      ]);
      expect(new Set(hand(next)).size).toBe(3);
      expect(next.pendingCards).toEqual([]);
    }
  });

  it("a full hand from the first: after the swap, the held-back prize leaves out the new hand", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const start = setAna(withPrize(), {
        streak: 3,
        hand: [held("shield"), held("block"), held("toll")],
      });
      const waiting = afterReveal(start, reveal, { now: 0, seed });
      expect(waiting.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);
      const streakCard = waiting.pendingCards[0]!;
      const chosen = resolve(waiting, streakCard.id, 0);
      expect(hand(chosen)).toEqual([streakCard.card, "block", "toll"]);

      const drawn = drawPrize(chosen, "ana", { now: 0, seed });
      const prize = prizeEarned(drawn);
      expect(prize).toBeDefined();
      expect(cardType[prize!.card]).toBe("advantage");
      expect(prize!.card).not.toBe(streakCard.card);
      expect(prize!.fullHand).toBe(true);
    }
  });

  it("a full hand from the first: giving up the streak card, the prize may be any Advantage card not in hand", () => {
    const start = setAna(withPrize(), {
      streak: 3,
      hand: [held("shield"), held("block"), held("toll")],
    });
    const waiting = afterReveal(start, reveal, meta);
    const kept = resolve(waiting, waiting.pendingCards[0]!.id, "new");
    expect(kept.pendingCards).toEqual([]);
    const drawn = drawPrize(kept, "ana", meta);
    expect(drawn.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "prize" }),
    ]);
    expect(hand(drawn)).toEqual(["shield", "block", "toll"]);
  });
});

describe("prize with Advantage cards already held", () => {
  it("every Advantage card held or waiting: no card, nothing changes", () => {
    const [a, b, c, ...rest] = advantages;
    let state = setAna(withPrize(), { hand: [held(a!), held(b!), held(c!)] });
    state = {
      ...state,
      pendingCards: rest.map((card, i) => ({
        id: 100 + i,
        player: "ana",
        card,
        source: "streak" as const,
      })),
    };
    expect(advantages).toHaveLength(7);
    expect(drawPrize(state, "ana", meta)).toBe(state);
  });

  it("three Advantage cards in hand: the prize is always another Advantage card", () => {
    const state = setAna(withPrize(), {
      hand: [held("double"), held("x-ray"), held("extra-life")],
    });
    for (let seed = 1; seed <= 300; seed++) {
      const card = prizeEarned(
        prizeCard(state, reveal, { now: 0, seed }),
      )?.card;
      expect(card).toBeDefined();
      expect(cardType[card!]).toBe("advantage");
      expect(["double", "x-ray", "extra-life"]).not.toContain(card);
    }
  });

  it("both common Advantage cards held and a common roll: falls back to another Advantage card, never an attack or defense", () => {
    const state = setAna(withPrize(), {
      hand: [held("remove-1-letter"), held("second-chance")],
    });
    for (const second of [0, 0.5, 0.99]) {
      fixed.values = [0.1, second];
      const card = prizeEarned(prizeCard(state, reveal, meta))?.card;
      expect(card).toBeDefined();
      expect(cardType[card!]).toBe("advantage");
      expect(["remove-1-letter", "second-chance"]).not.toContain(card);
    }
  });

  it("a rare roll with both rare Advantage cards held falls back to a common or uncommon Advantage card", () => {
    const state = setAna(withPrize(), {
      hand: [held("all-or-nothing"), held("remove-3-letters")],
    });
    fixed.values = [0.95, 0.99];
    const card = prizeEarned(prizeCard(state, reveal, meta))?.card;
    expect([
      "remove-1-letter",
      "second-chance",
      "double",
      "x-ray",
      "extra-life",
    ]).toContain(card);
  });
});

describe("held-back prize draws", () => {
  it("two players' held-back draws stay queued in order", () => {
    const state = withPrize({
      pendingCards: [
        { id: 50, player: "ana", card: "block", source: "streak" },
      ],
      heldBack: [{ kind: "prizeDraw", player: "bruno" }],
    });
    const next = prizeCard(state, reveal, meta);
    expect(next.heldBack).toEqual([
      { kind: "prizeDraw", player: "bruno" },
      { kind: "prizeDraw", player: "ana" },
    ]);
    expect(prizeEarned(next)).toBeUndefined();
  });

  it("each queued draw leaves out only its own player's hand", () => {
    let state = setAna(withPrize(), { hand: [held("double")] });
    state = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [held("x-ray")] } : p,
      ),
    };
    fixed.values = [0.61, 0];
    const afterBruno = continueHeldCards(drawPrize(state, "bruno", meta));
    expect(prizeEarned(afterBruno)?.card).toBe("double");
    fixed.values = [0.61, 0];
    const afterAna = continueHeldCards(drawPrize(afterBruno, "ana", meta));
    expect(hand(afterAna)).toEqual(["double", "x-ray"]);
  });
});

describe("prize randomness", () => {
  it("the same seed gives the same streak and prize cards, whatever the time", () => {
    const state = setAna(withPrize(), { streak: 3 });
    for (let seed = 1; seed <= 50; seed++) {
      expect(afterReveal(state, reveal, { now: 0, seed })).toEqual(
        afterReveal(state, reveal, { now: 123456, seed }),
      );
    }
  });

  it("different seeds give different prize cards", () => {
    const cards = new Set<CardId>();
    for (let seed = 1; seed <= 100; seed++) {
      cards.add(
        prizeEarned(prizeCard(withPrize(), reveal, { now: 0, seed }))!.card,
      );
    }
    expect(cards.size).toBe(7);
  });

  it("over many seeds the prize is about 60% common, 30% uncommon, 10% rare", () => {
    const runs = 6000;
    const counts = { common: 0, uncommon: 0, rare: 0 };
    const perCard: Partial<Record<CardId, number>> = {};
    for (let seed = 1; seed <= runs; seed++) {
      const card = prizeEarned(
        prizeCard(withPrize(), reveal, { now: 0, seed }),
      )!.card;
      perCard[card] = (perCard[card] ?? 0) + 1;
      const level = (["common", "uncommon", "rare"] as const).find((l) =>
        (config.rarity[l] as readonly CardId[]).includes(card),
      )!;
      counts[level]++;
    }
    expect(Math.abs(counts.common / runs - 0.6)).toBeLessThan(0.03);
    expect(Math.abs(counts.uncommon / runs - 0.3)).toBeLessThan(0.03);
    expect(Math.abs(counts.rare / runs - 0.1)).toBeLessThan(0.02);
    // Within a level, cards are drawn evenly.
    expect(Math.abs(perCard["remove-1-letter"]! / runs - 0.3)).toBeLessThan(
      0.03,
    );
    expect(Math.abs(perCard["double"]! / runs - 0.1)).toBeLessThan(0.02);
    expect(Math.abs(perCard["all-or-nothing"]! / runs - 0.05)).toBeLessThan(
      0.015,
    );
  });
});

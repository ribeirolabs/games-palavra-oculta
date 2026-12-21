import { afterEach, describe, expect, it, vi } from "vitest";
import { makeRound, makeState } from "../../fixtures";
import { continueHeldCards } from "../../fixtures/fix-streak-card-dismiss";
import { config } from "../config";
import { cardType, drawCard } from "../deck";
import type { CardId, GameState, HeldCard, Reveal } from "../types";
import { afterReveal } from "./index";
import { drawPrize, prizeCard } from "./prize";

// `fixed.values` replaces the prize's random numbers when set; otherwise the
// real seeded generator runs.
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
vi.mock("../deck", async (importOriginal) => {
  const real = await importOriginal<typeof import("../deck")>();
  return { ...real, drawCard: vi.fn(real.drawCard) };
});

afterEach(() => {
  fixed.values = null;
  vi.mocked(drawCard).mockClear();
});

const meta = { now: 0, seed: 1 };
// Position 4 is the D in "pão de queijo".
const reveal: Reveal = { player: "ana", positions: [4], source: "letter" };

function held(card: CardId): HeldCard {
  return { card, faceUp: true, roundsLeft: null };
}

function withPrize(overrides?: Partial<GameState>): GameState {
  return makeState({ round: makeRound({ prizePosition: 4 }), ...overrides });
}

function setPlayer(
  state: GameState,
  id: string,
  changes: Partial<GameState["players"][number]>,
): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === id ? { ...p, ...changes } : p)),
  };
}

function player(state: GameState, id: string) {
  return state.players.find((p) => p.id === id)!;
}

/** The card the prize gave, from its `cardEarned` event. */
function earned(state: GameState): CardId | undefined {
  const event = state.events.find(
    (e) => e.kind === "cardEarned" && e.source === "prize",
  );
  return event?.kind === "cardEarned" ? event.card : undefined;
}

describe("prizeCard", () => {
  it("revealing the prize position earns a card", () => {
    const next = continueHeldCards(prizeCard(withPrize(), reveal, meta));
    const card = earned(next);
    expect(card).toBeDefined();
    expect(
      next.events.filter(
        (e) => e.kind === "cardEarned" && e.source === "prize",
      ),
    ).toHaveLength(1);
    expect(player(next, "ana").hand.map((h) => h.card)).toEqual([card]);
  });

  it("revealing another position earns nothing", () => {
    const state = withPrize();
    expect(prizeCard(state, { ...reveal, positions: [0] }, meta)).toBe(state);
  });

  it("a round with no prize position earns nothing", () => {
    const state = makeState({ round: makeRound({ prizePosition: null }) });
    expect(prizeCard(state, reveal, meta)).toBe(state);
  });

  it("an X-Ray reveal earns nothing", () => {
    const state = withPrize();
    expect(prizeCard(state, { ...reveal, source: "x-ray" }, meta)).toBe(state);
  });

  it("a prize lost to X-Ray earns nothing later", () => {
    const state = makeState({
      round: makeRound({ prizePosition: 4, prizeLost: true }),
    });
    expect(prizeCard(state, reveal, meta)).toBe(state);
  });

  it("a correct guess that reveals the star earns nothing", () => {
    const state = withPrize();
    const guess: Reveal = {
      player: "ana",
      positions: [0, 1, 2, 4, 5],
      source: "guess",
    };
    expect(prizeCard(state, guess, meta)).toBe(state);
  });

  it("the prize card is common 60%, uncommon 30%, rare 10%", () => {
    const draw = (values: number[]) => {
      fixed.values = values;
      return earned(prizeCard(withPrize(), reveal, meta));
    };
    expect(["remove-1-letter", "second-chance"]).toContain(draw([0.59, 0]));
    expect(["double", "x-ray", "extra-life"]).toContain(draw([0.61, 0]));
    expect(["double", "x-ray", "extra-life"]).toContain(draw([0.89, 0]));
    expect(["all-or-nothing", "remove-3-letters"]).toContain(draw([0.91, 0]));
  });

  it("never an attack or a defense", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const card = earned(prizeCard(withPrize(), reveal, { now: 0, seed }));
      expect(card).toBeDefined();
      expect(cardType[card!]).toBe("advantage");
    }
    expect(vi.mocked(drawCard).mock.calls[0]?.[0].only).toBe("advantage");
  });

  it("no copy of a held card", () => {
    fixed.values = [0.61, 0];
    expect(earned(prizeCard(withPrize(), reveal, meta))).toBe("double");

    const holding = setPlayer(withPrize(), "ana", { hand: [held("double")] });
    const card = earned(prizeCard(holding, reveal, meta));
    expect(["x-ray", "extra-life"]).toContain(card);
  });

  it("a full hand gets the prize card as waiting", () => {
    const hand = [held("shield"), held("block"), held("toll")];
    const state = setPlayer(withPrize(), "ana", { hand });
    const next = prizeCard(state, reveal, meta);
    expect(player(next, "ana").hand).toEqual(hand);
    expect(next.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "prize" }),
    ]);
    expect(next.events).toContainEqual(
      expect.objectContaining({
        kind: "cardEarned",
        source: "prize",
        fullHand: true,
      }),
    );
  });

  it("a rare prize card counts its 3 rounds from now", () => {
    fixed.values = [0.95, 0];
    const next = continueHeldCards(prizeCard(withPrize(), reveal, meta));
    expect(player(next, "ana").hand).toEqual([
      expect.objectContaining({ roundsLeft: config.rareExpiryRounds }),
    ]);
  });

  it("only the revealing player earns", () => {
    const next = continueHeldCards(
      prizeCard(withPrize(), { ...reveal, player: "bruno" }, meta),
    );
    expect(player(next, "bruno").hand).toHaveLength(1);
    expect(player(next, "ana").hand).toEqual([]);
  });

  it("the prize card is given with the shop on", () => {
    const state = withPrize();
    const shopOn = { ...state, settings: { ...state.settings, shop: true } };
    expect(earned(afterReveal(shopOn, reveal, meta))).toBeDefined();
  });

  it("both cards when the letter also completes a streak", () => {
    const state = setPlayer(withPrize(), "ana", { streak: 3 });
    // The prize card is drawn after Continuar on the streak card.
    const next = continueHeldCards(afterReveal(state, reveal, meta));
    const sources = next.events.flatMap((e) =>
      e.kind === "cardEarned" ? [e.source] : [],
    );
    expect(sources).toEqual(["streak", "prize"]);
    expect(player(next, "ana").hand).toHaveLength(2);
  });

  it("the same seed gives the same card, whatever the time", () => {
    const state = withPrize();
    expect(prizeCard(state, reveal, { now: 0, seed: 5 })).toEqual(
      prizeCard(state, reveal, { now: 777, seed: 5 }),
    );
  });
});

describe("held-back prize draw", () => {
  const pending = (playerId: string) => ({
    id: 99,
    player: playerId,
    card: "block" as CardId,
    source: "streak" as const,
  });

  it("the prize draw is held back when the streak card waits", () => {
    const state = setPlayer(withPrize(), "ana", {
      streak: 3,
      hand: [held("shield"), held("block"), held("toll")],
    });
    const next = afterReveal(state, reveal, meta);
    expect(next.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "streak" }),
    ]);
    expect(earned(next)).toBeUndefined();
    expect(next.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);
  });

  it("a card already waiting holds the prize back too", () => {
    const state = withPrize({ pendingCards: [pending("ana")] });
    const next = prizeCard(state, reveal, meta);
    expect(earned(next)).toBeUndefined();
    expect(next.pendingCards).toEqual(state.pendingCards);
    expect(next.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);
  });

  it("a held-back draw keeps what was already held back", () => {
    const state = withPrize({
      pendingCards: [pending("ana")],
      heldBack: [{ kind: "shopOrRoundStart" }],
    });
    expect(prizeCard(state, reveal, meta).heldBack).toEqual([
      { kind: "shopOrRoundStart" },
      { kind: "prizeDraw", player: "ana" },
    ]);
  });

  it("another player's waiting card doesn't hold it back", () => {
    const state = withPrize({ pendingCards: [pending("bruno")] });
    const next = continueHeldCards(prizeCard(state, reveal, meta));
    expect(earned(next)).toBeDefined();
    expect(player(next, "ana").hand).toHaveLength(1);
    expect(next.heldBack).toBeUndefined();
  });
});

describe("drawPrize", () => {
  it("leaves out the hand as it is then", () => {
    const state = setPlayer(withPrize(), "ana", {
      hand: [held("double"), held("x-ray")],
    });
    fixed.values = [0.61, 0];
    const card = earned(drawPrize(state, "ana", meta));
    expect(card).toBe("extra-life");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState, sampleSettings } from "../../fixtures";
import { config } from "../config";
import { defenses, drawCard } from "../deck";
import type { CardId, GameState, HeldCard, Reveal } from "../types";
import { afterReveal } from "./index";
import { streakCard } from "./streak";

// `fixed.values` replaces the streak's random numbers when set; otherwise the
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
const reveal: Reveal = { player: "ana", positions: [0], source: "letter" };

function held(card: CardId): HeldCard {
  return { card, faceUp: true, roundsLeft: null };
}

function withStreaks(
  streaks: Record<string, number>,
  streakLength = 3,
): GameState {
  return makeState({
    settings: { ...sampleSettings, streakLength },
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { streak: streaks[id] ?? 0 }),
    ),
  });
}

function setAna(
  state: GameState,
  changes: Partial<GameState["players"][number]>,
) {
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === "ana" ? { ...p, ...changes } : p,
    ),
  };
}

function player(state: GameState, id: string) {
  return state.players.find((p) => p.id === id)!;
}

/** The card a streak gave, from its `cardEarned` event. */
function earned(state: GameState): CardId | undefined {
  const event = state.events.find(
    (e) => e.kind === "cardEarned" && e.source === "streak",
  );
  return event?.kind === "cardEarned" ? event.card : undefined;
}

describe("streakCard", () => {
  it("a streak of 3 earns a card", () => {
    const next = streakCard(withStreaks({ ana: 3 }), reveal, meta);
    const card = earned(next);
    expect(card).toBeDefined();
    expect(player(next, "ana").hand.map((h) => h.card)).toEqual([card]);
    expect(player(next, "ana").streak).toBe(0);
  });

  it("no card before the length", () => {
    const state = withStreaks({ ana: 2 });
    expect(streakCard(state, reveal, meta)).toBe(state);
  });

  it("a length of 5 waits for 5", () => {
    const short = withStreaks({ ana: 3 }, 5);
    expect(streakCard(short, reveal, meta)).toBe(short);

    const next = streakCard(withStreaks({ ana: 5 }, 5), reveal, meta);
    expect(earned(next)).toBeDefined();
    expect(player(next, "ana").streak).toBe(0);
  });

  it("a long run earns two cards", () => {
    const first = streakCard(withStreaks({ ana: 3 }), reveal, meta);
    const second = streakCard(setAna(first, { streak: 3 }), reveal, meta);
    const hand = player(second, "ana").hand.map((h) => h.card);
    expect(hand).toHaveLength(2);
    expect(new Set(hand).size).toBe(2);
    expect(player(second, "ana").streak).toBe(0);
  });

  it("the streak card is uncommon or rare at 1 in 3", () => {
    const uncommon: readonly CardId[] = config.rarity.uncommon;
    const rare: readonly CardId[] = config.rarity.rare;

    fixed.values = [0.66, 0];
    expect(uncommon).toContain(
      earned(streakCard(withStreaks({ ana: 3 }), reveal, meta)),
    );

    fixed.values = [0.67, 0];
    expect(rare).toContain(
      earned(streakCard(withStreaks({ ana: 3 }), reveal, meta)),
    );
  });

  it("never a common card", () => {
    const common: readonly CardId[] = config.rarity.common;
    for (let seed = 1; seed <= 300; seed++) {
      const next = streakCard(withStreaks({ ana: 3 }), reveal, {
        now: 0,
        seed,
      });
      expect(earned(next)).toBeDefined();
      expect(common).not.toContain(earned(next));
    }
  });

  it("a streak card is never a defense", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = streakCard(withStreaks({ ana: 3 }), reveal, {
        now: 0,
        seed,
      });
      expect(defenses).not.toContain(earned(next));
    }
    expect(vi.mocked(drawCard).mock.calls[0]?.[0].only).toBe("notDefense");
  });

  it("a correct guess can complete a streak", () => {
    const guess: Reveal = { ...reveal, source: "guess" };
    const next = streakCard(withStreaks({ ana: 3 }), guess, meta);
    expect(earned(next)).toBeDefined();
    expect(player(next, "ana").streak).toBe(0);
  });

  it("only the revealing player earns", () => {
    const next = streakCard(withStreaks({ ana: 3, bruno: 3 }), reveal, meta);
    expect(earned(next)).toBeDefined();
    expect(player(next, "bruno").hand).toEqual([]);
    expect(player(next, "bruno").streak).toBe(3);
  });

  it("a full hand gets the card as waiting", () => {
    const full = setAna(withStreaks({ ana: 3 }), {
      hand: [held("shield"), held("block"), held("toll")],
    });
    const next = streakCard(full, reveal, meta);
    expect(player(next, "ana").hand).toHaveLength(3);
    expect(next.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "streak" }),
    ]);
    expect(player(next, "ana").streak).toBe(0);
  });

  it("no copy of a held card", () => {
    const state = withStreaks({ ana: 3 });
    fixed.values = [0, 0.2];
    expect(earned(streakCard(state, reveal, meta))).toBe("double");

    const holding = setAna(state, { hand: [held("double")] });
    const card = earned(streakCard(holding, reveal, meta));
    expect(card).toBeDefined();
    expect(card).not.toBe("double");
  });

  it("the streak resets even when no card is left", () => {
    vi.mocked(drawCard).mockReturnValueOnce(null);
    const next = streakCard(withStreaks({ ana: 3 }), reveal, meta);
    expect(earned(next)).toBeUndefined();
    expect(player(next, "ana").hand).toEqual([]);
    expect(player(next, "ana").streak).toBe(0);
  });

  it("no streak cards with the shop on", () => {
    const state = withStreaks({ ana: 3 });
    const shopOn = { ...state, settings: { ...state.settings, shop: true } };
    expect(earned(afterReveal(shopOn, reveal, meta))).toBeUndefined();
    expect(earned(afterReveal(state, reveal, meta))).toBeDefined();
  });
});

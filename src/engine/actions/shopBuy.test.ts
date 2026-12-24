import { afterEach, describe, expect, it, vi } from "vitest";
import {
  makeRound,
  makePlayer,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { config } from "../config";
import { defenses, drawCard } from "../deck";
import { openShop } from "../getting/shop";
import { reduce } from "../reduce";
import { publicView } from "../view";
import type {
  Action,
  CardId,
  GameState,
  HeldCard,
  Player,
  ShopOption,
} from "../types";

// `fixed.values` replaces the shop's random numbers when set; otherwise the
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
      if (!values || stream !== "shop") return real.createRng(seed, stream);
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

const meta = { now: 1000, seed: 3 };
const choose = (option: ShopOption | null): Action => ({
  type: "shopChoose",
  option,
  ...meta,
});

const fullHand: HeldCard[] = [
  { card: "double", faceUp: true, roundsLeft: null },
  { card: "x-ray", faceUp: true, roundsLeft: null },
  { card: "block", faceUp: true, roundsLeft: null },
];

/**
 * The shop with ana first; ana has `score: 10` unless `ana` says otherwise.
 * Bruno and carla have 10 too, so nobody is skipped as broke.
 */
function shop(
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return openShop(
    makeState({
      roundNumber: 1,
      round: makeRound({ startingPlayer: "carla" }),
      players: [
        makePlayer("ana", { score: 10, ...ana }),
        makePlayer("bruno", { score: 10 }),
        makePlayer("carla", { score: 10 }),
      ],
      ...overrides,
    }),
    meta,
  );
}

const buy = (discard?: number, seed = meta.seed, now = meta.now): Action =>
  discard === undefined
    ? { type: "shopBuy", now, seed }
    : { type: "shopBuy", discard, now, seed };

/** Ana's shop with `option` already chosen. */
function chosen(option: ShopOption, ana: Partial<Player> = {}): GameState {
  return reduce(shop(ana), choose(option));
}

/** The card the shop gave, from its `cardEarned` event. */
function bought(state: GameState): CardId | undefined {
  const event = state.events.find(
    (e) => e.kind === "cardEarned" && e.source === "shop",
  );
  return event?.kind === "cardEarned" ? event.card : undefined;
}

const ana = (state: GameState) => state.players.find((p) => p.id === "ana")!;

describe("shopChoose", () => {
  it("choosing sets the option", () => {
    const next = reduce(shop(), choose("common"));
    expect(next.phase).toMatchObject({
      kind: "shop",
      option: "common",
      index: 0,
    });
  });

  it("choosing again changes the option", () => {
    const next = reduce(reduce(shop(), choose("common")), choose("rare"));
    expect(next.phase).toMatchObject({ option: "rare" });
  });

  it("going back returns to the option step", () => {
    const chosen = reduce(shop(), choose("common"));
    const next = reduce(chosen, choose(null));
    expect(next.phase).toMatchObject({ option: null, index: 0 });
    expect(next.countdown).toEqual(chosen.countdown);
    expect(next.players).toEqual(chosen.players);
  });

  it("going back with nothing chosen changes nothing", () => {
    const state = shop();
    expect(reduce(state, choose(null))).toBe(state);
  });

  it("going back keeps the hand at the discard", () => {
    const state = shop({ hand: fullHand });
    const next = reduce(reduce(state, choose("common")), choose(null));
    expect(ana(next).hand).toEqual(fullHand);
  });

  it("a purchase is refused without enough points", () => {
    const state = shop({ score: 6 });
    expect(reduce(state, choose("rare"))).toBe(state);
  });

  it("exactly enough points can choose", () => {
    const next = reduce(shop({ score: 2 }), choose("common"));
    expect(next.phase).toMatchObject({ option: "common" });
  });

  it("prices come from the lobby settings", () => {
    const state = shop(
      { score: 2 },
      {
        settings: {
          ...sampleSettings,
          shopPrices: { ...sampleSettings.shopPrices, common: 3 },
        },
      },
    );
    expect(reduce(state, choose("common"))).toBe(state);
  });

  it("choosing is refused outside the shop", () => {
    const state = makeState({ phase: { kind: "turn" } });
    expect(reduce(state, choose("common"))).toBe(state);
  });

  it("choosing is refused while card details are open", () => {
    const state: GameState = {
      ...shop({ hand: fullHand }),
      cardDetails: { owner: "ana", index: 0 },
    };
    expect(reduce(state, choose("common"))).toBe(state);
  });

  it("choosing is refused when the shopper is gone", () => {
    const opened = shop();
    const state: GameState = {
      ...opened,
      players: opened.players.filter((p) => p.id !== "ana"),
    };
    expect(reduce(state, choose("common"))).toBe(state);
  });
});

describe("shopBuy", () => {
  it("buying takes the price off the score", () => {
    const state = chosen("common", { roundPoints: 4 });
    const next = reduce(state, buy());
    expect(ana(next).score).toBe(8);
    expect(ana(next).roundPoints).toBe(4);
    expect(ana(next).hand).toHaveLength(1);
    expect(next.events.slice(0, 2)).toEqual([
      {
        id: expect.any(Number),
        kind: "shopBought",
        player: "ana",
        option: "common",
        discarded: null,
        discardedIndex: null,
      },
      expect.objectContaining({
        kind: "cardEarned",
        player: "ana",
        source: "shop",
      }),
    ]);
  });

  it("exactly enough points can buy", () => {
    const next = reduce(chosen("common", { score: 2 }), buy());
    expect(ana(next).score).toBe(0);
    expect(ana(next).hand).toHaveLength(1);
  });

  it("a purchase waits on the buyer with no clock, and Continuar passes to the next shopper", () => {
    const waiting = reduce(chosen("common"), buy());
    expect(waiting.phase).toMatchObject({
      kind: "shop",
      index: 0,
      option: null,
      bought: "common",
    });
    expect(waiting.countdown).toBeNull();
    const next = reduce(waiting, { type: "shopContinue", now: 1000, seed: 3 });
    expect(next.phase).toMatchObject({ kind: "shop", index: 1, option: null });
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      durationMs: config.shopSeconds * 1000,
    });
  });

  it("the last purchase's Continuar starts the round", () => {
    const opened = shop();
    const atCarla: GameState = {
      ...opened,
      phase: { ...opened.phase, index: 2 } as GameState["phase"],
      players: opened.players.map((p) =>
        p.id === "carla" ? { ...p, score: 10 } : p,
      ),
    };
    const waiting = reduce(reduce(atCarla, choose("common")), buy());
    expect(waiting.phase).toMatchObject({ kind: "shop", bought: "common" });
    const next = reduce(waiting, { type: "shopContinue", now: 1000, seed: 3 });
    expect(next.roundNumber).toBe(2);
    expect(next.phase.kind).not.toBe("shop");
    expect(next.players.find((p) => p.id === "carla")!.score).toBe(8);
  });

  it("buying is refused before an option is chosen", () => {
    const state = shop();
    expect(reduce(state, buy())).toBe(state);
  });

  it("buying is refused when the score dropped below the price", () => {
    const picked = chosen("rare");
    const state: GameState = {
      ...picked,
      players: picked.players.map((p) =>
        p.id === "ana" ? { ...p, score: 6 } : p,
      ),
    };
    expect(reduce(state, buy())).toBe(state);
  });

  it("common never gives a defense", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const card = bought(reduce(chosen("common"), buy(undefined, seed)));
      expect(card).toBeDefined();
      expect(defenses).not.toContain(card);
      expect(config.rarity.common).toContain(card);
    }
    expect(drawCard).toHaveBeenCalledWith(
      { odds: { common: 1 }, only: "notDefense" },
      expect.anything(),
      expect.anything(),
    );
  });

  it("uncommon never gives a defense", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const card = bought(reduce(chosen("uncommon"), buy(undefined, seed)));
      expect(card).toBeDefined();
      expect(defenses).not.toContain(card);
      expect(config.rarity.uncommon).toContain(card);
    }
    expect(drawCard).toHaveBeenCalledWith(
      { odds: { uncommon: 1 }, only: "notDefense" },
      expect.anything(),
      expect.anything(),
    );
  });

  it("the defense option follows rarity", () => {
    fixed.values = [0.66, 0];
    expect(bought(reduce(chosen("defense"), buy()))).toBe("shield");
    fixed.values = [0.67, 0];
    expect(bought(reduce(chosen("defense"), buy()))).toBe("reverse");
    fixed.values = null;
    for (let seed = 1; seed <= 300; seed++) {
      const card = bought(reduce(chosen("defense"), buy(undefined, seed)));
      expect(defenses).toContain(card);
    }
  });

  it("a bought defense comes in face down", () => {
    const next = reduce(chosen("defense"), buy());
    expect(ana(next).hand[0]).toMatchObject({ faceUp: false });
  });

  it("a rare card counts its 3 rounds from the next round", () => {
    const next = reduce(chosen("rare"), buy());
    expect(ana(next).hand[0]).toMatchObject({
      faceUp: true,
      roundsLeft: config.rareExpiryRounds,
    });
  });

  it("no copy of a held card", () => {
    fixed.values = [0, 0];
    const held: HeldCard = {
      card: "remove-1-letter",
      faceUp: true,
      roundsLeft: null,
    };
    expect(bought(reduce(chosen("common"), buy()))).toBe("remove-1-letter");
    const next = reduce(chosen("common", { hand: [held] }), buy());
    expect(bought(next)).toBe("second-chance");
  });

  it("a full hand needs a discard", () => {
    const state = chosen("common", { hand: fullHand });
    expect(reduce(state, buy())).toBe(state);
  });

  it("a full hand swaps the discarded card", () => {
    const next = reduce(chosen("common", { hand: fullHand }), buy(1));
    const hand = ana(next).hand.map((h) => h.card);
    expect(hand).toHaveLength(3);
    expect(hand.slice(0, 2)).toEqual(["double", "block"]);
    expect(hand[2]).toBe(bought(next));
    expect(next.pendingCards).toEqual([]);
  });

  it("the purchase event names the discarded card", () => {
    const next = reduce(chosen("common", { hand: fullHand }), buy(1));
    expect(next.events[0]).toMatchObject({
      kind: "shopBought",
      discarded: "x-ray",
    });
  });

  it("a full hand's purchase names the slot it discards", () => {
    const next = reduce(chosen("common", { hand: fullHand }), buy(1));
    expect(next.events[0]).toMatchObject({
      kind: "shopBought",
      discarded: "x-ray",
      discardedIndex: 1,
    });
  });

  it("a purchase with room in the hand discards nothing", () => {
    const next = reduce(
      chosen("common", { hand: fullHand.slice(0, 2) }),
      buy(),
    );
    expect(next.events[0]).toMatchObject({
      kind: "shopBought",
      discarded: null,
      discardedIndex: null,
    });
  });

  it("a discarded defense shows its slot but not its card", () => {
    const hand: HeldCard[] = [
      { card: "shield", faceUp: false, roundsLeft: null },
      ...fullHand.slice(1),
    ];
    const view = publicView(reduce(chosen("common", { hand }), buy(0)));
    expect(view.events[0]).toMatchObject({
      kind: "shopBought",
      discarded: { faceDown: true },
      discardedIndex: 0,
    });
    expect(JSON.stringify(view)).not.toContain("shield");
  });

  it("the discarded card is never bought back", () => {
    // [0, 0] would give "block" if the discard were left in the draw.
    fixed.values = [0, 0];
    const next = reduce(chosen("uncommon", { hand: fullHand }), buy(2));
    expect(bought(next)).toBe("extra-life");
  });

  it("a discard out of range is refused", () => {
    const state = chosen("common", { hand: fullHand });
    expect(reduce(state, buy(3))).toBe(state);
    expect(reduce(state, buy(-1))).toBe(state);
    expect(reduce(state, buy(0.5))).toBe(state);
  });

  it("a discard with room in the hand is refused", () => {
    const state = chosen("common", { hand: fullHand.slice(0, 2) });
    expect(reduce(state, buy(0))).toBe(state);
  });

  it("skipping at the discard keeps the hand", () => {
    const state = chosen("common", { hand: fullHand });
    const next = reduce(state, { type: "shopSkip", ...meta });
    expect(ana(next).hand).toEqual(fullHand);
    expect(ana(next).score).toBe(10);
  });

  it("no card left refuses the purchase", () => {
    vi.mocked(drawCard).mockReturnValueOnce(null);
    const state = chosen("common");
    expect(reduce(state, buy())).toBe(state);
  });

  it("buying is refused outside the shop", () => {
    const state = makeState({ phase: { kind: "turn" } });
    expect(reduce(state, buy())).toBe(state);
  });

  it("buying is refused while card details are open", () => {
    const state: GameState = {
      ...chosen("common", { hand: fullHand }),
      cardDetails: { owner: "ana", index: 0 },
    };
    expect(reduce(state, buy(0))).toBe(state);
  });

  it("the same seed gives the same card, whatever the time", () => {
    const first = bought(reduce(chosen("rare"), buy(undefined, 5, 1000)));
    const second = bought(reduce(chosen("rare"), buy(undefined, 5, 2000)));
    expect(first).toBeDefined();
    expect(first).toBe(second);
  });
});

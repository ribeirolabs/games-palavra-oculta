import { describe, expect, it } from "vitest";
import { makeRound, makePlayer, makeState } from "../../fixtures";
import { config } from "../config";
import { isDefense } from "../deck";
import { countDownRareCards } from "../expiry";
import { openShop } from "../getting/shop";
import { reduce } from "../reduce";
import type {
  Action,
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  Player,
  PlayerId,
  ShopOption,
} from "../types";

// Edge cases for the shop purchase, from getting-cards.md (Card shop) and
// cards.md (Hand rules). No mocks: the real seeded draw runs.

const meta = { now: 1000, seed: 3 };
const act = (input: ActionInput, seed = meta.seed, now = meta.now): Action =>
  ({ ...input, now, seed }) as Action;
const choose = (option: ShopOption | null) =>
  act({ type: "shopChoose", option });
const buy = (discard?: number, seed = meta.seed, now = meta.now) =>
  act(
    discard === undefined ? { type: "shopBuy" } : { type: "shopBuy", discard },
    seed,
    now,
  );

const goOn = act({ type: "shopContinue" });

const held = (card: CardId, extra: Partial<HeldCard> = {}): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
  ...extra,
});

function shop(players: Partial<Record<PlayerId, Partial<Player>>> = {}) {
  return openShop(
    makeState({
      roundNumber: 1,
      round: makeRound({ startingPlayer: "carla" }),
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { score: 10, ...players[id] }),
      ),
    }),
    meta,
  );
}

const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;

function bought(state: GameState): CardId | undefined {
  const event = state.events.find(
    (e) => e.kind === "cardEarned" && e.source === "shop",
  );
  return event?.kind === "cardEarned" ? event.card : undefined;
}

/** The shop moved on to `index`, as if the earlier shoppers had skipped. */
function at(state: GameState, index: number): GameState {
  return { ...state, phase: { ...state.phase, index } as GameState["phase"] };
}

describe("shop purchase: points", () => {
  it("a rare card can be bought with exactly 7 points, leaving 0", () => {
    const next = reduce(
      reduce(shop({ ana: { score: 7 } }), choose("rare")),
      buy(),
    );
    expect(player(next, "ana").score).toBe(0);
    expect(config.rarity.rare).toContain(bought(next));
  });

  it("one point short of uncommon can't even choose it", () => {
    const state = shop({ ana: { score: 3 } });
    expect(reduce(state, choose("uncommon"))).toBe(state);
  });

  it("with 0 points no option can be chosen", () => {
    // Ana is skipped as broke at the opening; put her turn back to test the choice.
    const state = at(shop({ ana: { score: 0 } }), 0);
    for (const option of ["defense", "common", "uncommon", "rare"] as const) {
      expect(reduce(state, choose(option))).toBe(state);
    }
  });

  it("a purchase only changes the shopper's score", () => {
    const state = shop({ bruno: { score: 4 }, carla: { score: 9 } });
    const next = reduce(reduce(state, choose("uncommon")), buy());
    expect(next.players.map((p) => p.score)).toEqual([6, 4, 9]);
  });
});

describe("shop purchase: what is left to draw", () => {
  it("holding three rare cards and discarding one gives the fourth", () => {
    const hand = [
      held("cut-in", { roundsLeft: 2 }),
      held("all-or-nothing", { roundsLeft: 1 }),
      held("toll", { roundsLeft: 3 }),
    ];
    for (let seed = 1; seed <= 60; seed++) {
      const state = reduce(shop({ ana: { hand } }), choose("rare"));
      const next = reduce(state, buy(0, seed));
      expect(bought(next)).toBe("remove-3-letters");
      expect(player(next, "ana").hand.map((h) => h.card)).toEqual([
        "all-or-nothing",
        "toll",
        "remove-3-letters",
      ]);
    }
  });

  it("holding three defenses, the defense option still follows rarity and may give a copy, face down", () => {
    const hand = [
      held("shield", { faceUp: false }),
      held("deflect", { faceUp: false }),
      held("reverse", { faceUp: false }),
    ];
    const seen = new Set<CardId>();
    for (let seed = 1; seed <= 60; seed++) {
      const state = reduce(shop({ ana: { hand } }), choose("defense"));
      const next = reduce(state, buy(1, seed));
      const card = bought(next)!;
      seen.add(card);
      expect(isDefense(card)).toBe(true);
      expect(player(next, "ana").hand).toEqual([
        held("shield", { faceUp: false }),
        held("reverse", { faceUp: false }),
        held(card, { faceUp: false }),
      ]);
    }
    expect(seen).toContain("capture");
    // Still in the hand after the discard, so the new one is a copy.
    expect(seen.has("shield") || seen.has("reverse")).toBe(true);
  });

  it("holding three of the four common non-defenses gives the last, never a defense", () => {
    const hand = [
      held("remove-1-letter"),
      held("second-chance"),
      held("pressure"),
    ];
    for (let seed = 1; seed <= 60; seed++) {
      const state = reduce(shop({ ana: { hand } }), choose("common"));
      expect(bought(reduce(state, buy(2, seed)))).toBe("banned-letter");
    }
  });

  it("two rare cards in a hand with room give one of the other two", () => {
    const hand = [
      held("cut-in", { roundsLeft: 3 }),
      held("toll", { roundsLeft: 3 }),
    ];
    for (let seed = 1; seed <= 60; seed++) {
      const state = reduce(shop({ ana: { hand } }), choose("rare"));
      const next = reduce(state, buy(undefined, seed));
      expect(["all-or-nothing", "remove-3-letters"]).toContain(bought(next));
      expect(player(next, "ana").hand).toHaveLength(3);
    }
  });

  it("a kept rare card keeps its rounds left through a full-hand purchase", () => {
    const hand = [
      held("double"),
      held("toll", { roundsLeft: 1 }),
      held("block"),
    ];
    const next = reduce(
      reduce(shop({ ana: { hand } }), choose("common")),
      buy(0),
    );
    expect(player(next, "ana").hand[0]).toEqual(
      held("toll", { roundsLeft: 1 }),
    );
  });

  it("whatever the seed and discard, the hand ends with three different cards", () => {
    const hand = [held("double"), held("x-ray"), held("block")];
    for (const option of ["defense", "common", "uncommon", "rare"] as const) {
      for (let discard = 0; discard < 3; discard++) {
        for (let seed = 1; seed <= 30; seed++) {
          const state = reduce(shop({ ana: { hand } }), choose(option));
          const cards = player(
            reduce(state, buy(discard, seed)),
            "ana",
          ).hand.map((h) => h.card);
          expect(cards).toHaveLength(3);
          expect(new Set(cards).size).toBe(3);
          expect(cards).not.toContain(hand[discard]!.card);
        }
      }
    }
  });

  it("a discard of NaN is refused", () => {
    const hand = [held("double"), held("x-ray"), held("block")];
    const state = reduce(shop({ ana: { hand } }), choose("common"));
    expect(reduce(state, buy(Number.NaN))).toBe(state);
  });
});

describe("shop purchase: going back and buying twice", () => {
  it("going back and choosing again buys the new option at its price", () => {
    let state = shop();
    state = reduce(state, choose("common"));
    state = reduce(state, choose(null));
    state = reduce(state, choose("rare"));
    const next = reduce(state, buy());
    expect(player(next, "ana").score).toBe(3);
    expect(config.rarity.rare).toContain(bought(next));
    expect(next.events[0]).toMatchObject({
      kind: "shopBought",
      option: "rare",
    });
  });

  it("buying right after going back is refused", () => {
    const state = reduce(reduce(shop(), choose("common")), choose(null));
    expect(reduce(state, buy())).toBe(state);
  });

  it("a second buy right after a purchase is refused, so the next shopper pays nothing", () => {
    const first = reduce(reduce(shop(), choose("common")), buy());
    expect(reduce(first, buy())).toBe(first);
    expect(player(first, "bruno").score).toBe(10);
  });

  it("each shopper pays for their own purchase", () => {
    let state = reduce(reduce(shop(), choose("common")), buy());
    state = reduce(state, goOn);
    state = reduce(reduce(state, choose("uncommon")), buy(undefined, 8));
    state = reduce(state, goOn);
    expect(state.players.map((p) => p.score)).toEqual([8, 6, 10]);
    expect(state.phase).toMatchObject({ kind: "shop", index: 2, option: null });
  });

  it("a purchase's events get distinct ids below nextId", () => {
    const next = reduce(reduce(shop(), choose("common")), buy());
    const ids = next.events.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...ids)).toBeLessThan(next.nextId);
  });
});

describe("shop purchase: the last shopper", () => {
  it("a rare card bought by the last shopper starts the round with all 3 rounds", () => {
    const state = reduce(at(shop(), 2), choose("rare"));
    const waiting = reduce(state, buy());
    const next = reduce(waiting, goOn);
    expect(next.roundNumber).toBe(2);
    expect(next.phase.kind).not.toBe("shop");
    expect(next.countdown?.kind).not.toBe("shop");
    expect(player(next, "carla").hand).toEqual([
      held(bought(waiting)!, { roundsLeft: config.rareExpiryRounds }),
    ]);
    expect(player(next, "carla").score).toBe(3);
  });

  it("a rare card bought before round 2 lasts rounds 2, 3 and 4", () => {
    const started = reduce(
      reduce(reduce(at(shop(), 2), choose("rare")), buy()),
      goOn,
    );
    const after2 = countDownRareCards(started);
    const after3 = countDownRareCards(after2);
    const after4 = countDownRareCards(after3);
    expect(player(after2, "carla").hand[0]?.roundsLeft).toBe(2);
    expect(player(after3, "carla").hand[0]?.roundsLeft).toBe(1);
    expect(player(after4, "carla").hand).toEqual([]);
  });

  it("the last purchase's events are only its own", () => {
    const next = reduce(reduce(at(shop(), 2), choose("common")), buy());
    expect(next.events).toMatchObject([
      { kind: "shopBought", player: "carla", option: "common" },
      { kind: "cardEarned", player: "carla", source: "shop" },
    ]);
    expect(next.lastAction).toMatchObject({ type: "shopBuy" });
  });
});

describe("shop purchase: a shopper who left", () => {
  it("a player who went out last round still shops", () => {
    const next = reduce(
      reduce(shop({ ana: { out: true } }), choose("common")),
      buy(),
    );
    expect(player(next, "ana").score).toBe(8);
  });

  it("a shopper no longer in the game can't choose or buy, and a skip moves on", () => {
    const chosen = reduce(shop(), choose("common"));
    const gone: GameState = {
      ...chosen,
      players: chosen.players.filter((p) => p.id !== "ana"),
    };
    expect(reduce(gone, choose("defense"))).toBe(gone);
    expect(reduce(gone, buy())).toBe(gone);
    const skipped = reduce(gone, act({ type: "shopSkip" }));
    expect(skipped.phase).toMatchObject({ index: 1, option: null });
    expect(skipped.players.map((p) => p.score)).toEqual([10, 10]);
  });
});

describe("shop purchase: the host's pause and card details", () => {
  for (const reason of ["manual", "menu", "peek"] as const) {
    it(`under the host's ${reason} pause, choosing and buying are refused and resuming allows them`, () => {
      const chosen = reduce(shop(), choose("common"));
      const paused = reduce(
        chosen,
        act({ type: "setPause", reason, paused: true }),
      );
      expect(reduce(paused, choose("rare"))).toBe(paused);
      expect(reduce(paused, choose(null))).toBe(paused);
      expect(reduce(paused, buy())).toBe(paused);
      const resumed = reduce(
        paused,
        act({ type: "setPause", reason, paused: false }),
      );
      expect(resumed.phase).toMatchObject({ option: "common" });
      expect(player(reduce(resumed, buy()), "ana").score).toBe(8);
    });
  }

  it("the shop timer can't skip a paused shopper, so the chosen option survives", () => {
    const chosen = reduce(shop(), choose("common"));
    const paused = reduce(
      chosen,
      act({ type: "setPause", reason: "manual", paused: true }),
    );
    const timerId = paused.countdown!.id;
    const later = meta.now + config.shopSeconds * 1000 + 1;
    const expired = reduce(
      paused,
      act({ type: "timerExpired", timerId }, 1, later),
    );
    expect(expired).toBe(paused);
  });

  it("after card details on the card to discard close, the purchase goes through", () => {
    const hand = [held("double"), held("x-ray"), held("block")];
    const chosen = reduce(shop({ ana: { hand } }), choose("common"));
    const open = reduce(
      chosen,
      act({ type: "openCardDetails", details: { owner: "ana", index: 1 } }),
    );
    expect(open.cardDetails).not.toBeNull();
    expect(reduce(open, buy(1))).toBe(open);
    expect(reduce(open, choose(null))).toBe(open);
    const closed = reduce(open, act({ type: "closeCardDetails" }));
    expect(closed.phase).toMatchObject({ option: "common" });
    const next = reduce(closed, buy(1));
    expect(
      player(next, "ana")
        .hand.map((h) => h.card)
        .slice(0, 2),
    ).toEqual(["double", "block"]);
  });
});

describe("shop purchase: replay", () => {
  const play = (now: number) => {
    let state = shop({
      ana: { hand: [held("double"), held("x-ray"), held("block")] },
    });
    state = reduce(state, act({ type: "shopChoose", option: "rare" }, 11, now));
    state = reduce(state, act({ type: "shopBuy", discard: 0 }, 12, now + 5));
    state = reduce(state, act({ type: "shopContinue" }, 12, now + 7));
    state = reduce(state, act({ type: "shopSkip" }, 13, now + 9));
    state = reduce(
      state,
      act({ type: "shopChoose", option: "defense" }, 14, now + 12),
    );
    state = reduce(state, act({ type: "shopBuy" }, 15, now + 20));
    return reduce(state, act({ type: "shopContinue" }, 15, now + 25));
  };

  it("the same actions with the same seeds give the same game", () => {
    expect(play(1000)).toEqual(play(1000));
  });

  it("the same seeds at other times give the same hands, scores and word", () => {
    const a = play(1000);
    const b = play(50_000);
    expect(b.players).toEqual(a.players);
    expect(b.round?.word).toBe(a.round?.word);
    expect(b.roundNumber).toBe(2);
  });
});

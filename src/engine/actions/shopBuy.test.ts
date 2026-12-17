import { describe, expect, it } from "vitest";
import { makePlayer, makeState, sampleSettings } from "../../fixtures";
import { openShop } from "../getting/shop";
import { reduce } from "../reduce";
import type { Action, GameState, HeldCard, Player, ShopOption } from "../types";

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

/** The shop with ana first; ana has `score: 10` unless `ana` says otherwise. */
function shop(
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return openShop(
    makeState({
      roundNumber: 1,
      players: [
        makePlayer("ana", { score: 10, ...ana }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
      ...overrides,
    }),
    meta,
  );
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

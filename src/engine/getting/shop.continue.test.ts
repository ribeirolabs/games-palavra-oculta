import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { restore } from "../../storage/history";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type { Action, GameState, PlayerId, ShopOption } from "../types";
import { hostView, publicView } from "../view";

// getting-cards.md, Card shop: after a purchase the shop waits on the buyer,
// with no clock, until the host presses Continuar. Through the real `reduce`.

const at = (now: number) => ({ now, seed: 3 });
const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);
const turnMs = sampleSettings.turnSeconds * 1000;

/** The shop before round 2, on ana. */
function open(
  scores: Record<PlayerId, number> = { ana: 10, bruno: 10, carla: 10 },
  full: PlayerId[] = [],
): GameState {
  return act(
    makeState({
      phase: { kind: "roundEnd", end: { kind: "completed" } },
      turn: null,
      roundNumber: 1,
      round: makeRound({ startingPlayer: Object.keys(scores).at(-1) }),
      settings: { ...sampleSettings, shop: true },
      players: Object.entries(scores).map(([id, score]) =>
        makePlayer(id, {
          score,
          hand: full.includes(id)
            ? (["double", "x-ray", "block"] as const).map((c) => toHeldCard(c))
            : [],
        }),
      ),
      nextId: 100,
    }),
    { type: "nextRound", ...at(1000) },
    { type: "closeLastPlaceCards", ...at(1000) },
  );
}
const buy = (
  state: GameState,
  option: ShopOption = "common",
  discard?: number,
) =>
  act(
    state,
    { type: "shopChoose", option, ...at(2000) },
    { type: "shopBuy", discard, ...at(2000) },
  );
const skip: Action = { type: "shopSkip", ...at(1500) };
const goOn: Action = { type: "shopContinue", ...at(9000) };
const pause = (paused: boolean): Action => ({
  type: "setPause",
  reason: "manual",
  paused,
  ...at(3000),
});
const move = (
  type: "playerLeaves" | "playerAway" | "playerBack",
  player: PlayerId,
): Action => ({ type, player, ...at(5000) });

const find = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const shopper = ({ phase }: GameState) =>
  phase.kind === "shop" ? phase.order[phase.index] : phase.kind;
const waits = ({ phase, countdown }: GameState) =>
  phase.kind === "shop" && phase.bought !== undefined && countdown === null;

describe("a purchase waits for Continuar", () => {
  it.each(["defense", "common", "uncommon", "rare"] as const)(
    "with the %s card in the hand and no clock",
    (option) => {
      const state = buy(open(), option);
      expect(shopper(state)).toBe("ana");
      expect(state.phase).toMatchObject({ option: null, bought: option });
      expect(state.countdown).toBeNull();
      expect(find(state, "ana").hand).toHaveLength(1);
    },
  );

  it("with a full hand and its discard", () => {
    const state = buy(open(undefined, ["ana"]), "rare", 0);
    expect(waits(state)).toBe(true);
    expect(find(state, "ana").hand).toHaveLength(3);
  });

  it("for the last buyer too, before the round starts", () => {
    const state = buy(act(open(), skip, skip));
    expect(shopper(state)).toBe("carla");
    expect(waits(state)).toBe(true);
    expect(state.turnTimer).toBeNull();
    const next = act(state, goOn);
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(9000 + 1540 + turnMs);
    expect(next.events).toEqual([
      expect.objectContaining({
        kind: "shopContinued",
        player: "carla",
        option: "common",
      }),
    ]);
  });

  it("and the shop's other actions are refused meanwhile", () => {
    const state = buy(open());
    for (const action of [
      { type: "shopChoose", option: "common" },
      { type: "shopChoose", option: null },
      { type: "shopBuy" },
      { type: "shopSkip" },
      { type: "closeNobodyCanBuy" },
    ] as const)
      expect(act(state, { ...action, ...at(4000) })).toBe(state);
  });

  it("which gives a broke next player a turn with no clock", () => {
    const next = act(buy(open({ ana: 10, bruno: 0, carla: 10 })), goOn);
    expect(shopper(next)).toBe("bruno");
    expect(next.phase).not.toHaveProperty("bought");
    expect(next.countdown).toBeNull();
  });
});

describe("Continuar in the shop", () => {
  it("is refused when nothing was bought", () => {
    const state = open();
    expect(act(state, goOn)).toBe(state);
  });

  it("is refused under card details", () => {
    const state = act(buy(open()), {
      type: "openCardDetails",
      details: { owner: "ana", index: 0 },
      ...at(4000),
    });
    expect(state.cardDetails).not.toBeNull();
    expect(act(state, goOn)).toBe(state);
  });

  it("works under the host's pause, and the next clock starts stopped", () => {
    const next = act(buy(open()), pause(true), goOn);
    expect(shopper(next)).toBe("bruno");
    expect(next.countdown).toMatchObject({ endsAt: null, remainingMs: 15_000 });
  });

  it("replays to the same game", () => {
    const run = () => act(buy(open()), goOn);
    expect(run()).toEqual(run());
  });
});

describe("players leaving or going away while a purchase waits", () => {
  it.each(["playerLeaves", "playerAway"] as const)(
    "%s of the buyer brings the next one at once, with no notice",
    (type) => {
      const next = act(
        buy(open({ ana: 10, bruno: 0, carla: 0, davi: 0 })),
        move(type, "ana"),
      );
      expect(shopper(next)).toBe("bruno");
      expect(next.phase).not.toHaveProperty("nobodyCanBuy");
      expect(next.phase).not.toHaveProperty("bought");
    },
  );

  it.each(["playerLeaves", "playerAway"] as const)(
    "%s of the last payer to come shows the notice, though the buyer can still pay",
    (type) => {
      const state = buy(open({ ana: 10, bruno: 10, carla: 0 }));
      expect(find(state, "ana").score).toBe(8);
      const next = act(state, move(type, "bruno"));
      expect(next.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
      expect(next.phase).not.toHaveProperty("bought");
    },
  );

  it("anyone else keeps it waiting", () => {
    const state = act(buy(act(open(), skip)), move("playerLeaves", "ana"));
    expect(shopper(state)).toBe("bruno");
    expect(waits(state)).toBe(true);
  });

  it("the last player to come leaving keeps it waiting, then the round starts", () => {
    const state = act(buy(act(open(), skip)), move("playerLeaves", "carla"));
    expect(waits(state)).toBe(true);
    expect(act(state, goOn).phase.kind).toBe("turn");
  });

  it("a player away and back before Continuar gets their turn", () => {
    const state = act(
      buy(open()),
      move("playerAway", "bruno"),
      move("playerBack", "bruno"),
    );
    expect(waits(state)).toBe(true);
    expect(shopper(act(state, goOn))).toBe("bruno");
  });
});

it("neither view says which defense was bought, while it waits or on Continuar", () => {
  const state = buy(open(), "defense");
  const { card } = find(state, "ana").hand[0]!;
  for (const s of [state, act(state, goOn)])
    for (const view of [publicView(s), hostView(s)])
      expect(JSON.stringify(view)).not.toContain(`"${card}"`);
});

it("undoing Continuar goes back to the waiting shop, with no events", () => {
  const state = buy(open());
  const back = restore({ state, at: 9000 }, act(state, goOn), 12_000);
  expect(back).toMatchObject({ phase: state.phase, events: [] });
  expect(waits(back)).toBe(true);
});

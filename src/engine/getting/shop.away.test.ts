import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { config } from "../config";
import { reduce } from "../reduce";
import type { Action, GameState, PlayerId } from "../types";

// screens.md, Player away, in the card shop, through the real `reduce`.

const seed = 3;
const at = (now: number) => ({ now, seed });
const shopMs = config.shopSeconds * 1000;

/** The end of round 1, whose starter is the last seat, so the first one starts round 2. */
function atRoundEnd(
  scores: Record<PlayerId, number>,
  gone: PlayerId[] = [],
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    roundNumber: 1,
    round: makeRound({ startingPlayer: Object.keys(scores).at(-1) }),
    settings: { ...sampleSettings, shop: true },
    players: Object.entries(scores).map(([id, score]) =>
      makePlayer(id, { score, ...(gone.includes(id) && { away: true }) }),
    ),
    ...overrides,
  });
}

const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);

/** Opens the shop, past the last-place cards when there are any. */
const open = (...args: Parameters<typeof atRoundEnd>) =>
  act(
    atRoundEnd(...args),
    { type: "nextRound", ...at(1000) },
    { type: "closeLastPlaceCards", ...at(1000) },
  );

const away = (player: PlayerId, now = 2000): Action => ({
  type: "playerAway",
  player,
  ...at(now),
});
const back = (player: PlayerId, now = 3000): Action => ({
  type: "playerBack",
  player,
  ...at(now),
});
const leave = (player: PlayerId, now = 2000): Action => ({
  type: "playerLeaves",
  player,
  ...at(now),
});
const skip = (now = 2500): Action => ({ type: "shopSkip", ...at(now) });

const shopper = ({ phase }: GameState) =>
  phase.kind === "shop" ? phase.order[phase.index] : phase.kind;
const notice = ({ phase }: GameState) =>
  phase.kind === "shop" && phase.nobodyCanBuy === true;
const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;

/** Who gets a turn from here on, skipping each, until the round starts. */
function rest(state: GameState): PlayerId[] {
  const seen: PlayerId[] = [];
  while (state.phase.kind === "shop" && !notice(state)) {
    seen.push(shopper(state)!);
    state = act(state, skip());
  }
  return seen;
}

const four = { ana: 10, bruno: 10, carla: 10, davi: 10 };

describe("the last-place card after being away", () => {
  it("a player back again in last place gets it at once", () => {
    const scores = { ana: 1, bruno: 5, carla: 9 };
    const earners = (...before: Action[]) =>
      act(atRoundEnd(scores, ["ana"]), ...before, {
        type: "nextRound",
        ...at(4000),
      }).events.flatMap((e) => (e.kind === "cardEarned" ? [e.player] : []));
    expect(earners()).toEqual(["bruno"]);
    expect(earners(back("ana"))).toEqual(["ana"]);
  });
});

describe("the shop order with players away", () => {
  it.each([
    ["ana", ["bruno", "carla", "davi"]],
    ["bruno", ["ana", "carla", "davi"]],
    ["davi", ["ana", "bruno", "carla"]],
  ])("the shop skips an away player: %s", (gone, expected) => {
    // The last seat started round 1, so davi's rotation still begins at ana.
    const state = open(four, [gone]);
    expect(rest(state)).toEqual(expected);
  });

  it("an away payer doesn't stop 'nobody can buy'", () => {
    expect(notice(open({ ana: 0, bruno: 10, carla: 0 }, ["bruno"]))).toBe(true);
  });
});

describe("going away during the shop", () => {
  it("on the current turn it moves on with a full clock and pays nothing", () => {
    const chosen = act(open(four), {
      type: "shopChoose",
      option: "rare",
      ...at(1500),
    });
    const next = act(chosen, away("ana"));
    expect(shopper(next)).toBe("bruno");
    expect(next.phase).toMatchObject({ option: null });
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 2000 + shopMs,
    });
    expect(player(next, "ana")).toMatchObject({ score: 10, away: true });
    expect(next.events).toEqual([]);
  });

  it("shows the notice when only broke players are left", () => {
    const next = act(open({ ana: 10, bruno: 0, carla: 0 }), away("ana"));
    expect(notice(next)).toBe(true);
    expect(next.countdown).toBeNull();
    const started = act(next, { type: "closeNobodyCanBuy", ...at(4000) });
    expect(started.turn?.player).toBe("bruno");
  });

  it("the last shopper going away starts the round", () => {
    const last = act(open(four), skip(), skip(), skip());
    expect(shopper(last)).toBe("davi");
    const next = act(last, away("davi"));
    expect(next.phase.kind).toBe("turn");
    expect(next.turn?.player).toBe("ana");
    expect(next.roundNumber).toBe(2);
  });

  it("the last present shopper going away starts the round with only away players after them", () => {
    const next = act(open(four, ["davi"]), skip(), skip(), away("carla"));
    expect(next.phase.kind).toBe("turn");
    expect(next.turn?.player).toBe("ana");
  });

  it("before their seat the current turn and clock don't change", () => {
    const state = open(four);
    const next = act(state, away("carla"));
    expect(shopper(next)).toBe("ana");
    expect(next.countdown).toEqual(state.countdown);
    expect(rest(next)).toEqual(["ana", "bruno", "davi"]);
  });

  it("the last payer going away during a broke turn shows the notice", () => {
    const next = act(open({ ana: 0, bruno: 10, carla: 0 }), away("bruno"));
    expect(notice(next)).toBe(true);
  });

  it("a broke player going away brings up no notice", () => {
    const next = act(
      open({ ana: 10, bruno: 0, carla: 0 }),
      skip(),
      away("carla"),
    );
    expect(notice(next)).toBe(false);
    expect(shopper(next)).toBe("bruno");
  });

  it("after their turn nothing moves", () => {
    const state = act(open(four), skip());
    const next = act(state, away("ana"));
    expect(shopper(next)).toBe("bruno");
    expect(next.countdown).toEqual(state.countdown);
  });

  it("under the menu the next shopper's clock starts stopped", () => {
    const menu = (paused: boolean, now: number): Action => ({
      type: "setPause",
      reason: "menu",
      paused,
      ...at(now),
    });
    const next = act(open(four), menu(true, 1500), away("ana"));
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: null,
      remainingMs: shopMs,
    });
    expect(act(next, menu(false, 9000)).countdown?.endsAt).toBe(9000 + shopMs);
  });

  it("open card details close and the clock runs", () => {
    const state: GameState = {
      ...open(four),
      cardDetails: { kind: "hand", owner: "ana", index: 0 },
      pauseReasons: ["cardDetails"],
    };
    const next = act(state, away("ana"));
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).toEqual([]);
    expect(next.countdown?.endsAt).toBe(2000 + shopMs);
  });
});

describe("coming back during the shop", () => {
  it("before their seat they get a shop turn", () => {
    const state = open(four, ["carla"]);
    const next = act(state, back("carla"));
    expect(player(next, "carla")).not.toHaveProperty("away");
    expect(next.countdown).toEqual(state.countdown);
    expect(rest(next)).toEqual(["ana", "bruno", "carla", "davi"]);
  });

  it("after their seat they get none", () => {
    const next = act(open(four, ["bruno"]), skip(), back("bruno"));
    expect(player(next, "bruno").away).toBeUndefined();
    expect(rest(next)).toEqual(["carla", "davi"]);
  });

  it("after going away on their own turn they get none", () => {
    const next = act(open(four), away("ana"), back("ana"));
    expect(rest(next)).toEqual(["bruno", "carla", "davi"]);
  });

  it("a payer back during the notice shops, then the broke players after them", () => {
    const state = open({ ana: 0, bruno: 10, carla: 0 }, ["bruno"]);
    const next = act(state, back("bruno"));
    expect(notice(next)).toBe(false);
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 3000 + shopMs,
    });
    expect(rest(next)).toEqual(["bruno", "carla"]);
  });

  it("a broke player back during the notice leaves it up", () => {
    const state = open({ ana: 0, bruno: 0, carla: 0 }, ["bruno"]);
    const next = act(state, back("bruno"));
    expect(notice(next)).toBe(true);
    expect(player(next, "bruno").away).toBeUndefined();
  });

  it("a payer whose seat passed leaves the notice up", () => {
    const state = act(open({ ana: 10, bruno: 0, carla: 0 }), away("ana"));
    expect(notice(act(state, back("ana")))).toBe(true);
  });

  it("a payer passed over while away leaves a later notice up", () => {
    // bruno's seat passes at ana's skip, then carla, the last payer, goes.
    const scores = { ana: 10, bruno: 10, carla: 10, davi: 0 };
    const state = act(open(scores, ["bruno"]), skip(), away("carla"));
    expect(notice(state)).toBe(true);
    expect(notice(act(state, back("bruno")))).toBe(true);
  });

  it("reopening passes the seats before, so an away payer there gets no turn", () => {
    const scores = { ana: 0, bruno: 10, carla: 10, davi: 0 };
    const reopened = act(open(scores, ["bruno", "carla"]), back("carla"));
    expect(shopper(reopened)).toBe("carla");
    expect(rest(act(reopened, back("bruno")))).toEqual(["carla", "davi"]);
    const again = act(reopened, away("carla"));
    expect(notice(again)).toBe(true);
    expect(notice(act(again, back("bruno")))).toBe(true);
  });
});

describe("leaving and starting the round with players away", () => {
  it("removing an away payer brings up no notice", () => {
    const state = act(
      open({ ana: 10, bruno: 0, carla: 10 }, ["carla"]),
      skip(),
    );
    const next = act(state, leave("carla"));
    expect(notice(next)).toBe(false);
    expect(shopper(next)).toBe("bruno");
  });

  it("the starter going away mid-shop gives the round to the next present player", () => {
    let state = act(open(four), away("ana"));
    while (state.phase.kind === "shop") state = act(state, skip());
    expect(state.turn?.player).toBe("bruno");
  });

  it("the starter away at the opening and back during it shops last and starts the round", () => {
    let state = act(open(four, ["ana"]), back("ana"));
    expect(rest(state)).toEqual(["bruno", "carla", "davi", "ana"]);
    while (state.phase.kind === "shop") state = act(state, skip());
    expect(state.turn?.player).toBe("ana");
  });

  it("the round never refuses to start with two present players", () => {
    const state = open(four, ["ana", "bruno"]);
    const next = act(state, skip(), skip());
    expect(next.phase.kind).toBe("turn");
    expect(next.turn?.player).toBe("carla");
  });

  it("the same actions replay to the same game", () => {
    const run = () =>
      act(open(four, ["bruno"]), away("ana"), back("bruno"), skip(), skip());
    expect(run()).toEqual(run());
  });
});

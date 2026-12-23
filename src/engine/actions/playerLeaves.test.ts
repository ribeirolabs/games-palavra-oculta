import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { openShop } from "../getting/shop";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { reduceWith } from "../reduce";
import { setPauseReason, startTimer } from "../timer";
import type {
  Action,
  ActiveEffect,
  Attack,
  CardDefinition,
  GameState,
  Player,
} from "../types";
import { hostView } from "../view";
import endGameHandlers from "./endGame";
import handlers from "./playerLeaves";
import shopSkipHandlers from "./shopSkip";
import { newRound } from "./startRound";

const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("../cards", () => ({
  allCards: () => [],
  getCard: (id: string) => fakes[id],
}));

const meta = { now: 1000, seed: 0 };
const leave = (player: string): Action => ({
  type: "playerLeaves",
  player,
  ...meta,
});
const run = (state: GameState, action: Action) =>
  reduceWith(
    { ...handlers, ...endGameHandlers, ...shopSkipHandlers },
    state,
    action,
  );

/** `makeState` with ana's turn timer running since 0. */
function timed(overrides: Partial<GameState> = {}): GameState {
  return startTimer(
    makeState(overrides),
    "turnTimer",
    { kind: "turn", owner: overrides.turn?.player ?? "ana", durationMs: 60000 },
    0,
  );
}

const ids = (state: GameState) => state.players.map((p) => p.id);
const held = (state: GameState) =>
  state.players.flatMap((p) => p.hand.map((h) => h.card));

function effect(
  id: number,
  card: ActiveEffect["card"],
  from: string,
  on: string,
): ActiveEffect {
  return { id, card, from, on, sinceRound: 1, spent: false };
}

const four = () => [
  makePlayer("ana"),
  makePlayer("bruno"),
  makePlayer("carla"),
  makePlayer("dani"),
];

describe("playerLeaves during a turn or at round end", () => {
  it("a player who leaves is removed from the game", () => {
    const state = timed();
    const next = run(state, leave("bruno"));
    expect(ids(next)).toEqual(["ana", "carla"]);
    expect(next.turn).toEqual(state.turn);
    expect(next.turnTimer).toEqual(state.turnTimer);
  });

  it("their cards are discarded", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", {
          hand: [toHeldCard("block"), toHeldCard("shield")],
        }),
        makePlayer("carla"),
      ],
    });
    const next = run(state, leave("bruno"));
    expect(held(next)).toEqual([]);
  });

  it("if it was their turn, it passes to the next player", () => {
    const state = timed({
      turn: { player: "ana" },
    });
    const next = run(state, leave("ana"));
    expect(next.turn).toMatchObject({ player: "bruno" });
    expect(next.turnTimer).toMatchObject({
      owner: "bruno",
      endsAt: 1000 + 60000,
    });
  });

  it("their turn passes over players who are out", () => {
    const state = timed({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { out: true }),
        makePlayer("carla"),
      ],
    });
    const next = run(state, leave("ana"));
    expect(next.turn?.player).toBe("carla");
  });

  it("the next turn starts paused while the menu is open", () => {
    const state = timed({ pauseReasons: ["menu"] });
    const next = run(state, leave("ana"));
    expect(next.turnTimer).toMatchObject({ owner: "bruno", endsAt: null });
  });

  it("a card waiting for their full-hand choice is discarded", () => {
    const state = makeState({
      pendingCards: [
        { id: 1, player: "bruno", card: "block", source: "streak" },
        { id: 2, player: "carla", card: "curse", source: "streak" },
      ],
    });
    const next = run(state, leave("bruno"));
    expect(next.pendingCards.map((p) => p.id)).toEqual([2]);
  });

  it("effects they cast end", () => {
    const state = makeState({
      effects: [effect(1, "curse", "bruno", "carla")],
    });
    expect(run(state, leave("bruno")).effects).toEqual([]);
  });

  it("effects they carry end", () => {
    const other = effect(2, "curse", "carla", "ana");
    const state = makeState({
      effects: [effect(1, "block", "ana", "bruno"), other],
    });
    expect(run(state, leave("bruno")).effects).toEqual([other]);
  });

  it("a letter they banned is free again", () => {
    const state = makeState({
      round: makeRound({
        banned: [
          { letter: "B", by: "bruno" },
          { letter: "C", by: "carla" },
        ],
      }),
    });
    const next = run(state, leave("bruno"));
    expect(next.round?.banned).toEqual([{ letter: "C", by: "carla" }]);
  });

  it("the next round starts with the player after a starter who left", () => {
    const state = makeState({
      players: four(),
      round: makeRound({ startingPlayer: "bruno" }),
    });
    const next = run(state, leave("bruno"));
    expect(next.round?.startingPlayer).toBe("ana");
    expect(newRound(next, meta).round?.startingPlayer).toBe("carla");
  });

  it("the seat before the first player is the last one", () => {
    const state = makeState({ players: four() });
    const next = run(state, leave("ana"));
    expect(next.round?.startingPlayer).toBe("dani");
  });

  it("card details close when a player leaves", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("block")] }),
        makePlayer("carla"),
      ],
      cardDetails: { kind: "hand", owner: "bruno", index: 0 },
      pauseReasons: ["cardDetails"],
    });
    const next = run(state, leave("bruno"));
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).not.toContain("cardDetails");
  });

  it("the round ends as usual if everyone left is out", () => {
    const state = timed({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { out: true }),
        makePlayer("carla", { out: true }),
      ],
    });
    const next = run(state, leave("ana"));
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed: expect.any(Array),
    });
    expect(next.events).toContainEqual(
      expect.objectContaining({ kind: "roundEnded" }),
    );
  });

  it("when the last player in leaves, the end screen keeps every hidden letter but not the hyphen", () => {
    // g0 u1 a2 r3 d4 a5 -6 c7 h8 u9 v10 a11
    const state = timed({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { out: true }),
        makePlayer("carla", { out: true }),
      ],
      round: makeRound({ word: "guarda-chuva", revealed: [1, 9, 2, 5, 11] }),
    });
    const next = run(state, leave("ana"));
    const revealed = [0, 3, 4, 7, 8, 10];
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed,
    });
    expect(next.events.at(-1)).toMatchObject({ kind: "roundEnded", revealed });
  });

  it("leaving at round end keeps the round end", () => {
    const phase = { kind: "roundEnd", end: { kind: "nobody" } } as const;
    const state = makeState({
      phase,
      turn: null,
      players: [
        makePlayer("ana", { score: 3 }),
        makePlayer("bruno", { score: 5 }),
        makePlayer("carla", { score: 7 }),
      ],
    });
    const next = run(state, leave("carla"));
    expect(next.phase).toEqual(phase);
    expect(next.players).toEqual(state.players.slice(0, 2));
  });

  it("they are off the podium", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { score: 3 }),
        makePlayer("bruno", { score: 5 }),
        makePlayer("carla", { score: 7 }),
      ],
    });
    const left = run(state, leave("carla"));
    const ended = run(left, { type: "endGame", ...meta });
    expect(ended.phase).toEqual({ kind: "podium", winners: ["bruno"] });
  });

  it("the host can't remove a player when only two are left", () => {
    const state = makeState({
      players: [makePlayer("ana"), makePlayer("bruno")],
    });
    expect(run(state, leave("bruno"))).toBe(state);
  });

  it("the host can't remove one of two present players, but can remove an away one", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { away: true }),
      ],
    });
    expect(run(state, leave("bruno"))).toBe(state);
    expect(ids(run(state, leave("carla")))).toEqual(["ana", "bruno"]);
  });

  it("an unknown player can't leave", () => {
    const state = makeState();
    expect(run(state, leave("zé"))).toBe(state);
  });

  it("no one leaves from the lobby or the podium", () => {
    const lobby = makeState({ phase: { kind: "lobby" } });
    const podium = makeState({ phase: { kind: "podium", winners: ["ana"] } });
    expect(run(lobby, leave("bruno"))).toBe(lobby);
    expect(run(podium, leave("bruno"))).toBe(podium);
  });
});

const block: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

/** Ana's turn since 0; at 500 her attack opens a countdown on a defender. */
function attacked(players: Player[], attack: Attack = block): GameState {
  return startAttack(timed({ players }), attack, { now: 500, seed: 0 });
}

const hasAttackHit = (state: GameState) =>
  state.events.some((e) => e.kind === "attackHit");

function expectAttackEnded(next: GameState) {
  expect(next.phase).toEqual({ kind: "turn" });
  expect(next.countdown).toBeNull();
  expect(next.pauseReasons).not.toContain("reaction");
  expect(hasAttackHit(next)).toBe(false);
}

describe("playerLeaves during attacks, choosing steps and windows", () => {
  it("if they were the target of an attack waiting on a countdown, it ends and the card goes back", () => {
    const state = attacked([
      makePlayer("ana", { hand: [toHeldCard("curse")] }),
      makePlayer("bruno", { hand: [toHeldCard("shield")] }),
      makePlayer("carla"),
    ]);
    expect(state.phase.kind).toBe("reaction");
    const next = run(state, leave("bruno"));
    expectAttackEnded(next);
    expect(next.players[0]?.hand).toEqual([
      toHeldCard("curse"),
      { card: "block", faceUp: true, roundsLeft: null },
    ]);
    expect(next.turn?.player).toBe("ana");
    expect(next.turnTimer).toMatchObject({ owner: "ana", endsAt: 60500 });
  });

  it("a returned rare card keeps its count", () => {
    const state = attacked(
      [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla"),
      ],
      { ...block, card: "toll", roundsLeft: 1 },
    );
    const next = run(state, leave("bruno"));
    expect(next.players[0]?.hand).toEqual([
      { card: "toll", faceUp: true, roundsLeft: 1 },
    ]);
  });

  it("if they played the attack, it ends and the card is discarded", () => {
    const state = attacked([
      makePlayer("ana"),
      makePlayer("bruno", { hand: [toHeldCard("shield")] }),
      makePlayer("carla"),
    ]);
    const next = run(state, leave("ana"));
    expect(held(next)).toEqual(["shield"]);
    expect(next.players[0]?.hand[0]?.faceUp).toBe(true);
    expect(next.turn?.player).toBe("bruno");
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
  });

  it("a target choosing where to deflect counts as the target", () => {
    const state = makeState({
      phase: { kind: "choosingRedirectTarget", attack: block },
    });
    const next = run(state, leave("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.players[0]?.hand).toEqual([
      { card: "block", faceUp: true, roundsLeft: null },
    ]);
  });

  it("if the player who deflected it leaves, the attack ends and the card is discarded", () => {
    const state = attacked(
      [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { hand: [toHeldCard("shield")] }),
      ],
      {
        ...block,
        from: "bruno",
        target: "carla",
        chain: [{ by: "bruno", defense: "deflect", to: "carla" }],
      },
    );
    const next = run(state, leave("bruno"));
    expectAttackEnded(next);
    expect(held(next)).toEqual(["shield"]);
    expect(next.players[1]?.hand[0]?.faceUp).toBe(true);
    expect(next.turn?.player).toBe("ana");
  });

  it("an earlier deflector who is no longer the sender ends it too", () => {
    const state = attacked(
      [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla"),
        makePlayer("dani", { hand: [toHeldCard("shield")] }),
      ],
      {
        ...block,
        from: "carla",
        target: "dani",
        chain: [
          { by: "bruno", defense: "deflect", to: "carla" },
          { by: "carla", defense: "deflect", to: "dani" },
        ],
      },
    );
    const next = run(state, leave("bruno"));
    expectAttackEnded(next);
    expect(held(next)).toEqual(["shield"]);
  });

  it("while picked as a target, they drop off the list", () => {
    const phase = {
      kind: "choosingTarget",
      play: { player: "ana", card: "block" },
    } as const;
    const state = makeState({ phase });
    const next = run(state, leave("bruno"));
    expect(next.phase).toEqual(phase);
    expect(hostView(next).targets).toEqual(["carla"]);
  });

  it("a step waiting on their own card ends with the card", () => {
    const state = timed({
      phase: {
        kind: "choosingPosition",
        play: { player: "ana", card: "x-ray" },
      },
    });
    const next = run(state, leave("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(held(next)).toEqual([]);
  });

  it("their pause after a miss ends", () => {
    const opened = timed({
      phase: { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
    });
    const state = startTimer(
      setPauseReason(opened, "afterMiss", true, 500),
      "countdown",
      { kind: "afterMiss", owner: "ana", durationMs: 5000 },
      500,
    );
    const next = run(state, leave("ana"));
    expect(next.turn?.player).toBe("bruno");
    expect(next.pauseReasons).not.toContain("afterMiss");
    expect(next.countdown).toBeNull();
  });

  it("their Cut In ends and the turn goes on", () => {
    const state = timed({ phase: { kind: "cutInGuess", player: "bruno" } });
    const next = run(state, leave("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
  });

  it("an out target can leave mid-countdown and the turn goes on", () => {
    const state = attacked([
      makePlayer("ana"),
      makePlayer("bruno", { out: true, hand: [toHeldCard("shield")] }),
      makePlayer("carla", { out: true }),
    ]);
    const next = run(state, leave("bruno"));
    expectAttackEnded(next);
    expect(next.players[0]?.hand.map((h) => h.card)).toEqual(["block"]);
    expect(next.turn?.player).toBe("ana");
  });
});

/** The shop opened at 0 after round 1, at `index`. Everyone can afford the cheapest option, so nobody is skipped as broke. */
function shopAt(index: number): GameState {
  const players = ["ana", "bruno", "carla"].map((id) =>
    makePlayer(id, { score: 10 }),
  );
  const opened = openShop(
    makeState({
      roundNumber: 1,
      round: makeRound({ startingPlayer: "carla" }),
      turn: null,
      players,
    }),
    {
      now: 0,
      seed: 0,
    },
  );
  return { ...opened, phase: { ...opened.phase, index } } as GameState;
}

describe("playerLeaves during the shopping round", () => {
  it("on their shop turn, they skip and pay nothing", () => {
    const base = shopAt(1);
    const state = {
      ...base,
      phase: { ...base.phase, option: "rare" },
      countdown: { ...base.countdown, owner: "bruno" },
    } as GameState;
    const next = run(state, leave("bruno"));
    expect(next.phase).toEqual({
      kind: "shop",
      order: ["ana", "carla"],
      index: 1,
      option: null,
    });
    expect(next.countdown).toMatchObject({
      owner: "carla",
      endsAt: 1000 + 15000,
    });
    expect(next.players).toEqual(state.players.filter((p) => p.id !== "bruno"));
    expect(next.events).toEqual([]);
  });

  it("a player who already shopped leaves", () => {
    const state = shopAt(1);
    const next = run(state, leave("ana"));
    expect(next.phase).toMatchObject({ order: ["bruno", "carla"], index: 0 });
    expect(next.countdown).toEqual(state.countdown);
  });

  it("a player still to shop leaves", () => {
    const state = shopAt(0);
    const next = run(state, leave("carla"));
    expect(next.phase).toMatchObject({ order: ["ana", "bruno"], index: 0 });
    expect(next.countdown).toEqual(state.countdown);
  });

  it("the last shopper leaving starts the round", () => {
    const state = shopAt(2);
    const next = run(state, leave("carla"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.roundNumber).toBe(2);
    expect(next.events.some((e) => e.kind === "shopSkipped")).toBe(false);
  });

  it("the shop never waits on a player who left", () => {
    const left = run(shopAt(0), leave("bruno"));
    const next = run(left, { type: "shopSkip", ...meta });
    expect(next.phase).toMatchObject({ order: ["ana", "carla"], index: 1 });
    expect(next.countdown?.owner).toBe("carla");
  });
});

describe("playerLeaves leaving a choice with nothing to choose", () => {
  it("the turn player leaving ends an attack someone else deflected", () => {
    const state = attacked(
      [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { hand: [toHeldCard("shield")] }),
      ],
      {
        ...block,
        from: "bruno",
        target: "carla",
        chain: [{ by: "bruno", defense: "deflect", to: "carla" }],
      },
    );
    const next = run(state, leave("ana"));
    expect(held(next)).toEqual(["shield"]);
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turn?.player).toBe("bruno");
  });

  it("the turn player leaving cancels their target choice", () => {
    const state = timed({
      phase: { kind: "choosingTarget", play: { player: "ana", card: "block" } },
    });
    const next = run(state, leave("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(held(next)).toEqual([]);
  });

  it("a target choice with no one left to target is cancelled", () => {
    fakes.curse = {
      canTarget: (_state: GameState, _from: string, target: string) =>
        target === "bruno",
    } as unknown as CardDefinition;
    const state = timed({
      phase: { kind: "choosingTarget", play: { player: "ana", card: "curse" } },
    });
    const next = run(state, leave("bruno"));
    delete fakes.curse;
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(held(next)).toEqual([]);
  });

  it("a redirect with nobody else left falls back on the attacker", () => {
    const state = timed({
      phase: { kind: "choosingRedirectTarget", attack: block },
    });
    const next = run(state, leave("carla"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.events.at(-1)).toMatchObject({
      kind: "attackHit",
      attack: { chain: [{ by: "bruno", defense: "deflect", to: "ana" }] },
    });
    expect(next.turn?.player).toBe("ana");
  });

  it("a redirect with nobody left, the attacker included, is cancelled", () => {
    fakes.block = {
      canTarget: (_s: GameState, _f: string, t: string) => t !== "ana",
    } as unknown as CardDefinition;
    let next: GameState;
    try {
      next = run(
        timed({ phase: { kind: "choosingRedirectTarget", attack: block } }),
        leave("carla"),
      );
    } finally {
      delete fakes.block;
    }
    expect(next.phase).toEqual({ kind: "turn" });
    expect(held(next)).toEqual([]);
    expect(hasAttackHit(next)).toBe(false);
  });

  it("a redirect that falls back on an attacker holding a defense opens her countdown", () => {
    const state = timed({
      players: [
        makePlayer("ana", { hand: [toHeldCard("shield")] }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
      phase: { kind: "choosingRedirectTarget", attack: block },
    });
    const next = run(state, leave("carla"));
    expect(next.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "bruno", target: "ana" },
    });
    expect(next.countdown?.owner).toBe("ana");
  });

  it("a redirect goes on while someone can receive it", () => {
    const phase = { kind: "choosingRedirectTarget", attack: block } as const;
    const state = timed({ players: four(), phase });
    const next = run(state, leave("carla"));
    expect(next.phase).toEqual(phase);
  });

  const stealing = {
    kind: "choosingSteal",
    play: { player: "ana", card: "card-steal" },
  } as const;

  /** Ana is stealing from bruno, who holds a face-up `curse`. */
  function robbing(anaHand: Player["hand"] = []): GameState {
    return timed({
      phase: stealing,
      players: [
        makePlayer("ana", { hand: anaHand }),
        makePlayer("bruno", {
          hand: [{ card: "curse", faceUp: true, roundsLeft: null }],
        }),
        makePlayer("carla", {
          hand: [{ card: "block", faceUp: true, roundsLeft: null }],
        }),
      ],
      effects: [effect(1, "card-steal", "ana", "bruno")],
      nextId: 2,
    });
  }
  const steals = (state: GameState) =>
    state.effects.filter((e) => e.card === "card-steal");

  it("the robbed player leaving ends the steal and gives the Card Steal back", () => {
    const next = run(robbing(), leave("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.players[0]?.hand).toEqual([
      { card: "card-steal", faceUp: true, roundsLeft: null },
    ]);
    expect(steals(next)).toEqual([]);
  });

  it("a Card Steal the thief already holds again is not doubled", () => {
    const next = run(
      robbing([{ card: "card-steal", faceUp: true, roundsLeft: null }]),
      leave("bruno"),
    );
    expect(next.players[0]?.hand.map((h) => h.card)).toEqual(["card-steal"]);
  });

  it("someone else leaving leaves the steal open", () => {
    const next = run(robbing(), leave("carla"));
    expect(next.phase).toEqual(stealing);
    expect(steals(next)).toMatchObject([{ from: "ana", on: "bruno" }]);
  });

  it("a steal ended by the turn player leaving leaves no marker behind", () => {
    // Bruno deflected the steal onto carla; ana, whose turn it is, leaves.
    const state = {
      ...robbing(),
      phase: { ...stealing, play: { player: "bruno", card: "card-steal" } },
      effects: [effect(1, "card-steal", "bruno", "carla")],
    } as GameState;
    const next = run(state, leave("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(steals(next)).toEqual([]);
  });

  it("the thief leaving still discards the card", () => {
    const next = run(robbing(), leave("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(held(next)).not.toContain("card-steal");
    expect(steals(next)).toEqual([]);
  });
});

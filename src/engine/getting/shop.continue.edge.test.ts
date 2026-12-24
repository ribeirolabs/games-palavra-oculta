import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { restore } from "../../storage/history";
import { config } from "../config";
import { reduce } from "../reduce";
import type { Action, ActionInput, GameState, PlayerId } from "../types";

// getting-cards.md, Card shop: what else can happen while a purchase waits for
// Continuar. The main paths are in shop.continue.test.ts, random games with
// players going away in shop.away.edge.test.ts.

const prices = sampleSettings.shopPrices;
const shopMs = config.shopSeconds * 1000;

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 5000, seed: 3 } as Action),
    state,
  );

/** The shop before round 2, on the first player. */
const open = (scores: Record<PlayerId, number>) =>
  act(
    makeState({
      phase: { kind: "roundEnd", end: { kind: "completed" } },
      turn: null,
      roundNumber: 1,
      round: makeRound({ startingPlayer: Object.keys(scores).at(-1) }),
      settings: { ...sampleSettings, shop: true },
      players: Object.entries(scores).map(([id, score]) =>
        makePlayer(id, { score, hand: [] }),
      ),
      nextId: 100,
    }),
    { type: "nextRound" },
    { type: "closeLastPlaceCards" },
  );
const buy: ActionInput[] = [
  { type: "shopChoose", option: "common" },
  { type: "shopBuy" },
];
const goOn: ActionInput = { type: "shopContinue" };
const details: ActionInput = {
  type: "openCardDetails",
  details: { owner: "ana", index: 0 },
};

const shopper = ({ phase }: GameState) =>
  phase.kind === "shop" ? (phase.order[phase.index] ?? null) : phase.kind;
const scores = (state: GameState) => state.players.map((p) => p.score);

const rich = { ana: 10, bruno: 10, carla: 10 };
/** ana bought, and it waits. */
const waiting = () => act(open(rich), ...buy);
const waitsOnAna = {
  phase: { kind: "shop", index: 0, bought: "common" },
  countdown: null,
};

describe("while a purchase waits for Continuar", () => {
  it("nothing else starts the turn, ends the word or lets a player in", () => {
    const state = waiting();
    for (const input of [
      { type: "passTurn" },
      { type: "skipWord" },
      { type: "nextRound" },
      { type: "closeLastPlaceCards" },
      { type: "playerJoins", name: "Davi" },
    ] as const)
      expect(act(state, input), input.type).toBe(state);
  });

  it("the buyer's old clock running out skips nobody", () => {
    const before = open(rich);
    const state = act(before, ...buy);
    const late: Action = {
      type: "timerExpired",
      timerId: before.countdown!.id,
      now: 90_000,
      seed: 3,
    };
    expect(reduce(state, late)).toBe(state);
  });

  it("changing the screen mode or the ticking keeps it waiting", () => {
    const mode = sampleSettings.screenMode === "split" ? "single" : "split";
    const state = act(
      waiting(),
      { type: "setScreenMode", mode },
      { type: "setTickSeconds", seconds: config.tickSeconds.choices[0]! },
      { type: "setTickSeconds", seconds: config.tickSeconds.choices[1]! },
    );
    expect(state.settings.screenMode).toBe(mode);
    expect(state).toMatchObject(waitsOnAna);
    expect(shopper(act(state, goOn))).toBe("bruno");
  });

  it("ending the game counts the price paid, and undo goes back to the wait", () => {
    const state = waiting();
    const ended = act(state, { type: "endGame" });
    expect(ended.phase).toEqual({
      kind: "podium",
      winners: ["bruno", "carla"],
    });
    expect(scores(ended)).toEqual([10 - prices.common, 10, 10]);
    expect(act(ended, goOn)).toBe(ended);
    expect(restore({ state, at: 5000 }, ended, 9000)).toMatchObject(waitsOnAna);
  });

  it.each(["playerLeaves", "playerAway"] as const)(
    "%s of the buyer under their card's details closes them, and the next clock runs",
    (type) => {
      const next = act(waiting(), details, { type, player: "ana" });
      expect(next.cardDetails).toBeNull();
      expect(next.pauseReasons).toEqual([]);
      expect(shopper(next)).toBe("bruno");
      expect(next.countdown).toMatchObject({
        owner: "bruno",
        endsAt: 5000 + shopMs,
      });
    },
  );
});

it("two purchases in a row each wait for their own Continuar", () => {
  const second = act(waiting(), goOn, ...buy);
  expect(second).toMatchObject({
    phase: { index: 1, bought: "common" },
    countdown: null,
  });
  expect(scores(second)).toEqual([10 - prices.common, 10 - prices.common, 10]);
  const third = act(second, goOn);
  expect(shopper(third)).toBe("carla");
  // A second press of the same Continuar moves nobody.
  expect(act(third, goOn)).toBe(third);
});

describe("the notice that comes while a purchase waits", () => {
  const notice = () =>
    act(open({ ana: 10, bruno: 10, carla: 0 }), ...buy, {
      type: "playerAway",
      player: "bruno",
    });

  it("reopens on the payer who comes back, whose own purchase waits too", () => {
    const reopened = act(notice(), { type: "playerBack", player: "bruno" });
    expect(shopper(reopened)).toBe("bruno");
    expect(reopened.phase).not.toHaveProperty("bought");
    expect(reopened.countdown).toMatchObject({ owner: "bruno" });
    const bought = act(reopened, ...buy);
    expect(bought).toMatchObject({
      phase: { bought: "common" },
      countdown: null,
    });
    const last = act(bought, goOn);
    expect(shopper(last)).toBe("carla");
    expect(last.countdown).toBeNull();
  });

  it("doesn't reopen for the buyer, away and back with points left", () => {
    // Two must stay present, so davi is there too.
    const state = act(
      open({ ana: 10, bruno: 10, carla: 0, davi: 0 }),
      ...buy,
      { type: "playerAway", player: "bruno" },
      { type: "playerAway", player: "ana" },
      { type: "playerBack", player: "ana" },
    );
    expect(state.players[0]!.away).toBeUndefined();
    expect(state.phase).toMatchObject({ nobodyCanBuy: true });
    expect(shopper(state)).toBeNull();
  });
});

it("a save from before the wait, on the next buyer's held clock, goes on as a normal turn", () => {
  const now = open(rich);
  const old: GameState = {
    ...now,
    countdown: { ...now.countdown!, endsAt: 24_100, heldUntil: 9100 },
  };
  expect(old.phase).not.toHaveProperty("bought");
  expect(act(old, goOn)).toBe(old);
  expect(shopper(act(old, { type: "shopSkip" }))).toBe("bruno");
  expect(act(old, ...buy)).toMatchObject(waitsOnAna);
});

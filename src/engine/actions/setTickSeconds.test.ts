import { describe, expect, it } from "vitest";

import { makeState, sampleSettings } from "../../fixtures";
import { restore } from "../../storage/history";
import { tickSeconds } from "../config";
import { reduce } from "../reduce";
import { setPauseReason, startTimer } from "../timer";
import type { ActionInput, GameState } from "../types";
import { newLobby } from "./lobby";

const act = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 1000, seed: 1 });
const set = (state: GameState, seconds: number) =>
  act(state, { type: "setTickSeconds", seconds });

/** A save from before the setting. */
const older = { ...sampleSettings };
delete older.tickSeconds;

/** Mid-turn, with the menu open. */
const midTurn = setPauseReason(
  startTimer(
    makeState(),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    0,
  ),
  "menu",
  true,
  500,
);

describe("setTickSeconds", () => {
  it.each<[string, GameState]>([
    ["in a turn", midTurn],
    [
      "at a round end",
      makeState({
        turn: null,
        phase: { kind: "roundEnd", end: { kind: "nobody" } },
      }),
    ],
    [
      "at the podium",
      makeState({ turn: null, phase: { kind: "podium", winners: ["ana"] } }),
    ],
  ])("changes only how long the clock ticks, %s", (_, state) => {
    for (const seconds of [0, 5, 15])
      expect(set(state, seconds)).toEqual({
        ...state,
        settings: { ...state.settings, tickSeconds: seconds },
        lastAction: { type: "setTickSeconds", seconds, now: 1000, seed: 1 },
      });
  });

  it("refuses a length that isn't a choice", () => {
    for (const seconds of [7, -5, NaN])
      expect(set(midTurn, seconds)).toBe(midTurn);
  });

  it("the same length changes nothing", () => {
    expect(set(midTurn, 10)).toBe(midTurn);
  });

  it("play again and back to the lobby keep the length", () => {
    const podium = set(
      makeState({ turn: null, phase: { kind: "podium", winners: ["ana"] } }),
      5,
    );
    for (const type of ["playAgain", "backToLobby"] as const) {
      const next = act(podium, { type });
      expect(next).not.toBe(podium);
      expect(tickSeconds(next.settings)).toBe(5);
    }
  });

  it("undo keeps the length chosen after the undone action", () => {
    const next = set(midTurn, 15);
    expect(
      tickSeconds(restore({ state: midTurn, at: 1000 }, next, 2000).settings),
    ).toBe(15);
  });
});

describe("a save from before the setting", () => {
  it("ticks for 10 seconds", () => {
    expect(tickSeconds(older)).toBe(10);
  });

  it("can change its other settings", () => {
    const lobby = { ...newLobby(), settings: older };
    const next = act(lobby, {
      type: "updateSettings",
      settings: { shop: true },
    });
    expect(next.settings).toEqual({ ...older, shop: true });
  });

  it("can choose a length, and still ticks after an undo", () => {
    const old = makeState({ settings: older });
    expect(tickSeconds(set(old, 5).settings)).toBe(5);
    expect(
      tickSeconds(restore({ state: old, at: 1000 }, old, 2000).settings),
    ).toBe(10);
  });
});

import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { ActionInput, CardId, GameState } from "../types";
import { hostView } from "../view";

const limit = 2;

/** Ana to play at the wrong-letter limit, with a 60 s turn timer from 0. */
function setup(
  hands: Partial<Record<string, CardId[]>> = { bruno: ["cut-in"] },
  wrongLetters = limit,
): GameState {
  const state = makeState({
    settings: { ...sampleSettings, maxWrongLetters: limit },
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map(toHeldCard),
        wrongLetters: id === "ana" ? wrongLetters : 0,
      }),
    ),
    // The wrong letters she already called.
    round: makeRound({ called: (["X", "W"] as const).slice(0, wrongLetters) }),
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, input: ActionInput, now: number) =>
  reduce(state, { ...input, now, seed: 7 });

const cutIn = (state: GameState, now: number, player = "bruno") =>
  act(state, { type: "playCard", player, card: "cut-in" }, now);

const judge = (state: GameState, now: number) =>
  act(state, { type: "judgeGuess", correct: false }, now);

const secondChance = (state: GameState, now: number) =>
  act(state, { type: "playCard", player: "ana", card: "second-chance" }, now);

const letter = (state: GameState, now: number) =>
  act(state, { type: "callLetter", letter: "Z" }, now);

/** The offer lists only `player`, and they can cut in. */
function expectOpen(state: GameState, now: number, player = "bruno") {
  expect(hostView(state).cutIn).toEqual([player]);
  expect(cutIn(state, now, player).phase).toEqual({
    kind: "cutInGuess",
    player,
  });
}

describe("cut-in on the turn of a player at the wrong-letter limit", () => {
  it("is accepted at the turn's start, when the turn player can't call a letter", () => {
    const state = setup();
    expect(letter(state, 1000)).toBe(state);
    expectOpen(state, 1000);
  });

  it("is still accepted after the turn timer reaches zero", () => {
    const state = setup();
    expectOpen(state, state.turnTimer!.endsAt! + 5000);
  });

  it("is accepted from a second holder after another holder's miss resumes the turn", () => {
    const state = setup({ bruno: ["cut-in"], carla: ["cut-in"] });
    expect(hostView(state).cutIn).toEqual(["bruno", "carla"]);
    const resumed = judge(cutIn(state, 10000), 30000);
    expect(resumed.phase).toEqual({ kind: "turn" });
    expect(resumed.turn).toEqual(state.turn);
    expectOpen(resumed, 40000, "carla");
  });

  it("is accepted after the turn player's wrong guess saved by Second Chance", () => {
    const missed = judge(
      setup({ ana: ["second-chance"], bruno: ["cut-in"] }),
      5000,
    );
    expect(missed.phase.kind).toBe("afterMiss");
    const saved = secondChance(missed, 8000);
    expect(saved.turn).toMatchObject({ player: "ana", lettersCalled: 0 });
    expectOpen(saved, 10000);
  });

  it.each<[string, ActionInput]>([
    ["the host passes", { type: "passTurn" }],
    ["an unsaved wrong guess", { type: "judgeGuess", correct: false }],
  ])(
    "after %s, is offered against the new turn player, never to them",
    (_, input) => {
      const state = setup({ bruno: ["cut-in"], carla: ["cut-in"] });
      const next = act(state, input, 5000);
      expect(next.turn?.player).toBe("bruno");
      expect(cutIn(next, 6000)).toBe(next);
      expectOpen(next, 6000, "carla");
    },
  );

  it("is refused when this turn's own wrong letter reaches the limit, even saved by Second Chance", () => {
    const state = setup(
      { ana: ["second-chance"], bruno: ["cut-in"] },
      limit - 1,
    );
    expect(hostView(state).cutIn).toEqual(["bruno"]);
    const saved = secondChance(letter(state, 5000), 8000);
    expect(saved.phase).toEqual({ kind: "turn" });
    expect(saved.turn).toMatchObject({ player: "ana", lettersCalled: 1 });
    expect(saved.players[0]?.wrongLetters).toBe(limit);
    expect(hostView(saved).cutIn).toEqual([]);
    expect(cutIn(saved, 10000)).toBe(saved);
  });
});

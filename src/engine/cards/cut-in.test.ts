import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { ActionInput, CardId, GameState, Phase, Player } from "../types";
import { hostView } from "../view";
import { getCard } from "./index";

// Second Chance is real: its `canPlay` is always true, so it stands in for
// any after-miss card without a mock.

/** Ana to play with a 60 s turn timer started at 0; bruno holds Cut In. */
function setup(
  options: {
    hands?: Partial<Record<string, CardId[]>>;
    players?: Partial<Record<string, Partial<Player>>>;
    phase?: Phase;
    lettersCalled?: number;
  } = {},
): GameState {
  const hands = options.hands ?? { bruno: ["cut-in"] };
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map(toHeldCard),
        ...options.players?.[id],
      }),
    ),
    turn: {
      player: "ana",
      lettersCalled: options.lettersCalled ?? 0,
      guesses: 0,
      cardsPlayed: 0,
    },
    ...(options.phase && { phase: options.phase }),
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, input: ActionInput, now = 30000) =>
  reduce(state, { ...input, now, seed: 1 });

const cutIn = (state: GameState, player = "bruno") =>
  act(state, { type: "playCard", player, card: "cut-in" }, 10000);

const judge = (state: GameState, correct: boolean) =>
  act(state, { type: "judgeGuess", correct });

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!;

describe("cut-in", () => {
  it("is registered as an out-of-turn reaction that needs nothing", () => {
    expect(getCard("cut-in")).toMatchObject({
      type: "reaction",
      timing: "outOfTurn",
      needs: "nothing",
    });
  });

  it("opens the guess for its player", () => {
    const state = setup();
    const next = cutIn(state);
    expect(next.phase).toEqual({ kind: "cutInGuess", player: "bruno" });
    expect(player(next, "bruno").hand).toEqual([]);
    expect(next.turn).toEqual(state.turn);
  });

  it("stops the turn timer", () => {
    const next = cutIn(setup());
    expect(next.pauseReasons).toContain("reaction");
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
  });

  it("wins the round for the guesser on a right guess", () => {
    const next = judge(cutIn(setup()), true);
    expect(next.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno" },
    });
    // "pão de queijo" has 11 letters, all hidden: double is 22.
    expect(player(next, "bruno").roundPoints).toBe(22);
    expect(next.pauseReasons).not.toContain("reaction");
  });

  it("counts a miss for the guesser and the turn continues", () => {
    const opened = cutIn(setup());
    const next = judge(opened, false);
    expect(player(next, "bruno").wrongGuesses).toBe(1);
    expect(player(next, "ana").wrongGuesses).toBe(0);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn).toEqual(opened.turn);
  });

  it("resumes the turn timer after a miss with the time it had", () => {
    const next = judge(cutIn(setup()), false);
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turnTimer).toMatchObject({ endsAt: 80000 });
  });

  it("opens no after-miss pause after a miss", () => {
    const state = setup({ hands: { bruno: ["cut-in", "second-chance"] } });
    const next = judge(cutIn(state), false);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.pauseReasons).not.toContain("afterMiss");
  });

  it("can put the guesser out on a miss", () => {
    const state = setup({ players: { bruno: { wrongGuesses: 1 } } });
    const next = judge(cutIn(state), false);
    expect(player(next, "bruno").out).toBe(true);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.turnTimer).toMatchObject({ endsAt: 80000 });
  });

  it("accepts a typed guess", () => {
    const next = act(cutIn(setup()), {
      type: "guessWord",
      guess: "pao de queijo",
    });
    expect(next.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno" },
    });
  });

  it("lets the host pause the guess, judged only after resuming", () => {
    const pause = (state: GameState, paused: boolean) =>
      act(state, { type: "setPause", reason: "manual", paused }, 20000);
    const paused = pause(cutIn(setup()), true);
    expect(judge(paused, false)).toBe(paused);
    const next = judge(pause(paused, false), false);
    expect(player(next, "bruno").wrongGuesses).toBe(1);
    expect(next.turnTimer).toMatchObject({ endsAt: 80000 });
  });

  it("is accepted after a letter", () => {
    const called = act(setup(), { type: "callLetter", letter: "E" }, 5000);
    expect(cutIn(called).phase).toEqual({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("is accepted after a wrong letter kept by Second Chance", () => {
    expect(cutIn(setup({ lettersCalled: 1 })).phase).toEqual({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("is refused on your own turn", () => {
    const state = setup({ hands: { ana: ["cut-in"] } });
    expect(cutIn(state, "ana")).toBe(state);
  });

  it("is refused while out", () => {
    const state = setup({ players: { bruno: { out: true } } });
    expect(cutIn(state)).toBe(state);
  });

  it("is refused outside the turn phase", () => {
    const state = setup({
      phase: {
        kind: "choosingTarget",
        play: { player: "ana", card: "block", roundsLeft: null },
      },
    });
    expect(cutIn(state)).toBe(state);
  });

  it("lets only one player cut in at a time", () => {
    const opened = cutIn(
      setup({ hands: { bruno: ["cut-in"], carla: ["cut-in"] } }),
    );
    expect(cutIn(opened, "carla")).toBe(opened);
    const missed = judge(opened, false);
    expect(cutIn(missed, "carla").phase).toEqual({
      kind: "cutInGuess",
      player: "carla",
    });
  });
  it("lists in the host view who can Cut In now", () => {
    const state = setup({
      hands: { bruno: ["cut-in"], carla: ["cut-in"] },
      players: { carla: { out: true } },
    });
    expect(hostView(state).cutIn).toEqual(["bruno"]);
    const called = act(state, { type: "callLetter", letter: "E" }, 5000);
    expect(hostView(called).cutIn).toEqual(["bruno"]);
    expect(hostView(cutIn(state)).cutIn).toEqual([]);
  });

  it("never lists the turn player in the host view", () => {
    const state = setup({ hands: { ana: ["cut-in"], bruno: ["cut-in"] } });
    expect(hostView(state).cutIn).toEqual(["bruno"]);
  });
});

import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { Action, GameState, Phase, Player } from "../types";

vi.mock("../cards", () => ({ allCards: () => [], getCard: () => undefined }));

const pass = (now: number): Action => ({ type: "passTurn", now, seed: 1 });

/** Ana's turn, her turn timer started at 0 for 60 s. */
function turn(
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  const state = makeState({
    players: [makePlayer("ana", ana), makePlayer("bruno"), makePlayer("carla")],
    ...overrides,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const ana = (state: GameState) => state.players.find((p) => p.id === "ana");

describe("passTurn", () => {
  it("passing at zero gives the turn to the next player", () => {
    const next = reduce(turn(), pass(60000));
    expect(next.turn?.player).toBe("bruno");
    expect(next.turnTimer).toMatchObject({
      kind: "turn",
      owner: "bruno",
      endsAt: 120000,
    });
  });

  it("passing resets the streak", () => {
    const next = reduce(turn({ streak: 2 }), pass(60000));
    expect(ana(next)?.streak).toBe(0);
  });

  it("passing doesn't count a wrong letter", () => {
    const state = turn({ wrongLetters: 1 });
    const next = reduce(state, pass(60000));
    expect(ana(next)?.wrongLetters).toBe(1);
    expect(next.round?.called).toEqual(state.round?.called);
  });

  it("passing doesn't count a wrong guess", () => {
    const next = reduce(turn(), pass(60000));
    expect(ana(next)?.wrongGuesses).toBe(0);
  });

  it("a paused timer at zero can be passed", () => {
    const running = turn({}, { pauseReasons: ["manual"] });
    const state = {
      ...running,
      turnTimer: { ...running.turnTimer!, endsAt: null, remainingMs: 0 },
    };
    const next = reduce(state, pass(70000));
    expect(next.turn?.player).toBe("bruno");
    expect(next.turnTimer).toMatchObject({
      owner: "bruno",
      endsAt: null,
      remainingMs: 60000,
    });
  });

  it("a letter-limited player can pass before zero", () => {
    const state = turn(
      { wrongLetters: 2 },
      { settings: { ...makeState().settings, maxWrongLetters: 2 } },
    );
    expect(reduce(state, pass(10000)).turn?.player).toBe("bruno");
  });

  it("no pass while time is left", () => {
    const state = turn();
    expect(reduce(state, pass(10000))).toBe(state);
  });

  it("players who are out are passed over", () => {
    const state = turn();
    const withBrunoOut = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, out: true } : p,
      ),
    };
    expect(reduce(withBrunoOut, pass(60000)).turn?.player).toBe("carla");
  });

  it.each<Phase>([
    { kind: "afterMiss", player: "ana", cards: [] },
    { kind: "roundEnd", end: { kind: "nobody" } },
    { kind: "choosingTarget", play: { player: "ana", card: "block" } },
  ])("no pass outside a turn: $kind", (phase) => {
    const state = turn({}, { phase });
    expect(reduce(state, pass(60000))).toBe(state);
  });

  it("the game waits for a full-hand choice", () => {
    const state = turn(
      {},
      {
        pendingCards: [
          { id: 1, player: "ana", card: "shield", source: "streak" },
        ],
      },
    );
    expect(reduce(state, pass(60000))).toBe(state);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { allCards } from "./cards";
import { closeRound, roundOver } from "./round";
import type { CardDefinition, GameState, RoundEnd } from "./types";

// No card has a `roundEnd` hook yet; a fake one checks that hooks run.
vi.mock("./cards", () => ({ allCards: vi.fn(() => []) }));

// "pão de queijo": letters at 0–2, 4–5 and 7–12; spaces at 3 and 6.
const allLetters = [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12];

const withRevealed = (revealed: number[]) =>
  makeState({ round: makeRound({ revealed }) });

const withOut = (...out: string[]) =>
  makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { out: out.includes(id) }),
    ),
  });

describe("roundOver", () => {
  it("a word completed by letters ends the round", () => {
    expect(roundOver(withRevealed([...allLetters, 3, 6]))).toEqual({
      kind: "completed",
    });
  });

  it("spaces never need revealing", () => {
    expect(roundOver(withRevealed(allLetters))).toEqual({ kind: "completed" });
  });

  it("one hidden letter keeps the round going", () => {
    expect(roundOver(withRevealed(allLetters.slice(1)))).toBeNull();
  });

  it("every player out ends the round with nobody", () => {
    expect(roundOver(withOut("ana", "bruno", "carla"))).toEqual({
      kind: "nobody",
    });
  });

  it("one player still in keeps it going", () => {
    expect(roundOver(withOut("ana", "bruno"))).toBeNull();
  });

  it("a player who left doesn't keep the round going", () => {
    const state = withOut("ana", "bruno");
    state.players[2] = { ...state.players[2]!, status: "left" };
    expect(roundOver(state)).toEqual({ kind: "nobody" });
  });

  it("a finished word wins over everyone out", () => {
    const state = {
      ...withOut("ana", "bruno", "carla"),
      round: makeRound({ revealed: allLetters }),
    };
    expect(roundOver(state)).toEqual({ kind: "completed" });
  });

  it("no round, no end", () => {
    expect(roundOver(makeState({ round: null }))).toBeNull();
  });
});

const guessed: RoundEnd = { kind: "guessed", by: "bruno" };
const ends: RoundEnd[] = [guessed, { kind: "completed" }, { kind: "nobody" }];

const withStreaks = (...streaks: number[]) =>
  makeState({
    players: ["ana", "bruno", "carla"].map((id, i) =>
      makePlayer(id, { streak: streaks[i] ?? 0 }),
    ),
  });

const streaks = (state: GameState) => state.players.map((p) => p.streak);

describe("closeRound", () => {
  beforeEach(() => vi.mocked(allCards).mockClear());

  it.each(ends)("the round ends with its end: $kind", (end) => {
    const next = closeRound(makeState({ nextId: 5 }), end);
    expect(next.phase).toEqual({ kind: "roundEnd", end });
    expect(next.events).toEqual([{ id: 5, kind: "roundEnded", end }]);
    expect(next.nextId).toBe(6);
  });

  it.each(ends)("points are kept when the end is $kind", (end) => {
    const state = makeState({
      players: [
        makePlayer("ana", { score: 10, roundPoints: 6 }),
        makePlayer("bruno", { score: 4, roundPoints: 4 }),
        makePlayer("carla"),
      ],
    });
    const next = closeRound(state, end);
    expect(next.players.map((p) => [p.score, p.roundPoints])).toEqual([
      [10, 6],
      [4, 4],
      [0, 0],
    ]);
  });

  it("the round stops its clocks", () => {
    const timer = {
      id: "t1",
      kind: "turn" as const,
      owner: "ana",
      durationMs: 60000,
      endsAt: 60000,
      remainingMs: 60000,
    };
    const next = closeRound(
      makeState({
        turnTimer: timer,
        countdown: { ...timer, id: "t2", kind: "reaction" },
      }),
      guessed,
    );
    expect(next.turnTimer).toBeNull();
    expect(next.countdown).toBeNull();
    expect(next.turn).toBeNull();
  });

  it("the round closes its windows' pauses", () => {
    const state = makeState({
      pauseReasons: ["manual", "reaction", "afterMiss"],
    });
    expect(closeRound(state, guessed).pauseReasons).toEqual(["manual"]);
  });

  it("a correct guess carries the guesser's streak", () => {
    expect(streaks(closeRound(withStreaks(1, 2, 0), guessed))).toEqual([
      0, 2, 0,
    ]);
  });

  it("completing the word by letters carries no streak", () => {
    expect(
      streaks(closeRound(withStreaks(3, 0, 0), { kind: "completed" })),
    ).toEqual([0, 0, 0]);
  });

  it("nobody's streak carries when everyone is out", () => {
    expect(
      streaks(closeRound(withStreaks(1, 0, 2), { kind: "nobody" })),
    ).toEqual([0, 0, 0]);
  });

  it("card round-end hooks run once", () => {
    const roundEnd = vi.fn((s: GameState) => ({ ...s, usedWords: ["hook"] }));
    vi.mocked(allCards).mockReturnValueOnce([
      { id: "pressure", roundEnd } as unknown as CardDefinition,
    ]);
    const next = closeRound(makeState(), guessed);
    expect(roundEnd).toHaveBeenCalledOnce();
    expect(next.usedWords).toEqual(["hook"]);
  });

  it("an active Curse stays across the round end when its card keeps it", () => {
    const curse = {
      id: 1,
      card: "curse" as const,
      from: "ana",
      on: "bruno",
      sinceRound: 1,
      spent: false,
    };
    const next = closeRound(makeState({ effects: [curse] }), guessed);
    expect(next.effects).toEqual([curse]);
  });

  it("a waiting card still waits", () => {
    const pending = {
      id: 3,
      player: "ana",
      card: "shield" as const,
      source: "streak" as const,
    };
    const next = closeRound(makeState({ pendingCards: [pending] }), guessed);
    expect(next.pendingCards).toEqual([pending]);
  });

  it("hands are kept", () => {
    const hand = [{ card: "x-ray" as const, faceUp: true, roundsLeft: 2 }];
    const state = makeState({
      players: [makePlayer("ana", { hand }), makePlayer("bruno")],
    });
    expect(closeRound(state, guessed).players[0]!.hand).toEqual(hand);
  });

  it("a round closes once", () => {
    const closed = closeRound(makeState(), guessed);
    expect(closeRound(closed, { kind: "nobody" })).toBe(closed);
  });

  it("no round, nothing to close", () => {
    const state = makeState({ round: null });
    expect(closeRound(state, guessed)).toBe(state);
  });

  it("the word stays in the state", () => {
    const round = makeRound({ revealed: [0, 1] });
    expect(closeRound(makeState({ round }), guessed).round).toEqual(round);
  });
});

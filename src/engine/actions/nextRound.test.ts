import { describe, expect, it } from "vitest";
import { makePlayer, makeState, sampleSettings } from "../../fixtures";
import { reduce } from "../reduce";
import type { GameEndMode, GameState, Phase, PlayerId } from "../types";

const meta = { now: 1000, seed: 1 };

function atRoundEnd(
  overrides: Partial<GameState> = {},
  gameEnd: GameEndMode = sampleSettings.gameEnd,
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    settings: { ...sampleSettings, gameEnd },
    ...overrides,
  });
}

function scored(scores: Record<PlayerId, number>) {
  return Object.entries(scores).map(([id, score]) => makePlayer(id, { score }));
}

const next = (state: GameState) =>
  reduce(state, { type: "nextRound", ...meta });

describe("ending the game by its mode", () => {
  it("the game ends after the set number of rounds", () => {
    const after = next(
      atRoundEnd({ roundNumber: 5 }, { kind: "rounds", rounds: 5 }),
    );
    expect(after.phase.kind).toBe("podium");
    expect(after.events.filter((e) => e.kind === "podium")).toHaveLength(1);
  });

  it("before the last round the game goes on", () => {
    const after = next(
      atRoundEnd({ roundNumber: 4 }, { kind: "rounds", rounds: 5 }),
    );
    expect(after.phase.kind).not.toBe("podium");
  });

  it("the game ends once a player reaches the target", () => {
    const after = next(
      atRoundEnd(
        { players: scored({ ana: 10, bruno: 31, carla: 5 }) },
        { kind: "points", target: 30 },
      ),
    );
    expect(after.phase).toEqual({ kind: "podium", winners: ["bruno"] });
  });

  it("reaching the target exactly is enough", () => {
    const after = next(
      atRoundEnd(
        { players: scored({ ana: 10, bruno: 30, carla: 5 }) },
        { kind: "points", target: 30 },
      ),
    );
    expect(after.phase).toEqual({ kind: "podium", winners: ["bruno"] });
  });

  it("the current round is finished first", () => {
    const state = atRoundEnd(
      {
        phase: { kind: "turn" },
        turn: { player: "ana", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
        players: scored({ ana: 10, bruno: 31, carla: 5 }),
      },
      { kind: "points", target: 30 },
    );
    const after = next(state);
    expect(after).toBe(state);
    expect(after.phase.kind).toBe("turn");
  });

  it("an endless game never ends by itself", () => {
    const after = next(atRoundEnd({ roundNumber: 99 }, { kind: "endless" }));
    expect(after.phase.kind).not.toBe("podium");
  });

  it("players who tie for first share the win", () => {
    const after = next(
      atRoundEnd(
        { players: scored({ ana: 32, bruno: 10, carla: 32 }) },
        { kind: "points", target: 30 },
      ),
    );
    expect(after.phase).toEqual({ kind: "podium", winners: ["ana", "carla"] });
  });

  it("the game end drops a waiting card", () => {
    const after = next(
      atRoundEnd(
        {
          roundNumber: 5,
          pendingCards: [
            { id: 50, player: "ana", card: "block", source: "streak" },
          ],
        },
        { kind: "rounds", rounds: 5 },
      ),
    );
    expect(after.phase.kind).toBe("podium");
    expect(after.pendingCards).toEqual([]);
  });

  it.each<Phase>([
    { kind: "turn" },
    { kind: "shop", order: ["ana"], index: 0, option: null },
  ])("no next round outside a round end ($kind)", (phase) => {
    const state = atRoundEnd({ phase, roundNumber: 5 });
    expect(next(state)).toBe(state);
  });

  it("no next round while card details are open", () => {
    const state = atRoundEnd({
      roundNumber: 5,
      players: [
        makePlayer("ana", {
          hand: [{ card: "block", faceUp: true, roundsLeft: null }],
        }),
        makePlayer("bruno"),
      ],
      cardDetails: { owner: "ana", index: 0 },
    });
    expect(next(state)).toBe(state);
  });
});

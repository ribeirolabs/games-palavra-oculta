import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { dealStartingHands } from "../getting";
import type { GameState, HeldCard } from "../types";
import { buildGame } from "./createGame";
import { newLobby } from "./lobby";

// The real deal and round start belong to other tasks; fakes keep these tests
// stable when they merge. Only `reduce` and `getting` are mocked.
// vi.mock is hoisted above the file, so the dealt card lives in the factory.
vi.mock("../getting", () => {
  const dealt: HeldCard = { card: "toll", faceUp: false, roundsLeft: null };
  return {
    dealStartingHands: vi.fn((state: GameState) => ({
      ...state,
      players: state.players.map((p) => ({ ...p, hand: [...p.hand, dealt] })),
    })),
  };
});
vi.mock("../reduce", () => ({
  reduce: vi.fn((state: GameState) => state),
}));

const meta = { now: 1000, seed: 3 };

const lobby = (overrides?: Partial<GameState>): GameState => ({
  ...newLobby(),
  players: [makePlayer("carla"), makePlayer("ana"), makePlayer("bruno")],
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("buildGame", () => {
  it("keeps the lobby settings", () => {
    const settings = {
      ...newLobby().settings,
      shop: true,
      gameEnd: { kind: "rounds" as const, rounds: 5 },
      turnSeconds: 30,
    };
    const state = lobby({ settings });
    expect(buildGame(state, meta).settings).toBe(settings);
  });

  it("keeps the lobby order as the turn order", () => {
    const game = buildGame(lobby(), meta);
    expect(game.players.map((p) => p.id)).toEqual(["carla", "ana", "bruno"]);
  });

  it("starts everyone at 0 with no cards", () => {
    const state = lobby({
      players: [
        makePlayer("ana", {
          score: 7,
          hand: [{ card: "toll", faceUp: true, roundsLeft: 2 }],
          streak: 2,
          streakFrozen: true,
          roundPoints: 3,
          wrongGuesses: 1,
          wrongLetters: 1,
          out: true,
          status: "left",
        }),
      ],
    });
    buildGame(state, meta);
    const given = vi.mocked(dealStartingHands).mock.calls[0]?.[0];
    expect(given?.players).toEqual([makePlayer("ana")]);
  });

  it("trims spaces around names", () => {
    const state = lobby({ players: [makePlayer("ana", { name: "Ana " })] });
    expect(buildGame(state, meta).players[0]?.name).toBe("Ana");
  });

  it("starts a player who joined mid-game as an original", () => {
    const state = lobby({
      players: [makePlayer("ana", { joinedRound: 3 })],
    });
    expect(buildGame(state, meta).players[0]?.joinedRound).toBe(0);
  });

  it("has no round yet", () => {
    const state = makeState({
      roundNumber: 4,
      pauseReasons: ["manual"],
      turnTimer: {
        id: "t1",
        kind: "turn",
        owner: "ana",
        durationMs: 15000,
        endsAt: 15000,
        remainingMs: 15000,
      },
    });
    const game = buildGame(state, meta);
    expect(game).toMatchObject({
      phase: { kind: "lobby" },
      round: null,
      turn: null,
      turnTimer: null,
      countdown: null,
      cardDetails: null,
      roundNumber: 0,
      effects: [],
      pendingCards: [],
      pauseReasons: [],
    });
  });

  it("starts a new game with no used words", () => {
    const state = lobby({ usedWords: ["pão de queijo"] });
    expect(buildGame(state, meta).usedWords).toEqual([]);
  });

  it("keeps ids increasing", () => {
    buildGame(lobby({ nextId: 9 }), meta);
    expect(vi.mocked(dealStartingHands).mock.calls[0]?.[0].nextId).toBe(9);
  });

  it("deals the starting hands through getting", () => {
    const game = buildGame(lobby(), meta);
    expect(dealStartingHands).toHaveBeenCalledTimes(1);
    expect(dealStartingHands).toHaveBeenCalledWith(
      expect.objectContaining({ roundNumber: 0 }),
      meta,
    );
    expect(game).toBe(vi.mocked(dealStartingHands).mock.results[0]?.value);
    expect(game.players.every((p) => p.hand.length === 1)).toBe(true);
  });

  it("deals the starting hands with the shop on", () => {
    const settings = { ...newLobby().settings, shop: true };
    buildGame(lobby({ settings }), meta);
    expect(dealStartingHands).toHaveBeenCalledTimes(1);
  });
});

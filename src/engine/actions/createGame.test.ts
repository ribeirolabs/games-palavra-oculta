import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { dealStartingHands } from "../getting";
import { reduce } from "../reduce";
import type { Action, GameState, HeldCard } from "../types";
import handlers, { buildGame } from "./createGame";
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
// Loading the real reduce in the factory would load
// this handler before the mock exists (reduce.ts globs actions/).
vi.mock("../reduce", () => ({
  reduce: vi.fn((state: GameState) => state),
}));
const { reduceWith } =
  await vi.importActual<typeof import("../reduce")>("../reduce");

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

  it("keeps the evening's used words, which only the lobby forgets", () => {
    const state = lobby({ usedWords: ["pão de queijo"] });
    expect(buildGame(state, meta).usedWords).toEqual(["pão de queijo"]);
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

const create: Action = { type: "createGame", ...meta };
const run = (state: GameState) => reduceWith(handlers, state, create);

describe("createGame", () => {
  it("starts the round in the same action", () => {
    const next = run(lobby());
    const game = vi.mocked(dealStartingHands).mock.results[0]?.value;
    expect(reduce).toHaveBeenCalledTimes(1);
    expect(reduce).toHaveBeenCalledWith(game, { type: "startRound", ...meta });
    expect(next).toEqual({ ...game, lastAction: create });
  });

  it.each([0, 1])("refuses a lobby with %i players", (count) => {
    const state = lobby({ players: lobby().players.slice(0, count) });
    expect(run(state)).toBe(state);
    expect(dealStartingHands).not.toHaveBeenCalled();
    expect(reduce).not.toHaveBeenCalled();
  });

  it("refuses a lobby with a blank or shared name", () => {
    const state = lobby({
      players: [
        makePlayer("p1", { name: "Ana" }),
        makePlayer("p2", { name: "ana " }),
      ],
    });
    expect(run(state)).toBe(state);
  });

  it("can't create a game twice", () => {
    const state = makeState();
    expect(run(state)).toBe(state);
  });

  it("creates a game with 8 players", () => {
    const players = Array.from({ length: 8 }, (_, i) => makePlayer(`p${i}`));
    const next = run(lobby({ players }));
    expect(next.players).toHaveLength(8);
    expect(reduce).toHaveBeenCalledTimes(1);
  });
});

describe("createGame edge cases", () => {
  it("refuses a name made only of spaces", () => {
    const state = lobby({
      players: [
        makePlayer("p1", { name: "Ana" }),
        makePlayer("p2", { name: "   " }),
      ],
    });
    expect(run(state)).toBe(state);
  });

  it("refuses names that differ only in case and surrounding spaces", () => {
    const state = lobby({
      players: [
        makePlayer("p1", { name: "  BRUNO" }),
        makePlayer("p2", { name: "bruno\t" }),
        makePlayer("p3", { name: "Carla" }),
      ],
    });
    expect(run(state)).toBe(state);
  });

  it("accepts the smallest lobby of 2 players", () => {
    const state = lobby({ players: lobby().players.slice(0, 2) });
    expect(run(state).players.map((p) => p.id)).toEqual(["carla", "ana"]);
    expect(reduce).toHaveBeenCalledTimes(1);
  });

  it.each(["podium", "roundEnd", "shop"] as const)(
    "refuses to create a game from the %s",
    (kind) => {
      const phase =
        kind === "podium"
          ? { kind, winners: ["ana"] }
          : kind === "roundEnd"
            ? { kind, end: { kind: "nobody" as const } }
            : { kind, order: ["ana"], index: 0, option: null };
      const state = makeState({ phase });
      expect(run(state)).toBe(state);
      expect(dealStartingHands).not.toHaveBeenCalled();
    },
  );

  it("builds a fresh game from the podium for play again", () => {
    const state = makeState({
      phase: { kind: "podium", winners: ["ana"] },
      roundNumber: 6,
      players: [
        makePlayer("ana", { score: 30 }),
        makePlayer("dani", { score: 4, joinedRound: 4 }),
      ],
      pendingCards: [{ id: 1, player: "ana", card: "toll", source: "prize" }],
      effects: [
        {
          id: 2,
          card: "block",
          from: "ana",
          on: "dani",
          sinceRound: 6,
          spent: false,
        },
      ],
      usedWords: ["pão de queijo", "cavalo"],
      nextId: 50,
    });
    buildGame(state, meta);
    const given = vi.mocked(dealStartingHands).mock.calls[0]![0];
    expect(given).toMatchObject({
      phase: { kind: "lobby" },
      roundNumber: 0,
      pendingCards: [],
      effects: [],
      usedWords: ["pão de queijo", "cavalo"],
      nextId: 50,
    });
    expect(given.players).toEqual([makePlayer("ana"), makePlayer("dani")]);
  });

  it("leaves the lobby state it was given untouched", () => {
    const state = lobby({
      players: [
        makePlayer("ana", { name: " Ana ", score: 3 }),
        makePlayer("bruno"),
      ],
    });
    const copy = structuredClone(state);
    buildGame(state, meta);
    run(state);
    expect(state).toEqual(copy);
  });
});

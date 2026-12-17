import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { reduce } from "../reduce";
import type { GameState, HeldCard, Timer } from "../types";

const meta = { now: 1000, seed: 1 };
const card: HeldCard = { card: "toll", faceUp: true, roundsLeft: 2 };
const settings = {
  ...sampleSettings,
  shop: true,
  screenMode: "split" as const,
};
const timer: Timer = {
  id: "t-turn",
  kind: "turn",
  owner: "ana",
  durationMs: 5000,
  endsAt: 5000,
  remainingMs: 5000,
};

const podium = (overrides?: Partial<GameState>): GameState =>
  makeState({
    phase: { kind: "podium", winners: ["ana"] },
    settings,
    players: [
      makePlayer("ana", { name: "Ana", score: 12, hand: [card, card] }),
      makePlayer("bruno", { name: "Bruno", score: 7, joinedRound: 3 }),
      makePlayer("carla", {
        name: "Carla",
        score: 3,
        hand: [card],
        streak: 2,
        streakFrozen: true,
      }),
    ],
    round: makeRound({ startingPlayer: "carla" }),
    roundNumber: 5,
    turn: null,
    effects: [
      {
        id: 9,
        card: "toll",
        from: "ana",
        on: "bruno",
        sinceRound: 4,
        spent: false,
      },
    ],
    pendingCards: [{ id: 8, player: "ana", card: "toll", source: "prize" }],
    turnTimer: timer,
    countdown: timer,
    pauseReasons: ["manual"],
    usedWords: ["jacaré", "tucano", "onça", "capivara", "sucuri"],
    heldBack: [{ kind: "prizeDraw", player: "ana" }],
    nextId: 40,
    ...overrides,
  });

const backToLobby = (state: GameState) =>
  reduce(state, { type: "backToLobby", ...meta });

describe("backToLobby", () => {
  it("keeps the players and settings", () => {
    const next = backToLobby(podium());
    expect(next.phase).toEqual({ kind: "lobby" });
    expect(next.players.map((p) => [p.id, p.name])).toEqual([
      ["ana", "Ana"],
      ["bruno", "Bruno"],
      ["carla", "Carla"],
    ]);
    expect(next.settings).toBe(settings);
  });

  it("leaves no game in the lobby", () => {
    const next = backToLobby(podium());
    expect(next.round).toBeNull();
    expect(next.roundNumber).toBe(0);
    expect(next.turn).toBeNull();
    expect(next.turnTimer).toBeNull();
    expect(next.countdown).toBeNull();
    expect(next.cardDetails).toBeNull();
    expect(next.effects).toEqual([]);
    expect(next.pendingCards).toEqual([]);
    expect(next.pauseReasons).toEqual([]);
    expect(next.usedWords).toEqual([]);
    expect(next.heldBack ?? []).toEqual([]);
  });

  it("brings players back to the lobby clean", () => {
    const next = backToLobby(podium());
    expect(next.players).toEqual([
      makePlayer("ana", { name: "Ana" }),
      makePlayer("bruno", { name: "Bruno" }),
      makePlayer("carla", { name: "Carla" }),
    ]);
  });

  it("keeps ids increasing", () => {
    expect(backToLobby(podium()).nextId).toBe(40);
  });

  it("lets a game start again from there", () => {
    const next = reduce(backToLobby(podium()), { type: "createGame", ...meta });
    expect(next.phase.kind).toBe("turn");
    expect(next.roundNumber).toBe(1);
  });

  it.each<GameState["phase"]>([
    { kind: "roundEnd", end: { kind: "nobody" } },
    { kind: "turn" },
  ])("only goes back to the lobby from the podium, not from $kind", (phase) => {
    const state = podium({ phase });
    expect(backToLobby(state)).toBe(state);
  });
});

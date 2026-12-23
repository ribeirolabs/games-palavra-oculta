import { describe, expect, it, vi } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { reduce } from "../reduce";
import type { GameState, HeldCard } from "../types";

// The real deal belongs to getting-cards; a fake keeps these tests stable.
// vi.mock is hoisted above the file, so the dealt card lives in the factory.
vi.mock("../getting", async (importOriginal) => {
  const dealt: HeldCard = { card: "double", faceUp: false, roundsLeft: null };
  return {
    ...(await importOriginal<typeof import("../getting")>()),
    dealStartingHands: (state: GameState) => ({
      ...state,
      players: state.players.map((p) => ({ ...p, hand: [...p.hand, dealt] })),
      events: [
        ...state.events,
        ...state.players.map((p, i) => ({
          id: state.nextId + i,
          kind: "cardEarned" as const,
          player: p.id,
          card: "double",
          source: "start" as const,
        })),
      ],
    }),
  };
});

const meta = { now: 1000, seed: 1 };
const oldWords = ["jacaré", "tucano", "onça", "capivara", "sucuri"];
const card: HeldCard = { card: "toll", faceUp: true, roundsLeft: 2 };
const settings = {
  ...sampleSettings,
  shop: true,
  screenMode: "split" as const,
};

const podium = (overrides?: Partial<GameState>): GameState =>
  makeState({
    phase: { kind: "podium", winners: ["ana"] },
    settings,
    players: [
      makePlayer("ana", { name: "Ana", score: 12, hand: [card, card] }),
      makePlayer("bruno", { name: "Bruno", score: 7, joinedRound: 3 }),
      makePlayer("carla", { name: "Carla", score: 3, hand: [card], streak: 2 }),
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
    usedWords: oldWords,
    nextId: 40,
    ...overrides,
  });

const playAgain = (state: GameState) =>
  reduce(state, { type: "playAgain", ...meta });

describe("playAgain", () => {
  it("keeps the players and their order", () => {
    const next = playAgain(podium());
    expect(next.players.map((p) => [p.id, p.name])).toEqual([
      ["ana", "Ana"],
      ["bruno", "Bruno"],
      ["carla", "Carla"],
    ]);
  });

  it("starts everyone present", () => {
    const players = podium().players.map((p) => ({ ...p, away: true }));
    const next = playAgain(podium({ players }));
    expect(next.players.some((p) => p.away)).toBe(false);
  });

  it("keeps the settings", () => {
    expect(playAgain(podium()).settings).toBe(settings);
  });

  it("resets scores and hands", () => {
    const next = playAgain(podium());
    for (const p of next.players) {
      expect(p.score).toBe(0);
      expect(p.hand.map((h) => h.card)).toEqual(["double"]);
    }
    expect(next.effects).toEqual([]);
    expect(next.pendingCards).toEqual([]);
  });

  it("starts the first round at once", () => {
    const next = playAgain(podium());
    expect(next.phase.kind).toBe("turn");
    expect(next.roundNumber).toBe(1);
    expect(next.turn?.player).toBe("ana");
    expect(next.turnTimer?.kind).toBe("turn");
  });

  it("starts the first round with the first player", () => {
    expect(playAgain(podium()).round?.startingPlayer).toBe("ana");
  });

  it("never brings back a word from the last game", () => {
    const next = playAgain(podium());
    expect(next.usedWords.slice(0, 5)).toEqual(oldWords);
    expect(next.usedWords).toHaveLength(6);
    expect(oldWords).not.toContain(next.round?.word);
    expect(next.usedWords[5]).toBe(next.round?.word);
  });

  it("carries nothing held back into the new game", () => {
    const next = playAgain(
      podium({ heldBack: [{ kind: "prizeDraw", player: "ana" }] }),
    );
    expect(next.heldBack).toEqual([]);
  });

  it("doesn't animate the starting hands", () => {
    const next = playAgain(podium());
    expect(next.events.some((e) => e.kind === "cardEarned")).toBe(false);
  });

  it("plays a player who joined mid-game as an original", () => {
    const next = playAgain(podium());
    expect(next.players.find((p) => p.id === "bruno")?.joinedRound).toBe(0);
  });

  it.each<GameState["phase"]>([
    { kind: "roundEnd", end: { kind: "nobody" } },
    { kind: "turn" },
    { kind: "lobby" },
  ])("only plays again from the podium, not from $kind", (phase) => {
    const state = podium({ phase });
    expect(playAgain(state)).toBe(state);
  });
});

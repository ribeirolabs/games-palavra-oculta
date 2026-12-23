import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { words } from "../../words";
import { isDefense } from "../deck";
import { reduce } from "../reduce";
import type { Action, ActionInput, GameState, HeldCard, Phase } from "../types";

// Real deal and real word list: these sequences cross buildGame, the deal,
// startRound, timers and the lobby.
const meta = { now: 1000, seed: 1 };
const oldWords = ["jacaré", "tucano", "onça", "capivara", "sucuri"];
const toll: HeldCard = { card: "toll", faceUp: true, roundsLeft: 2 };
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
      makePlayer("ana", { name: "Ana", score: 12, hand: [toll] }),
      makePlayer("bruno", { name: "Bruno", score: 7 }),
      makePlayer("carla", { name: "Carla", score: 3 }),
    ],
    round: makeRound({ startingPlayer: "carla" }),
    roundNumber: 5,
    turn: null,
    usedWords: oldWords,
    nextId: 40,
    ...overrides,
  });

const act = (state: GameState, input: ActionInput, m = meta) =>
  reduce(state, { ...input, ...m } as Action);
const playAgain = (state: GameState) => act(state, { type: "playAgain" });
const backToLobby = (state: GameState) => act(state, { type: "backToLobby" });

const play = { player: "ana", card: "block" as const };
const attack = {
  card: "block" as const,
  from: "ana",
  target: "bruno",
  chain: [],
};
const nonPodium: Phase[] = [
  { kind: "lobby" },
  { kind: "turn" },
  { kind: "choosingTarget", play },
  { kind: "choosingPosition", play },
  { kind: "choosingLetter", play },
  { kind: "choosingSteal", play },
  { kind: "reaction", attack },
  { kind: "choosingRedirectTarget", attack },
  { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
  { kind: "cutInGuess", player: "bruno" },
  { kind: "roundEnd", end: { kind: "nobody" } },
  { kind: "shop", order: ["ana"], index: 0, option: null },
];

describe("playAgain and backToLobby, edge cases", () => {
  it.each(nonPodium)("play again is refused from $kind", (phase) => {
    const state = podium({ phase });
    expect(playAgain(state)).toBe(state);
  });

  it.each(nonPodium)("back to lobby is refused from $kind", (phase) => {
    const state = podium({ phase });
    expect(backToLobby(state)).toBe(state);
  });

  it("a double click on play again starts only one game", () => {
    const once = playAgain(podium());
    expect(playAgain(once)).toBe(once);
  });

  it("play again after an evening that used every word but one plays that word", () => {
    const last = words[words.length - 1];
    const used = words.slice(0, -1).map((w) => w.word);
    const next = playAgain(podium({ usedWords: used }));
    expect(next.phase.kind).toBe("turn");
    expect(next.round?.word).toBe(last?.word);
  });

  it("play again starts the game even with cards and steps left waiting on the podium", () => {
    const next = playAgain(
      podium({
        pendingCards: [
          { id: 30, player: "ana", card: "double", source: "prize" },
        ],
        heldBack: [{ kind: "shopOrRoundStart" }],
      }),
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.pendingCards).toEqual([]);
    expect(next.heldBack).toEqual([]);
  });

  it("play again with two players left after the others left starts with the first of them", () => {
    const state = podium();
    const next = playAgain({ ...state, players: state.players.slice(1) });
    expect(next.players.map((p) => p.id)).toEqual(["bruno", "carla"]);
    expect(next.turn?.player).toBe("bruno");
  });

  it("a player who joined at a round end plays the next game from 0, with a starting hand", () => {
    const state = podium();
    const joined = makePlayer("p31", {
      name: "Davi",
      score: 3,
      joinedRound: 4,
    });
    const next = playAgain({ ...state, players: [...state.players, joined] });
    const davi = next.players.find((p) => p.id === "p31");
    expect(davi).toMatchObject({ score: 0, joinedRound: 0 });
    expect(davi?.hand).toHaveLength(1);
  });

  it("play again resets streaks, outs, misses and every effect, so the first player plays a normal turn", () => {
    const next = playAgain(
      podium({
        players: [
          makePlayer("ana", {
            name: "Ana",
            score: 12,
            streak: 2,
            streakFrozen: true,
            out: true,
            wrongGuesses: 2,
            wrongLetters: 3,
            roundPoints: 9,
          }),
          makePlayer("bruno", { name: "Bruno", score: 7 }),
          makePlayer("carla", { name: "Carla", score: 3 }),
        ],
        effects: (["block", "curse", "pressure", "double"] as const).map(
          (card, i) => ({
            id: i + 1,
            card,
            from: "bruno",
            on: "ana",
            sinceRound: 5,
            spent: false,
          }),
        ),
        round: makeRound({
          startingPlayer: "carla",
          banned: [{ letter: "E", by: "bruno" }],
          removed: ["Z"],
        }),
      }),
    );
    const ana = next.players[0];
    expect(ana).toMatchObject({
      score: 0,
      streak: 0,
      streakFrozen: false,
      out: false,
      wrongGuesses: 0,
      wrongLetters: 0,
      roundPoints: 0,
    });
    expect(next.effects).toEqual([]);
    expect(next.round?.banned).toEqual([]);
    expect(next.round?.removed).toEqual([]);
    expect(next.turn?.player).toBe("ana");
    expect(next.turnTimer?.durationMs).toBe(settings.turnSeconds * 1000);
  });

  it("starting hands after play again follow the deal: one card with the shop on, none repeated, no animation", () => {
    const next = playAgain(podium());
    for (const p of next.players) {
      expect(p.hand).toHaveLength(1);
      expect(new Set(p.hand.map((h) => h.card)).size).toBe(p.hand.length);
    }
    expect(next.events.some((e) => e.kind === "cardEarned")).toBe(false);
  });

  it("play again deals the lobby's number of starting cards again", () => {
    const next = playAgain(
      podium({ settings: { ...settings, startingCards: 3 } }),
    );
    for (const p of next.players) {
      expect(p.hand).toHaveLength(3);
      const others = p.hand.map((h) => h.card).filter((c) => !isDefense(c));
      expect(new Set(others).size).toBe(others.length);
    }
  });

  it("the host's pause on the podium doesn't refuse play again", () => {
    const paused = act(podium(), {
      type: "setPause",
      reason: "manual",
      paused: true,
    });
    expect(paused.pauseReasons).toContain("manual");
    expect(playAgain(paused).phase.kind).toBe("turn");
  });

  it("card details open on the podium close on play again, leaving only the start pause", () => {
    const open = act(podium(), {
      type: "openCardDetails",
      details: { kind: "hand", owner: "ana", index: 0 },
    });
    expect(open.cardDetails).not.toBeNull();
    const next = playAgain(open);
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).toEqual(["manual"]);
    expect(next.turnTimer?.remainingMs).toBe(settings.turnSeconds * 1000);
  });

  it("card details open on the podium close on back to lobby", () => {
    const open = act(podium(), {
      type: "openCardDetails",
      details: { kind: "hand", owner: "ana", index: 0 },
    });
    const lobby = backToLobby(open);
    expect(lobby.cardDetails).toBeNull();
    expect(lobby.pauseReasons).toEqual([]);
  });

  it("a timer from the last game can't fire in the new one", () => {
    const next = playAgain(podium());
    expect(Number(next.turnTimer?.id)).toBeGreaterThanOrEqual(40);
    const stale = act(
      next,
      { type: "timerExpired", timerId: "39" },
      { now: 999_999, seed: 2 },
    );
    expect(stale).toBe(next);
  });

  it("back to lobby drops what was held back", () => {
    const lobby = backToLobby(
      podium({ heldBack: [{ kind: "prizeDraw", player: "ana" }] }),
    );
    expect(lobby.heldBack ?? []).toEqual([]);
  });

  it("back to lobby, then a new game with the same names, starts clean with fresh words", () => {
    const lobby = backToLobby(podium());
    const next = act(lobby, { type: "createGame" });
    expect(next.phase.kind).toBe("turn");
    expect(next.roundNumber).toBe(1);
    expect(next.players.map((p) => p.name)).toEqual(["Ana", "Bruno", "Carla"]);
    expect(
      next.players.every((p) => p.score === 0 && p.hand.length === 1),
    ).toBe(true);
    expect(next.usedWords).toEqual([next.round?.word]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a player added after going back to the lobby gets a new id", () => {
    const lobby = act(backToLobby(podium()), {
      type: "addPlayer",
      name: "Davi",
    });
    const davi = lobby.players[3];
    expect(davi?.id).toBe("p40");
    expect(davi?.joinedRound).toBe(0);
  });

  it("playing again twice never repeats a word across the three games", () => {
    const first = playAgain(podium());
    const second = playAgain(
      act(first, { type: "endGame" }, { now: 2000, seed: 7 }),
    );
    expect(second.phase.kind).toBe("turn");
    expect(second.roundNumber).toBe(1);
    expect(second.usedWords.slice(0, 5)).toEqual(oldWords);
    expect(second.usedWords).toHaveLength(7);
    expect(new Set(second.usedWords).size).toBe(7);
    expect(second.round?.word).toBe(second.usedWords[6]);
  });

  it("the same podium and the same action give the same new game", () => {
    expect(playAgain(podium())).toEqual(playAgain(podium()));
  });

  it("a whole evening replays the same: play again, end, back to lobby, new game", () => {
    const evening = () => {
      let s = playAgain(podium());
      s = act(s, { type: "endGame" }, { now: 2000, seed: 3 });
      s = backToLobby(s);
      return act(s, { type: "createGame" }, { now: 3000, seed: 4 });
    };
    expect(evening()).toEqual(evening());
  });
});

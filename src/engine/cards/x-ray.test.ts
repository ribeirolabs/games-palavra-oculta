import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import type { ActiveEffect, CardChoice, GameState, Player } from "../types";
import { getCard } from "./index";
import xRay from "./x-ray";

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12

const play = (state: GameState, choice?: CardChoice) =>
  xRay.play(
    state,
    { player: "ana", card: "x-ray" },
    { now: 0, seed: 0 },
    choice,
  );

const xray = (state: GameState, position: number) =>
  play(state, { kind: "position", position });

const ana = (state: GameState): Player => state.players[0]!;

const effect = (card: ActiveEffect["card"], on: string): ActiveEffect => ({
  id: 50,
  card,
  from: "carla",
  on,
  sinceRound: 1,
  spent: false,
});

describe("x-ray", () => {
  it("is registered as a turn advantage that needs a position", () => {
    expect(getCard("x-ray")).toMatchObject({
      type: "advantage",
      timing: "turn",
      needs: "position",
    });
  });

  it("scores nothing for a letter that appears once", () => {
    const next = xray(makeState(), 0);
    expect(next.round?.revealed).toEqual([0]);
    expect(ana(next).score).toBe(0);
    expect(ana(next).roundPoints).toBe(0);
  });

  it("scores 1 point per position for a letter that appears twice", () => {
    const state = makeState({
      players: [makePlayer("ana", { score: 5, roundPoints: 1 })],
    });
    const next = xray(state, 2);
    expect(next.round?.revealed).toEqual([2, 12]);
    expect(ana(next).score).toBe(7);
    expect(ana(next).roundPoints).toBe(3);
  });

  it("reveals the letter everywhere, accents included", () => {
    const next = xray(makeState({ round: makeRound({ word: "ação" }) }), 0);
    expect(next.round?.revealed).toEqual([0, 2]);
    expect(ana(next).score).toBe(2);
  });

  it("doesn't count toward or reset the streak", () => {
    const counting = xray(
      makeState({ players: [makePlayer("ana", { streak: 2 })] }),
      2,
    );
    expect(ana(counting).streak).toBe(2);

    const frozen = xray(
      makeState({ players: [makePlayer("ana", { streakFrozen: true })] }),
      2,
    );
    expect(ana(frozen).streak).toBe(0);
    expect(ana(frozen).streakFrozen).toBe(true);
  });

  it("counts the revealed letter as called", () => {
    expect(xray(makeState(), 2).round?.called).toContain("O");
  });

  it("announces the reveal without the prize", () => {
    const next = xray(makeState({ nextId: 7 }), 2);
    expect(next.events).toEqual([
      {
        id: 7,
        kind: "letterRevealed",
        player: "ana",
        letter: "O",
        positions: [2, 12],
        prize: false,
        points: 2,
      },
    ]);
    expect(next.nextId).toBe(8);
  });

  it("an X-Ray on a letter that appears once scores nothing", () => {
    const next = xray(makeState(), 0);
    expect(next.events[0]).toMatchObject({ points: 0, prize: false });
  });

  it("an X-Ray on a letter that appears twice scores 1 per position", () => {
    expect(xray(makeState(), 2).events[0]).toMatchObject({ points: 2 });
  });

  it("an X-Ray with Double active doubles its points and uses Double up", () => {
    const next = xray(makeState({ effects: [effect("double", "ana")] }), 2);
    expect(next.events[0]).toMatchObject({ points: 4 });
    expect(ana(next).score).toBe(4);
    expect(next.effects).toEqual([]);
  });

  it("an X-Ray that scores nothing leaves Double for the next letter", () => {
    const double = effect("double", "ana");
    const next = xray(makeState({ effects: [double] }), 0);
    expect(next.events[0]).toMatchObject({ points: 0 });
    expect(next.effects).toEqual([double]);
  });

  it("an X-Ray with two Doubles quadruples its points and uses both up", () => {
    const doubles = [
      effect("double", "ana"),
      { ...effect("double", "ana"), id: 51 },
    ];
    const next = xray(makeState({ effects: doubles }), 2);
    expect(next.events[0]).toMatchObject({ points: 8 });
    expect(ana(next).score).toBe(8);
    expect(next.effects).toEqual([]);
  });

  it("an X-Ray that scores nothing leaves both Doubles", () => {
    const doubles = [
      effect("double", "ana"),
      { ...effect("double", "ana"), id: 51 },
    ];
    const next = xray(makeState({ effects: doubles }), 0);
    expect(ana(next).score).toBe(0);
    expect(next.effects).toEqual(doubles);
  });

  it("loses the prize card when it reveals the prize position", () => {
    const state = makeState({ round: makeRound({ prizePosition: 4 }) });
    const next = xray(state, 4);
    expect(next.round?.prizeLost).toBe(true);
    expect(next.events.some((e) => e.kind === "cardEarned")).toBe(false);
    expect(next.pendingCards).toBe(state.pendingCards);
    expect(next.players.map((p) => p.hand)).toEqual(
      state.players.map((p) => p.hand),
    );
  });

  it("keeps the prize when it reveals another position", () => {
    const state = makeState({ round: makeRound({ prizePosition: 4 }) });
    expect(xray(state, 2).round?.prizeLost).toBe(false);
  });

  it("doubles the points with Double active and uses it up", () => {
    const next = xray(makeState({ effects: [effect("double", "ana")] }), 2);
    expect(ana(next).score).toBe(4);
    expect(ana(next).roundPoints).toBe(4);
    expect(next.effects).toEqual([]);
  });

  // Unreachable now that each turn start clears Doubles; guards that X-Ray
  // only spends the player's own.
  it("doesn't use someone else's Double", () => {
    const double = effect("double", "bruno");
    const next = xray(makeState({ effects: [double] }), 2);
    expect(ana(next).score).toBe(2);
    expect(next.effects).toEqual([double]);
  });

  it("keeps Double when the X-Ray scores nothing", () => {
    const double = effect("double", "ana");
    const next = xray(makeState({ effects: [double] }), 0);
    expect(ana(next).score).toBe(0);
    expect(next.effects).toEqual([double]);
  });

  it("still scores for a cursed player, and the curse stays", () => {
    const curse = effect("curse", "ana");
    const next = xray(makeState({ effects: [curse] }), 2);
    expect(ana(next).score).toBe(2);
    expect(next.effects).toEqual([curse]);
  });

  it("can reveal a banned letter's position, and the ban stays", () => {
    const banned = [{ letter: "O" as const, by: "bruno" }];
    const next = xray(makeState({ round: makeRound({ banned }) }), 2);
    expect(next.round?.revealed).toEqual([2, 12]);
    expect(ana(next).score).toBe(2);
    expect(next.round?.banned).toEqual(banned);
  });

  it("has no hidden-word limit", () => {
    const revealed = [0, 1, 4, 5, 7, 8, 9, 10, 11];
    const state = makeState({ round: makeRound({ revealed }) });
    expect(xRay.canPlay(state, "ana")).toBe(true);
    const next = xray(state, 2);
    expect(next.round?.revealed).toEqual([...revealed, 2, 12]);
    expect(ana(next).score).toBe(2);
  });

  it("changes nothing on a refused choice", () => {
    const state = makeState({ round: makeRound({ revealed: [0] }) });
    expect(play(state)).toBe(state);
    expect(play(state, { kind: "target", target: "bruno" })).toBe(state);
    expect(xray(state, 3)).toBe(state);
    expect(xray(state, 99)).toBe(state);
    expect(xray(state, 0)).toBe(state);
  });

  it("can't be played without a round", () => {
    expect(xRay.canPlay(makeState({ round: null }), "ana")).toBe(false);
  });

  it("can't be played with every letter revealed", () => {
    const revealed = [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12];
    const state = makeState({ round: makeRound({ revealed }) });
    expect(xRay.canPlay(state, "ana")).toBe(false);
  });
});

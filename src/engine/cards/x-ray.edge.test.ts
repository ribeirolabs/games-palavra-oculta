import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import type { ActiveEffect, GameState, Player } from "../types";
import xRay from "./x-ray";

const xray = (state: GameState, position: number) =>
  xRay.play(
    state,
    { player: "ana", card: "x-ray" },
    { now: 0, seed: 0 },
    { kind: "position", position },
  );

const ana = (state: GameState): Player => state.players[0]!;

const effect = (card: ActiveEffect["card"], on: string): ActiveEffect => ({
  id: 50,
  card,
  from: "carla",
  on,
  sinceRound: 1,
  spent: false,
});

const word = (w: string, overrides?: Parameters<typeof makeRound>[0]) =>
  makeState({ round: makeRound({ word: w, ...overrides }) });

describe("x-ray edge cases", () => {
  it("a hyphen can't be X-Rayed, a letter next to it can", () => {
    // "bem-te-vi": b0 e1 m2 -3 t4 e5 -6 v7 i8
    const state = word("bem-te-vi");
    expect(xray(state, 3)).toBe(state);
    expect(xray(state, 6)).toBe(state);
    const next = xray(state, 1);
    expect(next.round?.revealed).toEqual([1, 5]);
    expect(ana(next).score).toBe(2);
  });

  it("negative and fractional positions are refused", () => {
    const state = makeState();
    expect(xray(state, -1)).toBe(state);
    expect(xray(state, 2.5)).toBe(state);
  });

  it("X-Raying another copy of the prize letter still loses the prize", () => {
    // "bicicleta": b0 i1 c2 i3 c4 l5 e6 t7 a8, the star on the second C
    const next = xray(word("bicicleta", { prizePosition: 4 }), 2);
    expect(next.round?.revealed).toEqual([2, 4]);
    expect(next.round?.prizeLost).toBe(true);
    expect(ana(next).score).toBe(2);
  });

  it("a prize already lost stays lost", () => {
    const state = word("bicicleta", { prizePosition: 4, prizeLost: true });
    expect(xray(state, 0).round?.prizeLost).toBe(true);
  });

  it("a letter that appears three times scores 3, doubled to 6", () => {
    // "banana": b0 a1 n2 a3 n4 a5
    expect(ana(xray(word("banana"), 1)).score).toBe(3);
    const doubled = xray(
      makeState({
        round: makeRound({ word: "banana" }),
        effects: [effect("double", "ana")],
      }),
      5,
    );
    expect(ana(doubled).score).toBe(6);
    expect(doubled.round?.revealed).toEqual([1, 3, 5]);
  });

  it("a cursed player with Double scores double and keeps both effects", () => {
    const curse = effect("curse", "ana");
    const double = { ...effect("double", "ana"), id: 51 };
    const next = xray(makeState({ effects: [curse, double] }), 2);
    expect(ana(next).score).toBe(4);
    expect(next.effects).toEqual([curse, double]);
  });

  it("a cursed player X-Raying a single letter scores nothing and stays cursed", () => {
    const curse = effect("curse", "ana");
    const next = xray(makeState({ effects: [curse] }), 0);
    expect(ana(next).score).toBe(0);
    expect(next.effects).toEqual([curse]);
  });

  it("Ç is its own position, while A counts its accented copies", () => {
    // "açaí": a0 ç1 a2 í3
    const state = word("açaí");
    const c = xray(state, 1);
    expect(c.round?.revealed).toEqual([1]);
    expect(c.round?.called).toEqual(["C"]);
    expect(ana(c).score).toBe(0);
    expect(xray(state, 2).round?.revealed).toEqual([0, 2]);
  });

  it("a word stored with decomposed accents X-Rays the same positions", () => {
    const next = xray(word("ação"), 0);
    expect(next.round?.revealed).toEqual([0, 2]);
    expect(ana(next).score).toBe(2);
  });

  it("revealing the last hidden letters leaves nothing to X-Ray", () => {
    const revealed = [0, 1, 4, 5, 7, 8, 9, 10, 11];
    const next = xray(makeState({ round: makeRound({ revealed }) }), 12);
    expect(next.round?.revealed).toEqual([...revealed, 2, 12]);
    expect(xRay.canPlay(next, "ana")).toBe(false);
  });

  it("X-Ray never touches the other players, the turn or the hands", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { hand: [] }),
        makePlayer("bruno", { score: 4, streak: 2 }),
      ],
    });
    const next = xray(state, 2);
    expect(next.players[1]).toBe(state.players[1]);
    expect(next.turn).toBe(state.turn);
    expect(ana(next).hand).toBe(ana(state).hand);
  });
});

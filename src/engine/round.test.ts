import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { roundOver } from "./round";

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

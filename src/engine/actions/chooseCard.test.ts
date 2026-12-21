import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeRound, makeState } from "../../fixtures";
import { reduceWith } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  Phase,
} from "../types";
import handlers from "./chooseCard";

// Fake card rules following the refusal contract: a card refuses a choice by
// returning the state it was given.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("../cards", () => ({
  getCard: (id: string) => fakes[id],
  allCards: () => [],
}));

function fake(id: CardId, play: CardDefinition["play"]): CardDefinition {
  return {
    id,
    type: "advantage",
    timing: "turn",
    needs: "nothing",
    canPlay: () => true,
    play: vi.fn(play),
  };
}

const bump: CardDefinition["play"] = (state) => ({
  ...state,
  nextId: state.nextId + 1,
});

beforeEach(() => {
  fakes["x-ray"] = fake("x-ray", (state, _play, _meta, choice) => {
    const round = state.round;
    if (!round || choice?.kind !== "position") return state;
    if (round.revealed.includes(choice.position)) return state;
    return {
      ...state,
      round: { ...round, revealed: [...round.revealed, choice.position] },
    };
  });
  fakes["banned-letter"] = fake("banned-letter", bump);
  fakes["card-steal"] = fake("card-steal", bump);
});

const meta = { now: 500, seed: 9 };
const run = (state: GameState, input: ActionInput) =>
  reduceWith(handlers, state, { ...input, ...meta } as Action);

const choosing = (
  kind: "choosingPosition" | "choosingLetter" | "choosingSteal",
  card: CardId,
): Phase => ({ kind, play: { player: "ana", card } });

describe("chooseCard", () => {
  it("passes a chosen position to the card", () => {
    const state = makeState({ phase: choosing("choosingPosition", "x-ray") });
    const next = run(state, { type: "choosePosition", position: 4 });
    expect(fakes["x-ray"]?.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "ana", card: "x-ray" },
      meta,
      { kind: "position", position: 4 },
    );
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("passes a chosen letter to the card", () => {
    const state = makeState({
      phase: choosing("choosingLetter", "banned-letter"),
    });
    const next = run(state, { type: "chooseLetter", letter: "K" });
    expect(fakes["banned-letter"]?.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "ana", card: "banned-letter" },
      meta,
      { kind: "letter", letter: "K" },
    );
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("passes a chosen steal to the card", () => {
    const state = makeState({ phase: choosing("choosingSteal", "card-steal") });
    run(state, { type: "chooseSteal", from: "bruno", card: "double" });
    expect(fakes["card-steal"]?.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "ana", card: "card-steal" },
      meta,
      { kind: "steal", from: "bruno", card: "double" },
    );
  });

  it("runs the card with the phase already back to the turn", () => {
    const state = makeState({ phase: choosing("choosingPosition", "x-ray") });
    run(state, { type: "choosePosition", position: 4 });
    const given = vi.mocked(fakes["x-ray"]!.play).mock.calls[0]![0];
    expect(given.phase).toEqual({ kind: "turn" });
  });

  it("refuses a choice outside its own choosing phase", () => {
    const letter = makeState({
      phase: choosing("choosingLetter", "banned-letter"),
    });
    expect(run(letter, { type: "choosePosition", position: 4 })).toBe(letter);

    const steal = makeState({ phase: choosing("choosingSteal", "card-steal") });
    expect(run(steal, { type: "chooseLetter", letter: "K" })).toBe(steal);

    const turn = makeState();
    expect(
      run(turn, { type: "chooseSteal", from: "bruno", card: "double" }),
    ).toBe(turn);

    for (const card of Object.values(fakes)) {
      expect(card?.play).not.toHaveBeenCalled();
    }
  });

  it("keeps the choice open when the card refuses it", () => {
    const state = makeState({
      phase: choosing("choosingPosition", "x-ray"),
      round: makeRound({ revealed: [4] }),
    });
    const next = run(state, { type: "choosePosition", position: 4 });
    expect(next).toBe(state);
    expect(next.phase.kind).toBe("choosingPosition");
  });

  it("refuses a choice while card details are open", () => {
    const state = makeState({
      phase: choosing("choosingPosition", "x-ray"),
      cardDetails: { owner: "ana", index: 0 },
    });
    expect(run(state, { type: "choosePosition", position: 4 })).toBe(state);
  });

  it("refuses a card with no rules file", () => {
    delete fakes["x-ray"];
    const state = makeState({ phase: choosing("choosingPosition", "x-ray") });
    expect(run(state, { type: "choosePosition", position: 4 })).toBe(state);
  });

  it("closes the round as completed when the last hidden letters are revealed", () => {
    // "pão de queijo": every letter but d4 (3 and 6 are spaces).
    const state = startTimer(
      makeState({
        phase: choosing("choosingPosition", "x-ray"),
        round: makeRound({ revealed: [0, 1, 2, 5, 7, 8, 9, 10, 11, 12] }),
      }),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60000 },
      0,
    );
    const next = run(state, { type: "choosePosition", position: 4 });
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "completed" },
      lastPlayer: "ana",
    });
    expect(next.events.some((e) => e.kind === "roundEnded")).toBe(true);
    expect(next.turnTimer).toBeNull();
  });

  it("doesn't end the round while letters stay hidden", () => {
    const state = makeState({ phase: choosing("choosingPosition", "x-ray") });
    const next = run(state, { type: "choosePosition", position: 4 });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.events.some((e) => e.kind === "roundEnded")).toBe(false);
  });
});

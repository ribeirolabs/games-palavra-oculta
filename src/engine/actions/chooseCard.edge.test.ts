import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { reduce } from "../reduce";
import type { Action, ActionInput, GameState, Player } from "../types";

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12

const meta = { now: 500, seed: 9 };
const run = (state: GameState, input: ActionInput) =>
  reduce(state, { ...input, ...meta } as Action);
const pick = (state: GameState, position: number) =>
  run(state, { type: "choosePosition", position });
const ana = (state: GameState): Player => state.players[0]!;

const choosingXRay = (overrides?: Partial<GameState>): GameState =>
  makeState({
    phase: { kind: "choosingPosition", play: { player: "ana", card: "x-ray" } },
    ...overrides,
  });

const double = {
  id: 50,
  card: "double" as const,
  from: "ana",
  on: "ana",
  sinceRound: 1,
  spent: false,
};

describe("chooseCard edge cases", () => {
  it("an X-Ray played from the hand survives a refused pick and then reveals", () => {
    const start = makeState({
      players: [
        makePlayer("ana", {
          hand: [{ card: "x-ray", faceUp: true, roundsLeft: null }],
        }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
    });
    const choosing = run(start, {
      type: "playCard",
      player: "ana",
      card: "x-ray",
    });
    expect(choosing.phase.kind).toBe("choosingPosition");
    expect(ana(choosing).hand).toEqual([]);

    // a space, then out of range: the card stays waiting
    expect(pick(choosing, 3)).toBe(choosing);
    expect(pick(choosing, 13)).toBe(choosing);

    const next = pick(choosing, 2);
    expect(next.round?.revealed).toEqual([2, 12]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.lastAction?.type).toBe("choosePosition");
  });

  it("out-of-range, NaN and infinite positions are refused", () => {
    const state = choosingXRay();
    for (const position of [13, 999, -1, NaN, Infinity, 1.5]) {
      expect(pick(state, position)).toBe(state);
    }
  });

  it("an already revealed position is refused and the choice stays open", () => {
    const state = choosingXRay({ round: makeRound({ revealed: [2, 12] }) });
    const next = pick(state, 12);
    expect(next).toBe(state);
    expect(next.phase.kind).toBe("choosingPosition");
    expect(pick(state, 0).round?.revealed).toEqual([2, 12, 0]);
  });

  it("a second pick after the X-Ray resolved is refused", () => {
    const once = pick(choosingXRay(), 2);
    expect(pick(once, 0)).toBe(once);
  });

  it("the X-Ray's points always go to the player who played it", () => {
    const next = pick(choosingXRay(), 2);
    expect(ana(next).score).toBe(2);
    expect(next.players.slice(1)).toEqual(makeState().players.slice(1));
  });

  it("an X-Ray with Double that finishes the word scores double and ends the round", () => {
    const state = choosingXRay({
      round: makeRound({ revealed: [0, 1, 4, 5, 7, 8, 9, 10, 11] }),
      effects: [double],
    });
    const next = pick(state, 12);
    expect(ana(next).score).toBe(4);
    expect(next.effects).toEqual([]);
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "completed" },
    });
    expect(next.events.map((e) => e.kind)).toEqual([
      "letterRevealed",
      "roundEnded",
    ]);
  });

  it("an X-Ray that finishes the word on a single letter leaves Double for the next round", () => {
    const state = choosingXRay({
      round: makeRound({ revealed: [0, 1, 2, 5, 7, 8, 9, 10, 11, 12] }),
      effects: [double],
    });
    const next = pick(state, 4);
    expect(ana(next).score).toBe(0);
    expect(next.effects).toEqual([double]);
    expect(next.phase.kind).toBe("roundEnd");
  });

  it("an X-Ray pick after the round ended is refused", () => {
    const ended = pick(
      choosingXRay({
        round: makeRound({ revealed: [0, 1, 4, 5, 7, 8, 9, 10, 11] }),
      }),
      2,
    );
    expect(pick(ended, 3)).toBe(ended);
  });

  it("a pick waits while card details are open and goes through once they close", () => {
    const open = choosingXRay({ cardDetails: { owner: "bruno", index: 0 } });
    expect(pick(open, 2)).toBe(open);
    const closed = run(open, { type: "closeCardDetails" });
    expect(pick(closed, 2).round?.revealed).toEqual([2, 12]);
  });

  it("a pick waits while a full-hand choice is pending", () => {
    // cards.md: the game waits for the full-hand choice, nothing else happens
    const state = choosingXRay({
      pendingCards: [
        { id: 7, player: "bruno", card: "shield", source: "streak" },
      ],
    });
    expect(pick(state, 2)).toBe(state);
  });

  it("a letter or steal with no card rules yet is refused and stays open", () => {
    const letter = makeState({
      phase: {
        kind: "choosingLetter",
        play: { player: "ana", card: "banned-letter" },
      },
      round: makeRound({ called: ["A"] }),
    });
    expect(run(letter, { type: "chooseLetter", letter: "A" })).toBe(letter);
    expect(run(letter, { type: "chooseLetter", letter: "K" })).toBe(letter);

    const steal = makeState({
      phase: {
        kind: "choosingSteal",
        play: { player: "ana", card: "card-steal" },
      },
    });
    expect(
      run(steal, { type: "chooseSteal", from: "bruno", card: "double" }),
    ).toBe(steal);
  });

  it("the same picks with the same values give the same game", () => {
    const play = () => pick(pick(choosingXRay(), 3), 2);
    expect(play()).toEqual(play());
  });
});

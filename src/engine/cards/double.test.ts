import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { closeRound } from "../round";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  Letter,
  Player,
} from "../types";
import { letterAt, positionsOf } from "../word";
import { getCard } from "./index";

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12

const act = (state: GameState, input: ActionInput) =>
  reduce(state, { ...input, now: 1000, seed: 1 });

const call = (state: GameState, letter: Letter) =>
  act(state, { type: "callLetter", letter });

const judge = (state: GameState, correct: boolean) =>
  act(state, { type: "judgeGuess", correct });

const play = (state: GameState, card: CardId, player = "ana") =>
  act(state, { type: "playCard", player, card });

const xRay = (state: GameState, position: number) =>
  act(play(state, "x-ray"), { type: "choosePosition", position });

const player = (state: GameState, id: string): Player =>
  state.players.find((p) => p.id === id)!;

const doubles = (state: GameState) =>
  state.effects.filter((e) => e.card === "double");

const effect = (
  card: ActiveEffect["card"],
  on: string,
  id = 50,
): ActiveEffect => ({
  id,
  card,
  from: on,
  on,
  sinceRound: 1,
  spent: false,
});

const lastReveal = (state: GameState) =>
  state.events.filter((e) => e.kind === "letterRevealed").at(-1);

/** Gives ana `card` back, as a Card Steal or a draw would mid-game. */
const hold = (state: GameState, card: CardId): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === "ana" ? { ...p, hand: [...p.hand, toHeldCard(card)] } : p,
  ),
});

/**
 * Ana holds Double plus `extra` and plays it, `times` times. A hand can't
 * hold two copies (cards.md, Hand rules), so each Double after the first is
 * handed to her once the previous one is played.
 */
function doubledTimes(
  times: number,
  extra: CardId[] = [],
  overrides: Partial<GameState> = {},
  ana: Partial<Player> = {},
): GameState {
  let state = makeState({
    players: [
      makePlayer("ana", {
        hand: (["double", ...extra] as CardId[]).map(toHeldCard),
        ...ana,
      }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    ...overrides,
  });
  for (let i = 0; i < times; i++) {
    state = play(i === 0 ? state : hold(state, "double"), "double");
  }
  return state;
}

const doubled = (
  extra: CardId[] = [],
  overrides: Partial<GameState> = {},
  ana: Partial<Player> = {},
) => doubledTimes(1, extra, overrides, ana);

const doubledTwice = (extra: CardId[] = []) => doubledTimes(2, extra);

/** Bruno cuts in on ana's turn, with these effects on. */
const cutIn = (effects: ActiveEffect[]): GameState =>
  makeState({ phase: { kind: "cutInGuess", player: "bruno" }, effects });

describe("double", () => {
  it("is registered as a turn advantage that needs nothing", () => {
    expect(getCard("double")).toMatchObject({
      type: "advantage",
      timing: "turn",
      needs: "nothing",
    });
  });

  it("playing it adds the effect", () => {
    const state = doubled();
    expect(doubles(state)).toEqual([
      expect.objectContaining({ card: "double", from: "ana", on: "ana" }),
    ]);
    expect(player(state, "ana").hand).toEqual([]);
  });

  it("a correct letter scores double", () => {
    const next = call(doubled(), "E");
    expect(player(next, "ana")).toMatchObject({ score: 4, roundPoints: 4 });
    expect(lastReveal(next)).toMatchObject({ points: 4 });
  });

  it("the letter uses it up", () => {
    const next = call(doubled(), "E");
    expect(doubles(next)).toEqual([]);
    expect(player(call(next, "O"), "ana").score).toBe(6);
  });

  it("a wrong letter uses it up", () => {
    const next = call(doubled(), "Z");
    expect(player(next, "ana")).toMatchObject({ score: 0, wrongLetters: 1 });
    expect(doubles(next)).toEqual([]);
  });

  it("after a wrong letter and Second Chance, the next letter is plain", () => {
    const missed = call(doubled(["second-chance"]), "Z");
    const next = call(play(missed, "second-chance"), "E");
    expect(player(next, "ana").score).toBe(2);
    expect(doubles(next)).toEqual([]);
  });

  it("a correct guess scores double", () => {
    const next = judge(doubled(), true);
    // 11 hidden letters × 2 for the word × 2 for Double.
    expect(player(next, "ana").score).toBe(44);
    expect(doubles(next)).toEqual([]);
  });

  it("a wrong guess uses it up", () => {
    const next = judge(doubled(), false);
    expect(player(next, "ana")).toMatchObject({
      score: 0,
      wrongGuesses: 1,
      out: false,
    });
    expect(doubles(next)).toEqual([]);
  });

  it("a cursed letter stays at 0 and uses Double up", () => {
    const state = doubled();
    const cursed = {
      ...state,
      effects: [...state.effects, effect("curse", "ana")],
    };
    const next = call(cursed, "E");
    expect(player(next, "ana").score).toBe(0);
    expect(lastReveal(next)).toMatchObject({ points: 0 });
    expect(next.effects).toEqual([]);
  });

  it("a cursed player's guess still doubles", () => {
    const state = doubled();
    const cursed = {
      ...state,
      effects: [...state.effects, effect("curse", "ana")],
    };
    const next = judge(cursed, true);
    expect(player(next, "ana").score).toBe(44);
    expect(next.effects).toEqual([
      expect.objectContaining({ card: "curse", on: "ana" }),
    ]);
  });

  // Owner decision, 2026-12-19: Double lasts only for its turn.
  it("a passed turn loses the Double", () => {
    const next = act(doubled(), { type: "passTurn" });
    expect(next.turn?.player).toBe("bruno");
    expect(doubles(next)).toEqual([]);
  });

  it("survives a defense countdown in its own turn", () => {
    const state = doubled(["block"]);
    const shielded: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("shield")] } : p,
      ),
    };
    const attacked = act(play(shielded, "block"), {
      type: "chooseTarget",
      target: "bruno",
    });
    expect(attacked.phase.kind).toBe("reaction");
    const through = act(attacked, { type: "letAttackThrough" });
    expect(through.turn?.player).toBe("ana");
    expect(doubles(through)).toHaveLength(1);
    expect(player(call(through, "E"), "ana").score).toBe(4);
  });

  it("the round end clears it", () => {
    const state = doubled([], {
      round: makeRound({ startingPlayer: "carla" }),
    });
    const closed = closeRound(state, { kind: "nobody" });
    expect(doubles(closed)).toEqual([]);

    const after = act(closed, { type: "nextRound" });
    expect(after.turn?.player).toBe("ana");
    const word = after.round!.word;
    const letter = letterAt(word, 0)!;
    const before = player(after, "ana").score;
    const next = call(after, letter);
    const points = positionsOf(word, letter).length;
    expect(player(next, "ana").score).toBe(before + points);
    expect(lastReveal(next)).toMatchObject({ points });
  });

  it("an X-Ray that scores uses it up", () => {
    const next = xRay(doubled(["x-ray"]), 5);
    expect(player(next, "ana").score).toBe(4);
    expect(doubles(next)).toEqual([]);
  });

  it("an X-Ray that scores 0 leaves it", () => {
    const next = xRay(doubled(["x-ray"]), 0);
    expect(player(next, "ana").score).toBe(0);
    expect(doubles(next)).toHaveLength(1);
    expect(player(call(next, "E"), "ana").score).toBe(4);
  });

  it("only its owner's score is doubled", () => {
    const next = judge(cutIn([effect("double", "ana")]), true);
    expect(player(next, "bruno").score).toBe(22);
    // The guess ends the round, which clears ana's.
    expect(doubles(next)).toEqual([]);
  });

  it("a Cut In player's own Double doubles their guess", () => {
    const next = judge(
      // Unreachable now that each turn start clears Doubles; guards that
      // spend only reads the guesser's own Doubles.
      cutIn([effect("double", "ana", 50), effect("double", "bruno", 51)]),
      true,
    );
    expect(player(next, "bruno").score).toBe(44);
    expect(doubles(next)).toEqual([]);
  });

  it("a Cut In player's own Double is used up by a miss", () => {
    const next = judge(
      // Unreachable, as above; guards that a miss spends only the guesser's.
      cutIn([effect("double", "ana", 50), effect("double", "bruno", 51)]),
      false,
    );
    expect(doubles(next)).toEqual([expect.objectContaining({ on: "ana" })]);
  });

  // Owner decision 59, still "Assumed".
  it("Double and All or Nothing multiply", () => {
    const state = doubled(["all-or-nothing"], {}, { score: 1, roundPoints: 1 });
    const next = judge(play(state, "all-or-nothing"), true);
    expect(player(next, "ana").score).toBe(1 + 6 * 22);
  });

  it("a second Double can be played while one waits", () => {
    expect(canPlayCard(hold(doubled(), "double"), "ana", "double")).toBe(true);
    const ids = doubles(doubledTwice()).map((e) => e.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(doubles(doubledTwice())).toEqual([
      expect.objectContaining({ from: "ana", on: "ana" }),
      expect.objectContaining({ from: "ana", on: "ana" }),
    ]);
  });

  it("two Doubles make a letter ×4", () => {
    const next = call(doubledTwice(), "E");
    expect(player(next, "ana").score).toBe(8);
    expect(lastReveal(next)).toMatchObject({ points: 8 });
    expect(doubles(next)).toEqual([]);
  });

  it("two Doubles make a guess ×4", () => {
    const next = judge(doubledTwice(), true);
    expect(player(next, "ana").score).toBe(88);
    expect(doubles(next)).toEqual([]);
  });

  it("a wrong letter uses both up", () => {
    const missed = call(doubledTwice(["second-chance"]), "Z");
    expect(player(missed, "ana").score).toBe(0);
    expect(doubles(missed)).toEqual([]);
    const next = call(play(missed, "second-chance"), "E");
    expect(player(next, "ana").score).toBe(2);
  });

  // Owner decision 59, still "Assumed".
  it("two Doubles and All or Nothing multiply", () => {
    const state = doubledTimes(
      2,
      ["all-or-nothing"],
      {},
      { score: 1, roundPoints: 1 },
    );
    const next = judge(play(state, "all-or-nothing"), true);
    expect(player(next, "ana").score).toBe(1 + 12 * 22);
  });

  it("an X-Ray with two Doubles scores ×4", () => {
    const next = xRay(doubledTwice(["x-ray"]), 5);
    expect(player(next, "ana").score).toBe(8);
    expect(doubles(next)).toEqual([]);
  });
});

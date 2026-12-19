import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { closeRound } from "../round";
import { hostView } from "../view";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Letter,
  Player,
} from "../types";
import { letterAt, positionsOf } from "../word";

// Edge cases of Double with other rules, all with the real cards.
// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12 (11 letters).

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );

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

const doubles = (state: GameState, on?: string) =>
  state.effects.filter(
    (e) => e.card === "double" && (on === undefined || e.on === on),
  );

let ids = 100;
const effect = (
  card: ActiveEffect["card"],
  on: string,
  from = on,
): ActiveEffect => ({
  id: ids++,
  card,
  from,
  on,
  sinceRound: 1,
  spent: false,
});

/** `n` Doubles waiting on `on`. */
const waiting = (n: number, on = "ana") =>
  Array.from({ length: n }, () => effect("double", on));

/** Ana, bruno and carla, ana to play, ana holding `hand`. */
const withAna = (
  hand: CardId[],
  overrides: Partial<GameState> = {},
  ana: Partial<Player> = {},
): GameState =>
  makeState({
    players: [
      makePlayer("ana", { hand: hand.map(toHeldCard), ...ana }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    ...overrides,
  });

describe("double edge cases", () => {
  describe("with Curse", () => {
    it("a cursed letter spends both waiting Doubles and stays at 0", () => {
      const state = makeState({
        effects: [effect("curse", "ana", "bruno"), ...waiting(2)],
      });
      const next = call(state, "E");
      expect(player(next, "ana").score).toBe(0);
      expect(next.effects).toEqual([]);
      expect(player(call(next, "O"), "ana").score).toBe(2);
    });

    it("a cursed player's guess with two Doubles scores ×4 and stays cursed", () => {
      const curse = effect("curse", "ana", "bruno");
      const next = judge(makeState({ effects: [curse, ...waiting(2)] }), true);
      expect(player(next, "ana").score).toBe(88);
      expect(next.effects).toEqual([curse]);
    });

    it("a cursed player's X-Ray at 0 points keeps the Curse and both Doubles", () => {
      const state = withAna(["x-ray"], {
        effects: [effect("curse", "ana", "bruno"), ...waiting(2)],
      });
      const next = xRay(state, 0);
      expect(player(next, "ana").score).toBe(0);
      expect(next.effects).toHaveLength(3);
    });
  });

  describe("with All or Nothing and Second Chance", () => {
    it("a missed All or Nothing spends the Double, and after Second Chance the next letter is plain", () => {
      const state = withAna(
        ["double", "all-or-nothing", "second-chance"],
        {},
        { score: 5, roundPoints: 2 },
      );
      const missed = judge(
        play(play(state, "double"), "all-or-nothing"),
        false,
      );
      expect(player(missed, "ana")).toMatchObject({
        score: 3,
        roundPoints: 0,
        wrongGuesses: 1,
        out: false,
      });
      expect(missed.effects).toEqual([]);
      expect(missed.phase.kind).toBe("afterMiss");
      const next = call(play(missed, "second-chance"), "E");
      expect(player(next, "ana").score).toBe(5);
    });

    it("a wrong guess spends both Doubles, and after Second Chance the next letter is plain", () => {
      const state = withAna(["second-chance"], { effects: waiting(2) });
      const missed = judge(state, false);
      expect(doubles(missed)).toEqual([]);
      const next = call(play(missed, "second-chance"), "E");
      expect(player(next, "ana").score).toBe(2);
    });

    it("a wrong guess that puts the last player in out ends the round and spends the Double", () => {
      const state = makeState({
        players: [
          makePlayer("ana", { wrongGuesses: 1 }),
          makePlayer("bruno", { out: true }),
          makePlayer("carla", { out: true }),
        ],
        effects: waiting(1),
      });
      const next = judge(state, false);
      expect(next.phase).toMatchObject({
        kind: "roundEnd",
        end: { kind: "nobody" },
      });
      expect(doubles(next)).toEqual([]);
    });
  });

  describe("with Toll", () => {
    it("Toll takes half of a guess quadrupled by two Doubles", () => {
      const state = makeState({
        effects: [effect("toll", "ana", "bruno"), ...waiting(2)],
      });
      const next = judge(state, true);
      expect(player(next, "ana").score).toBe(44);
      expect(player(next, "bruno").score).toBe(44);
    });

    it("Toll takes half of a guess under Double and All or Nothing (×6)", () => {
      const state = withAna(
        ["double", "all-or-nothing"],
        { effects: [effect("toll", "ana", "bruno")] },
        { score: 1, roundPoints: 1 },
      );
      const next = judge(play(play(state, "double"), "all-or-nothing"), true);
      // 22 × 6 = 132, half to bruno.
      expect(player(next, "bruno").score).toBe(66);
      expect(player(next, "ana").score).toBe(1 + 66);
    });

    it("the Toll taker's own Double neither doubles nor is spent by the Toll income", () => {
      const state = makeState({
        effects: [effect("toll", "ana", "bruno"), ...waiting(1, "bruno")],
      });
      const next = judge(state, true);
      expect(player(next, "bruno").score).toBe(11);
      expect(doubles(next, "bruno")).toHaveLength(1);
    });
  });

  describe("with Cut In", () => {
    const cutIn = (effects: ActiveEffect[]) =>
      makeState({
        phase: { kind: "cutInGuess", player: "bruno" },
        pauseReasons: ["reaction"],
        effects,
      });

    it("a wrong Cut In guess spends only the cutter's Doubles, and the turn player's letter still doubles", () => {
      const missed = judge(
        cutIn([...waiting(1), ...waiting(2, "bruno")]),
        false,
      );
      expect(missed.phase.kind).toBe("turn");
      expect(doubles(missed, "bruno")).toEqual([]);
      expect(doubles(missed, "ana")).toHaveLength(1);
      expect(player(call(missed, "E"), "ana").score).toBe(4);
    });

    it("a correct Cut In guess with two Doubles scores ×4, and the turn player's Double carries", () => {
      const next = judge(cutIn([...waiting(1), ...waiting(2, "bruno")]), true);
      expect(player(next, "bruno").score).toBe(88);
      expect(next.phase.kind).toBe("roundEnd");
      expect(doubles(next)).toEqual([expect.objectContaining({ on: "ana" })]);
    });
  });

  describe("letters that are refused or not called", () => {
    it("a banned letter is refused and doesn't spend Double", () => {
      const state = makeState({
        round: makeRound({ banned: [{ letter: "E", by: "bruno" }] }),
        effects: waiting(1),
      });
      expect(call(state, "E")).toBe(state);
      expect(player(call(state, "O"), "ana").score).toBe(4);
    });

    it("at the wrong-letter limit the letter is refused and the guess takes the Double", () => {
      const state = makeState({
        settings: { ...sampleSettings, maxWrongLetters: 1 },
        players: [
          makePlayer("ana", { wrongLetters: 1 }),
          makePlayer("bruno"),
          makePlayer("carla"),
        ],
        effects: waiting(1),
      });
      expect(call(state, "E")).toBe(state);
      expect(player(judge(state, true), "ana").score).toBe(44);
    });

    it("a letter refused during the host's pause doesn't spend Double", () => {
      const state = makeState({
        pauseReasons: ["manual"],
        effects: waiting(1),
      });
      expect(call(state, "E")).toBe(state);
      const resumed = act(state, {
        type: "setPause",
        reason: "manual",
        paused: false,
      });
      expect(player(call(resumed, "E"), "ana").score).toBe(4);
    });

    it("Remove 1 Letter doesn't spend Double", () => {
      const state = play(
        play(withAna(["double", "remove-1-letter"]), "double"),
        "remove-1-letter",
      );
      expect(state.round?.removed).toHaveLength(1);
      expect(doubles(state)).toHaveLength(1);
      expect(player(call(state, "E"), "ana").score).toBe(4);
    });

    it("running out of time passes the turn without spending Double", () => {
      const next = act(makeState({ effects: waiting(1) }), {
        type: "passTurn",
      });
      expect(next.turn?.player).toBe("bruno");
      expect(doubles(next, "ana")).toHaveLength(1);
    });

    it("a turn lost to Block keeps Double for the blocked player's next turn", () => {
      const state = makeState({
        turn: { player: "carla", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
        effects: [effect("block", "ana", "carla"), ...waiting(1)],
      });
      const skipped = act(state, { type: "passTurn" });
      expect(skipped.turn?.player).toBe("bruno");
      expect(doubles(skipped, "ana")).toHaveLength(1);
      // The turn timer at zero each time, so the host can pass.
      const pass = (s: GameState) =>
        act({ ...s, turnTimer: null }, { type: "passTurn" });
      const back = pass(pass(skipped));
      expect(back.turn?.player).toBe("ana");
      expect(player(call(back, "E"), "ana").score).toBe(4);
    });
  });

  describe("with X-Ray", () => {
    it("an X-Ray that completes the word ends the round with its points doubled", () => {
      // "banana": b0 a1 n2 a3 n4 a5, B and N shown.
      const state = withAna(["x-ray"], {
        round: makeRound({
          word: "banana",
          revealed: [0, 2, 4],
          called: ["B", "N"],
        }),
        effects: waiting(1),
      });
      const next = xRay(state, 1);
      expect(player(next, "ana").score).toBe(6);
      expect(next.phase).toMatchObject({
        kind: "roundEnd",
        end: { kind: "completed" },
      });
      expect(doubles(next)).toEqual([]);
    });

    it("an X-Ray at 0 points that completes the word leaves both Doubles for the next round", () => {
      const state = withAna(["x-ray"], {
        round: makeRound({
          revealed: [1, 2, 4, 5, 7, 8, 9, 10, 11, 12],
          startingPlayer: "carla",
        }),
        effects: waiting(2),
      });
      const ended = xRay(state, 0);
      expect(ended.phase.kind).toBe("roundEnd");
      expect(player(ended, "ana").score).toBe(0);
      const after = act(ended, { type: "nextRound" });
      expect(after.turn?.player).toBe("ana");
      expect(doubles(after, "ana")).toHaveLength(2);
    });
  });

  describe("across rounds and games", () => {
    it("two Doubles carry over a round nobody won and quadruple the first letter of the next", () => {
      const state = makeState({
        round: makeRound({ startingPlayer: "carla" }),
        effects: waiting(2),
      });
      const after = act(closeRound(state, { kind: "nobody" }), {
        type: "nextRound",
      });
      expect(after.turn?.player).toBe("ana");
      const word = after.round!.word;
      const letter = letterAt(word, 0)!;
      const before = player(after, "ana").score;
      const next = call(after, letter);
      expect(player(next, "ana").score).toBe(
        before + 4 * positionsOf(word, letter).length,
      );
      expect(doubles(next)).toEqual([]);
    });

    it("Play Again starts the new game with no Double waiting", () => {
      const state = makeState({
        phase: { kind: "podium", winners: ["ana"] },
        turn: null,
        roundNumber: 5,
        effects: waiting(2),
      });
      const next = act(state, { type: "playAgain" });
      expect(next.phase.kind).toBe("turn");
      expect(doubles(next)).toEqual([]);
    });
  });

  describe("players leaving", () => {
    it("the turn player leaving takes their Doubles, and the next player scores plain", () => {
      const left = act(makeState({ effects: waiting(2) }), {
        type: "playerLeaves",
        player: "ana",
      });
      expect(left.effects).toEqual([]);
      expect(left.turn?.player).toBe("bruno");
      expect(player(call(left, "E"), "bruno").score).toBe(2);
    });

    it("another player leaving keeps the waiting Double", () => {
      const left = act(makeState({ effects: waiting(1) }), {
        type: "playerLeaves",
        player: "carla",
      });
      expect(player(call(left, "E"), "ana").score).toBe(4);
    });
  });

  describe("with Card Steal", () => {
    const up = (card: CardId): HeldCard => ({
      card,
      faceUp: true,
      roundsLeft: null,
    });

    it("a Double stolen while one waits stacks on it", () => {
      const state = makeState({
        players: [
          makePlayer("ana", { hand: [up("card-steal")] }),
          makePlayer("bruno", { hand: [up("double")] }),
          makePlayer("carla"),
        ],
        effects: waiting(1),
      });
      const stolen = act(
        state,
        { type: "playCard", player: "ana", card: "card-steal" },
        { type: "chooseTarget", target: "bruno" },
        { type: "chooseSteal", from: "bruno", card: "double" },
      );
      expect(player(stolen, "ana").hand.map((h) => h.card)).toEqual(["double"]);
      expect(hostView(stolen).playable).toContain("double");
      const next = call(play(stolen, "double"), "E");
      expect(player(next, "ana").score).toBe(8);
      expect(doubles(next)).toEqual([]);
    });
  });

  describe("words", () => {
    it("a typed guess without accents scores ×4 with two Doubles", () => {
      const next = act(makeState({ effects: waiting(2) }), {
        type: "guessWord",
        guess: "pao de queijo",
      });
      expect(player(next, "ana").score).toBe(88);
    });

    it("a doubled letter in a hyphenated word counts only its letter positions", () => {
      // "bem-te-vi": b0 e1 m2 -3 t4 e5 -6 v7 i8
      const state = makeState({
        round: makeRound({ word: "bem-te-vi" }),
        effects: waiting(1),
      });
      const next = call(state, "E");
      expect(next.round?.revealed).toEqual([1, 5]);
      expect(player(next, "ana").score).toBe(4);
    });

    it("a doubled letter on the prize star still gives one card, not double", () => {
      const state = makeState({
        round: makeRound({ prizePosition: 0 }),
        effects: waiting(2),
      });
      const next = call(state, "P");
      expect(player(next, "ana").score).toBe(4);
      const prizes = next.events.filter(
        (e) => e.kind === "cardEarned" && e.source === "prize",
      );
      expect(prizes).toHaveLength(1);
      expect(player(next, "ana").hand).toHaveLength(1);
    });
  });

  it("a doubled letter that earns a card into a full hand is doubled once, through the choice", () => {
    const state = withAna(
      ["shield", "x-ray", "remove-1-letter"],
      { effects: waiting(1) },
      { streak: 2 },
    );
    const earned = call(state, "E");
    expect(player(earned, "ana").score).toBe(4);
    expect(earned.pendingCards).toHaveLength(1);
    expect(call(earned, "O")).toBe(earned);
    const kept = act(earned, {
      type: "resolveIncomingCard",
      pending: earned.pendingCards[0]!.id,
      discard: "new",
    });
    expect(player(kept, "ana").score).toBe(4);
    expect(player(call(kept, "O"), "ana").score).toBe(6);
  });

  it("the same actions with the same seed give the same game", () => {
    const run = () =>
      call(xRay(play(withAna(["double", "x-ray"]), "double"), 5), "O");
    expect(run()).toEqual(run());
  });
});

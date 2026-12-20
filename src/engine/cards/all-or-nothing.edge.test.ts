import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardDefinition,
  CardId,
  GameState,
  Letter,
  Player,
  PlayerId,
} from "../types";

// The real All or Nothing, plus minimal Double, Extra Life and Second Chance
// built on the hooks cards.md gives them, so these tests don't depend on the
// real files of those cards.
vi.mock("./index", async () => {
  const real = (await import("./all-or-nothing")).default;
  const on = (s: GameState, card: CardId, p: PlayerId) =>
    s.effects.find((e) => e.card === card && e.on === p);
  const without = (s: GameState, e: ActiveEffect): GameState => ({
    ...s,
    effects: s.effects.filter((x) => x !== e),
  });
  const addEffect =
    (card: CardId): CardDefinition["play"] =>
    (s, { player }) => ({
      ...s,
      effects: [
        ...s.effects,
        {
          id: s.nextId,
          card,
          from: player,
          on: player,
          sinceRound: s.roundNumber,
          spent: false,
        },
      ],
      nextId: s.nextId + 1,
    });
  const base = {
    type: "advantage",
    needs: "nothing",
    canPlay: () => true,
  } as const;
  const double: CardDefinition = {
    ...base,
    id: "double",
    timing: "turn",
    play: addEffect("double"),
    scoreGuess(s, p, points) {
      const e = on(s, "double", p);
      return e
        ? { state: without(s, e), points: points * 2 }
        : { state: s, points };
    },
    guessMissed(s, p) {
      const e = on(s, "double", p);
      return e ? without(s, e) : s;
    },
  };
  const extraLife: CardDefinition = {
    ...base,
    id: "extra-life",
    timing: "turn",
    play: addEffect("extra-life"),
    maxWrongGuesses: (s, p, max) => (on(s, "extra-life", p) ? max + 1 : max),
  };
  const secondChance: CardDefinition = {
    ...base,
    id: "second-chance",
    timing: "afterMiss",
    play: (s) => s,
  };
  const cards = [real, double, extraLife, secondChance];
  return {
    getCard: (id: CardId) => cards.find((c) => c.id === id),
    allCards: () => cards,
  };
});

const act = (input: ActionInput): Action => ({ ...input, now: 1000, seed: 1 });
const play = (card: CardId, player = "ana") =>
  act({ type: "playCard", player, card });
const aon = play("all-or-nothing");
const judge = (correct: boolean) => act({ type: "judgeGuess", correct });
const call = (letter: Letter) => act({ type: "callLetter", letter });
const pause = (paused: boolean) =>
  act({ type: "setPause", reason: "manual", paused });
const run = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);

// J0 A1 B2 U3 T4 I5 C6 A7 B8 A9
const jbc = [0, 2, 6, 8];

/** Ana's turn on "jabuticaba", J, B and C shown (6 hidden), 4 points this round. */
function turn(
  revealed: number[] = jbc,
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: [
      makePlayer("ana", {
        hand: [toHeldCard("all-or-nothing")],
        score: 30,
        roundPoints: 4,
        ...ana,
      }),
      makePlayer("bruno", { hand: [toHeldCard("shield")] }),
      makePlayer("carla"),
    ],
    round: makeRound({ word: "jabuticaba", revealed }),
    ...overrides,
  });
}

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!;
const aonEffects = (state: GameState) =>
  state.effects.filter((e) => e.card === "all-or-nothing");
const give = (state: GameState, id: string, card: CardId): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === id ? { ...p, hand: [...p.hand, toHeldCard(card)] } : p,
  ),
});

describe("all-or-nothing edge cases", () => {
  describe("when it can be played", () => {
    it("with no points this round it is refused, whatever the score and however much is hidden", () => {
      const state = turn([], { score: 200, roundPoints: 0 });
      expect(canPlayCard(state, "ana", "all-or-nothing")).toBe(false);
      expect(reduce(state, aon)).toBe(state);
    });

    it("on a 7-letter word, 4 hidden is just over half and 3 hidden is not", () => {
      // A0 B1 A2 C3 A4 T5 E6
      const shown = (revealed: number[], points: number) =>
        turn(
          [],
          { score: points, roundPoints: points },
          { round: makeRound({ word: "abacate", revealed }) },
        );
      const withA = shown([0, 2, 4], 3);
      expect(canPlayCard(withA, "ana", "all-or-nothing")).toBe(true);
      const withAB = shown([0, 1, 2, 4], 4);
      expect(canPlayCard(withAB, "ana", "all-or-nothing")).toBe(false);
      // Played at 4 hidden, the guess scores 4 × 2 × 3.
      const next = run(withA, aon, judge(true));
      expect(player(next, "ana").score).toBe(3 + 24);
    });

    it("in a phrase, spaces don't count and the accented letter is revealed by its plain letter", () => {
      // "pão de queijo": 11 letters. O, E and A leave 6 hidden (over 5.5).
      const shown = (revealed: number[], points: number) =>
        turn(
          [],
          { score: points, roundPoints: points },
          { round: makeRound({ word: "pão de queijo", revealed }) },
        );
      const lettered = shown([1, 2, 5, 9, 12], 5);
      expect(canPlayCard(lettered, "ana", "all-or-nothing")).toBe(true);
      expect(
        canPlayCard(shown([0, 1, 2, 5, 9, 12], 6), "ana", "all-or-nothing"),
      ).toBe(false);
      // A typed guess without the accent still counts, tripled: 6 × 2 × 3.
      const next = run(
        lettered,
        aon,
        act({ type: "guessWord", guess: "pao de queijo" }),
      );
      expect(player(next, "ana").score).toBe(5 + 36);
      expect(next.phase).toMatchObject({ kind: "roundEnd" });
    });

    it("can't be played twice at once, even holding a second copy", () => {
      const played = give(reduce(turn(), aon), "ana", "all-or-nothing");
      expect(reduce(played, aon)).toBe(played);
      expect(aonEffects(played)).toHaveLength(1);
    });

    it("a second copy can be played on a later turn, once a point is earned again", () => {
      // Only J shown: 9 hidden. The miss wipes, Second Chance keeps the turn.
      const missed = run(
        give(turn([0]), "ana", "second-chance"),
        aon,
        judge(false),
        play("second-chance"),
      );
      expect(player(missed, "ana")).toMatchObject({
        score: 26,
        roundPoints: 0,
      });
      // The turn is ana's again, as if the others had played.
      const again: GameState = {
        ...give(missed, "ana", "all-or-nothing"),
        turn: { player: "ana", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      };
      expect(reduce(again, aon)).toBe(again);
      const earned: GameState = {
        ...again,
        players: again.players.map((p) =>
          p.id === "ana" ? { ...p, roundPoints: 1 } : p,
        ),
      };
      expect(canPlayCard(earned, "ana", "all-or-nothing")).toBe(true);
    });
  });

  describe("letters after playing it", () => {
    it("a letter that reveals three positions drops it below the limit, and the guess scores normally", () => {
      // A shows 3 more: 3 hidden of 10.
      const next = run(turn(), aon, call("A"), judge(true));
      expect(player(next, "ana").score).toBe(30 + 3 + 6);
      expect(aonEffects(next)).toEqual([]);
    });

    it("a correct letter after playing it scores 1 per position, not triple", () => {
      const lettered = run(turn([0]), aon, call("A"));
      expect(player(lettered, "ana").score).toBe(33);
    });
  });

  describe("misses", () => {
    it("a miss takes only this round's points, keeping earlier rounds' score", () => {
      const next = run(
        turn(jbc, { score: 100, roundPoints: 4 }),
        aon,
        judge(false),
      );
      expect(player(next, "ana")).toMatchObject({ score: 96, roundPoints: 0 });
    });

    it("the miss that puts the last player in out wipes the points and ends the round with no winner", () => {
      const state = turn(
        jbc,
        { wrongGuesses: 1 },
        {
          players: [
            makePlayer("ana", {
              hand: [toHeldCard("all-or-nothing")],
              score: 30,
              roundPoints: 4,
              wrongGuesses: 1,
            }),
            makePlayer("bruno", { out: true, score: 9, roundPoints: 3 }),
          ],
        },
      );
      const next = run(state, aon, judge(false));
      expect(player(next, "ana")).toMatchObject({ score: 26, out: true });
      expect(player(next, "bruno").score).toBe(9);
      expect(next.phase).toEqual({
        kind: "roundEnd",
        end: { kind: "nobody" },
        revealed: expect.any(Array),
      });
    });

    it("with Extra Life, the miss that would have put the player out wipes the points but keeps them in", () => {
      const state = give(turn(jbc, { wrongGuesses: 1 }), "ana", "extra-life");
      const next = run(state, play("extra-life"), aon, judge(false));
      expect(player(next, "ana")).toMatchObject({
        score: 26,
        roundPoints: 0,
        wrongGuesses: 2,
        out: false,
      });
      expect(next.turn?.player).toBe("bruno");
    });

    it("Second Chance after the miss keeps the turn, but the next guess is no longer tripled", () => {
      const state = give(turn(), "ana", "second-chance");
      const missed = run(state, aon, judge(false));
      expect(missed.phase).toMatchObject({ kind: "afterMiss", player: "ana" });
      const next = run(missed, play("second-chance"), judge(true));
      expect(player(next, "ana").score).toBe(26 + 12);
    });

    it("Second Chance isn't offered when the miss is the last allowed guess", () => {
      const state = give(
        turn(jbc, { wrongGuesses: 1 }),
        "ana",
        "second-chance",
      );
      const next = run(state, aon, judge(false));
      expect(player(next, "ana")).toMatchObject({ score: 26, out: true });
      expect(next.phase).toEqual({ kind: "turn" });
      expect(next.turn?.player).toBe("bruno");
    });
  });

  describe("with Double", () => {
    it("a correct guess with both scores six times the hidden letters", () => {
      const state = give(turn(), "ana", "double");
      const next = run(state, play("double"), aon, judge(true));
      expect(player(next, "ana").score).toBe(30 + 6 * 2 * 2 * 3);
    });

    it("a miss with both wipes the round's points and uses both up", () => {
      const state = give(turn(), "ana", "double");
      const next = run(state, play("double"), aon, judge(false));
      expect(player(next, "ana")).toMatchObject({ score: 26, wrongGuesses: 1 });
      expect(next.effects).toEqual([]);
    });
  });

  describe("how long it lasts", () => {
    it("a wrong letter saved by Second Chance keeps it for a guess in the same turn", () => {
      const state = give(turn(), "ana", "second-chance");
      const next = run(
        state,
        aon,
        call("Z"),
        play("second-chance"),
        judge(true),
      );
      expect(player(next, "ana").score).toBe(30 + 36);
    });

    it("declining the pause after a wrong letter ends it with the turn", () => {
      const state = give(turn(), "ana", "second-chance");
      const declined = run(
        state,
        aon,
        call("Z"),
        act({ type: "declineAfterMiss" }),
      );
      expect(declined.turn?.player).toBe("bruno");
      expect(aonEffects(declined)).toEqual([]);
    });

    it("when everyone else is out, the turn coming back to the same player is a new turn and ends it", () => {
      const state = turn(
        jbc,
        {},
        {
          players: [
            makePlayer("ana", {
              hand: [toHeldCard("all-or-nothing")],
              score: 30,
              roundPoints: 4,
            }),
            makePlayer("bruno", { out: true }),
          ],
        },
      );
      const next = run(state, aon, call("Z"), judge(true));
      expect(next.lastAction?.type).toBe("judgeGuess");
      expect(player(next, "ana").score).toBe(30 + 12);
    });

    it("a missed Cut In by another player leaves it on, and the turn player's guess is still tripled", () => {
      const played = reduce(turn(), aon);
      const cutIn: GameState = {
        ...played,
        phase: { kind: "cutInGuess", player: "bruno" },
      };
      const missed = reduce(cutIn, judge(false));
      expect(player(missed, "bruno").wrongGuesses).toBe(1);
      expect(aonEffects(missed)).toHaveLength(1);
      const next = reduce(missed, judge(true));
      expect(player(next, "ana").score).toBe(30 + 36);
    });

    it("its owner's Cut In on a later turn scores normally", () => {
      const passed = run(turn(), aon, call("Z"));
      expect(passed.turn?.player).toBe("bruno");
      const cutIn: GameState = {
        ...passed,
        phase: { kind: "cutInGuess", player: "ana" },
      };
      const next = reduce(cutIn, judge(true));
      expect(player(next, "ana").score).toBe(30 + 12);
    });

    it("another player leaving during the turn keeps it on", () => {
      const next = run(
        turn(),
        aon,
        act({ type: "playerLeaves", player: "carla" }),
        judge(true),
      );
      expect(player(next, "ana").score).toBe(30 + 36);
    });

    it("its owner leaving removes it and passes the turn", () => {
      const next = run(
        turn(),
        aon,
        act({ type: "playerLeaves", player: "ana" }),
      );
      expect(next.turn?.player).toBe("bruno");
      expect(aonEffects(next)).toEqual([]);
    });
  });

  describe("holds", () => {
    it("the host's pause refuses playing it and the guess, and keeps it on until the resume", () => {
      const paused = reduce(turn(), pause(true));
      expect(reduce(paused, aon)).toBe(paused);
      const played = run(turn(), aon, pause(true));
      expect(reduce(played, judge(true))).toBe(played);
      const next = run(played, pause(false), judge(true));
      expect(player(next, "ana").score).toBe(30 + 36);
    });

    it("open card details refuse playing it and the guess, and closing them keeps it on", () => {
      const details = act({
        type: "openCardDetails",
        details: { owner: "bruno", index: 0 },
      });
      const close = act({ type: "closeCardDetails" });
      const open = reduce(turn(), details);
      expect(reduce(open, aon)).toBe(open);
      const played = run(turn(), aon, details);
      expect(reduce(played, judge(true))).toBe(played);
      const next = run(played, close, judge(true));
      expect(player(next, "ana").score).toBe(30 + 36);
    });

    it("a waiting full-hand choice refuses playing it and the guess, and the choice keeps it on", () => {
      const pending = {
        id: 99,
        player: "ana",
        card: "shield",
        source: "prize",
      } as const;
      const waiting = { ...turn(), pendingCards: [pending], nextId: 100 };
      expect(reduce(waiting, aon)).toBe(waiting);
      const played = {
        ...reduce(turn(), aon),
        pendingCards: [pending],
        nextId: 100,
      };
      expect(reduce(played, judge(true))).toBe(played);
      const next = run(
        played,
        act({ type: "resolveIncomingCard", pending: 99, discard: "new" }),
        judge(true),
      );
      expect(player(next, "ana").score).toBe(30 + 36);
    });
  });

  it("the same actions from the same state give the same game", () => {
    const actions = [aon, call("U"), call("Z"), call("T"), judge(false)];
    const state = give(turn([0]), "ana", "second-chance");
    expect(run(state, ...actions)).toEqual(run(state, ...actions));
  });
});

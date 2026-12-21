import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { continueStreakCards } from "../../fixtures/fix-streak-card-dismiss";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { createRng, pick } from "../rng";
import { closeRound } from "../round";
import { roundBands } from "../roundPoints";
import { startTimer } from "../timer";
import { hostView, publicView } from "../view";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Letter,
  Player,
} from "../types";
import { hiddenCount, letterAt, letterCount, positionsOf } from "../word";

// Edge cases of Double with other rules, all with the real cards.
// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12 (11 letters).

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    // The host presses Continuar on every streak card shown.
    (s, input) =>
      continueStreakCards(reduce(s, { ...input, now: 1000, seed: 1 }), 1000),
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

/** `n` active Doubles on `on`. */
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
    it("a missed All or Nothing with Second Chance keeps Double", () => {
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
      expect(missed.effects).toEqual(doubles(missed, "ana"));
      expect(missed.phase.kind).toBe("afterMiss");
      const next = call(play(missed, "second-chance"), "E");
      expect(player(next, "ana").score).toBe(3 + 4);
    });

    it("a wrong guess that puts the last player in out ends the round and loses the Double", () => {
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

    it("Toll takes half of a doubled word", () => {
      const state = withAna(["double"], {
        effects: [effect("toll", "ana", "bruno")],
      });
      const next = judge(call(play(state, "double"), "E"), true);
      // 9 hidden letters × 2 × 2 is 36, split in half. The 4 of E stay ana's.
      expect(player(next, "ana").score).toBe(4 + 18);
      expect(player(next, "bruno").score).toBe(18);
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
  });

  // Bruno's Doubles here are unreachable now that each turn start clears
  // Doubles; they guard that only the guesser's own count.
  describe("with Cut In", () => {
    const cutIn = (effects: ActiveEffect[]) =>
      makeState({
        phase: { kind: "cutInGuess", player: "bruno" },
        pauseReasons: ["reaction"],
        effects,
      });

    it("a correct Cut In guess with two Doubles scores ×4, and the round end clears the turn player's Double", () => {
      const next = judge(cutIn([...waiting(1), ...waiting(2, "bruno")]), true);
      expect(player(next, "bruno").score).toBe(88);
      expect(next.phase.kind).toBe("roundEnd");
      expect(doubles(next)).toEqual([]);
    });
  });

  describe("letters that are refused or not called", () => {
    it("a banned letter is refused, and the next letter still scores double", () => {
      const state = makeState({
        round: makeRound({ banned: [{ letter: "E", by: "bruno" }] }),
        effects: waiting(1),
      });
      expect(call(state, "E")).toBe(state);
      expect(player(call(state, "O"), "ana").score).toBe(4);
    });

    it("at the wrong-letter limit the letter is refused, and the guess still scores double", () => {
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

    it("a letter refused during the host's pause still scores double once resumed", () => {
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

    it("Remove 1 Letter doesn't end Double", () => {
      const state = play(
        play(withAna(["double", "remove-1-letter"]), "double"),
        "remove-1-letter",
      );
      expect(state.round?.removed).toHaveLength(1);
      expect(doubles(state)).toHaveLength(1);
      expect(player(call(state, "E"), "ana").score).toBe(4);
    });

    it("running out of time passes the turn and loses Double", () => {
      const next = act(makeState({ effects: waiting(1) }), {
        type: "passTurn",
      });
      expect(next.turn?.player).toBe("bruno");
      expect(doubles(next, "ana")).toEqual([]);
    });

    it("a passed turn loses Double even when Block skips the next player", () => {
      const state = makeState({
        effects: [effect("block", "bruno", "carla"), ...waiting(1)],
      });
      const skipped = act(state, { type: "passTurn" });
      expect(skipped.turn?.player).toBe("carla");
      expect(doubles(skipped, "ana")).toEqual([]);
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

    it("an X-Ray at 0 points that completes the word ends the round and both Doubles with it", () => {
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
      expect(doubles(ended, "ana")).toEqual([]);
    });
  });

  describe("across rounds and games", () => {
    it("two Doubles are lost when a round nobody won ends, so the next round's first letter is plain", () => {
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
        before + positionsOf(word, letter).length,
      );
      expect(doubles(next)).toEqual([]);
    });

    it("Play Again starts the new game with no active Double", () => {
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

    it("another player leaving keeps the active Double", () => {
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

    it("a Double stolen and played while one is active makes ×4", () => {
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
      expect(doubles(next)).toHaveLength(2);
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

  it("a doubled letter that earns a card into a full hand is doubled once, and Double lasts through the choice", () => {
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
    expect(player(call(kept, "O"), "ana").score).toBe(8);
  });

  it("an active Double doesn't count toward the 3 cards", () => {
    const state = withAna(["double", "shield", "x-ray"], {}, { streak: 2 });
    const next = call(play(state, "double"), "E");
    expect(player(next, "ana").hand).toHaveLength(3);
    expect(next.pendingCards).toEqual([]);
    expect(doubles(next, "ana")).toHaveLength(1);
  });

  it("the same actions with the same seed give the same game", () => {
    const run = () =>
      call(xRay(play(withAna(["double", "x-ray"]), "double"), 5), "O");
    expect(run()).toEqual(run());
  });
});

/** Puts `card` in the player's hand, as a draw or a Card Steal would. */
const hold = (state: GameState, card: CardId, id = "ana"): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === id ? { ...p, hand: [...p.hand, toHeldCard(card)] } : p,
  ),
});

const cards = (state: GameState, id = "ana") =>
  player(state, id).hand.map((h) => h.card);

/** ×1, ×2, ×4... as the TV shows it. */
const times = (state: GameState, id = "ana") =>
  publicView(state).players.find((p) => p.id === id)?.waitingDouble?.times ?? 1;

/** The `scored` of each `doubleEnded`. */
const ended = (state: GameState) =>
  state.events.flatMap((e) => (e.kind === "doubleEnded" ? [e.scored] : []));

/** The state after `action` with the first seed that makes it earn `card`. */
function earning(state: GameState, action: ActionInput, card: CardId) {
  for (let seed = 1; seed < 500; seed++) {
    const next = continueStreakCards(
      reduce(state, { ...action, now: 1000, seed }),
      1000,
      seed,
    );
    if (next.events.some((e) => e.kind === "cardEarned" && e.card === card))
      return next;
  }
  throw new Error(`no seed earns ${card}`);
}

const callE: ActionInput = { type: "callLetter", letter: "E" };

describe("a Double through its whole turn", () => {
  it("Doubles played between letters raise the score and the word's value from then on, and undoing one lowers them again", () => {
    const withDouble = (s: GameState) => play(hold(s, "double"), "double");
    // Each step, what it adds to the score, and the word's value after it.
    const steps: [(s: GameState) => GameState, number, number][] = [
      [(s) => call(s, "E"), 2, 18],
      [withDouble, 0, 36],
      [(s) => call(s, "O"), 4, 28],
      [withDouble, 0, 56],
      [(s) => call(s, "I"), 4, 48],
      [withDouble, 0, 96],
      [(s) => call(s, "U"), 8, 80],
    ];
    let state = withAna([]);
    let score = 0;
    for (const [step, points, value] of steps) {
      const before = structuredClone(state);
      const next = step(state);
      // Undo, then the same step again.
      expect(state).toEqual(before);
      expect(step(before)).toEqual(next);
      score += points;
      expect(player(next, "ana")).toMatchObject({ score, roundPoints: score });
      expect(publicView(next).wordValue).toBe(value);
      state = next;
    }
    const won = judge(state, true);
    expect(player(won, "ana").score).toBe(18 + 80);
    if (won.phase.kind !== "roundEnd") throw new Error("the round goes on");
    // E pays 2, O 2 + 2, I 1 + 3 and U 1 + 7; the word 10 + 70.
    expect(roundBands(player(won, "ana"), won.phase.end)).toEqual({
      letters: 6,
      word: 10,
      double: 82,
    });
  });

  it("a Double earned by a doubled letter's streak can be played at once, and only later points are ×4", () => {
    const start = play(withAna(["double"], {}, { streak: 2 }), "double");
    const earned = earning(start, callE, "double");
    expect(player(earned, "ana").score).toBe(4);
    expect(cards(earned)).toEqual(["double"]);
    expect(times(earned)).toBe(2);
    const next = call(play(earned, "double"), "O");
    expect(player(next, "ana").score).toBe(4 + 8);
  });

  it("a Double that arrives into a full hand beside an active one can be swapped in and played", () => {
    const start = withAna(
      ["shield", "x-ray", "block"],
      { effects: waiting(1) },
      { streak: 2 },
    );
    const earned = earning(start, callE, "double");
    const pending = earned.pendingCards[0]!.id;
    expect(cards(earned)).toHaveLength(3);
    const swapped = act(earned, {
      type: "resolveIncomingCard",
      pending,
      discard: 2,
    });
    expect(cards(swapped)).toEqual(["shield", "x-ray", "double"]);
    expect(player(call(play(swapped, "double"), "O"), "ana").score).toBe(4 + 8);
  });

  it("discarding a held Double for the new card leaves the active one", () => {
    const start = withAna(
      ["shield", "double", "block"],
      { effects: waiting(1) },
      { streak: 2 },
    );
    const earned = call(start, "E");
    const next = act(earned, {
      type: "resolveIncomingCard",
      pending: earned.pendingCards[0]!.id,
      discard: 1,
    });
    expect(cards(next)).not.toContain("double");
    expect(times(next)).toBe(2);
    expect(player(call(next, "O"), "ana").score).toBe(4 + 4);
  });

  it("a streak and a star on one letter fill the third place and ask about the fourth card, with Double still active", () => {
    const start = withAna(
      ["shield", "block"],
      { round: makeRound({ prizePosition: 0 }), effects: waiting(1) },
      { streak: 2 },
    );
    const next = call(start, "P");
    expect(player(next, "ana").score).toBe(2);
    expect(cards(next)).toHaveLength(3);
    expect(next.pendingCards).toMatchObject([{ source: "prize" }]);
    expect(times(next)).toBe(2);
  });
});

describe("a Double when others act in its turn", () => {
  it("a Card Steal sent back takes the held Double, not the active one, and it only doubles for the thief in their own turn", () => {
    let state = withAna(["card-steal", "double"], { effects: waiting(1) });
    state = hold(hold(state, "reverse", "bruno"), "curse", "bruno");
    state = act(
      play(state, "card-steal"),
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "reverse" },
      { type: "chooseSteal", from: "ana", card: "double" },
    );
    expect(cards(state, "bruno")).toEqual(["curse", "double"]);
    state = call(state, "E");
    expect(player(state, "ana").score).toBe(4);
    state = act(state, { type: "passTurn" });
    expect(ended(state)).toEqual([false]);
    state = call(call(play(state, "double", "bruno"), "O"), "I");
    expect(player(state, "bruno").score).toBe(4 + 2);
    expect(player(state, "ana").score).toBe(4);
  });

  it("Pressure captured by the Double's owner keeps three held cards and the Double", () => {
    const state = hold(
      withAna(["capture", "x-ray", "block"], { effects: waiting(1) }),
      "pressure",
      "bruno",
    );
    const next = act(
      play(state, "pressure", "bruno"),
      { type: "chooseTarget", target: "ana" },
      { type: "playDefense", card: "capture" },
    );
    expect([...cards(next)].sort()).toEqual(["block", "pressure", "x-ray"]);
    expect(player(call(next, "E"), "ana").score).toBe(4);
  });

  it("Pressure on the Double's owner cuts the time, not the Double, which is lost at the pass", () => {
    const state = startTimer(
      hold(withAna([], { effects: waiting(1) }), "pressure", "bruno"),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60_000 },
      1000,
    );
    const hit = act(play(state, "pressure", "bruno"), {
      type: "chooseTarget",
      target: "ana",
    });
    expect(hit.turnTimer?.durationMs).toBe(5000);
    const letter = call(hit, "E");
    expect(player(letter, "ana").score).toBe(4);
    const passed = reduce(letter, { type: "passTurn", now: 99_000, seed: 1 });
    expect(ended(passed)).toEqual([false]);
    expect(player(call(passed, "O"), "bruno").score).toBe(2);
  });

  it("Pressure and Block on the next players don't carry the Double to them", () => {
    const state = withAna([], {
      effects: [
        effect("block", "bruno", "ana"),
        effect("pressure", "carla", "ana"),
        ...waiting(2),
      ],
    });
    const next = call(state, "Z");
    expect(next.turn?.player).toBe("carla");
    expect(next.turnTimer?.durationMs).toBe(5000);
    expect(times(next, "carla")).toBe(1);
    expect(player(call(next, "E"), "carla").score).toBe(2);
  });

  it("the share a Toll takes from a Cut In isn't doubled for the Double's owner", () => {
    let state = withAna(["double", "toll"]);
    state = act(play(play(state, "double"), "toll"), {
      type: "chooseTarget",
      target: "bruno",
    });
    state = play(hold(state, "cut-in", "bruno"), "cut-in", "bruno");
    expect(publicView(state).wordValue).toBe(22);
    const next = judge(state, true);
    expect(player(next, "ana").score).toBe(11);
    expect(player(next, "bruno").score).toBe(11);
    expect(ended(next)).toEqual([]);
  });

  it("the Cut In player leaving gives the turn back with the Double on", () => {
    const state = hold(withAna([], { effects: waiting(1) }), "cut-in", "bruno");
    const next = act(play(state, "cut-in", "bruno"), {
      type: "playerLeaves",
      player: "bruno",
    });
    expect(next.phase.kind).toBe("turn");
    expect(next.pauseReasons).toEqual([]);
    expect(player(call(next, "E"), "ana").score).toBe(4);
  });

  it.each<[string, (s: GameState) => GameState]>([
    ["the pause after a miss", (s) => call(s, "Z")],
    ["a full-hand choice", (s) => call(s, "E")],
  ])("its owner leaving during %s takes it along silently", (_, until) => {
    const state = until(
      withAna(
        ["second-chance", "x-ray", "block"],
        { effects: waiting(2) },
        { streak: 2 },
      ),
    );
    expect(times(state)).toBe(4);
    const next = act(state, { type: "playerLeaves", player: "ana" });
    expect(next.turn?.player).toBe("bruno");
    expect(ended(next)).toEqual([]);
    expect(next.pauseReasons).toEqual([]);
    expect(player(call(next, "O"), "bruno").score).toBe(2);
  });
});

describe("a Double and word guesses", () => {
  it("Extra Life and Second Chance carry it past a miss at the old limit, and the miss that puts its owner out ends it once", () => {
    let state = withAna(
      ["double", "extra-life", "second-chance"],
      {},
      { wrongGuesses: 1 },
    );
    state = judge(play(play(state, "extra-life"), "double"), false);
    expect(player(state, "ana")).toMatchObject({ wrongGuesses: 2, out: false });
    expect(ended(state)).toEqual([]);
    state = call(play(state, "second-chance"), "E");
    expect(player(state, "ana").score).toBe(4);
    const out = judge(state, false);
    expect(player(out, "ana")).toMatchObject({ score: 4, out: true });
    expect(out.turn?.player).toBe("bruno");
    expect(ended(out)).toEqual([false]);
  });

  it("All or Nothing that fell to half the word pays ×2 for the Double alone", () => {
    let state = withAna(["double", "all-or-nothing"]);
    state = call(play(state, "double"), "E");
    state = play(state, "all-or-nothing");
    expect(publicView(state).wordValue).toBe(18 * 2 * 3);
    for (const letter of ["O", "I", "U"] as const) state = call(state, letter);
    expect(publicView(state).wordValue).toBe(10 * 2);
    expect(player(state, "ana").score).toBe(4 + 4 + 2 + 2);
    expect(player(judge(state, true), "ana").score).toBe(12 + 20);
  });

  it("the active Double's details hold the pause after a miss until closed", () => {
    const missed = call(
      withAna(["second-chance"], { effects: waiting(1) }),
      "Z",
    );
    const open = act(missed, {
      type: "openCardDetails",
      details: { kind: "waiting", owner: "ana" },
    });
    expect(open.countdown?.endsAt).toBeNull();
    expect(act(open, { type: "declineAfterMiss" })).toBe(open);
    expect(play(open, "second-chance")).toBe(open);
    const closed = act(open, { type: "closeCardDetails" });
    expect(closed.countdown?.endsAt).not.toBeNull();
    const saved = play(closed, "second-chance");
    expect(player(call(saved, "E"), "ana").score).toBe(4);
  });
});

describe("whatever the sequence, each score is what the scope says", () => {
  const deals: CardId[] = [
    ...Array<CardId>(5).fill("double"),
    "x-ray",
    "x-ray",
    "second-chance",
    "second-chance",
    "all-or-nothing",
    "cut-in",
    "curse",
    "toll",
    "block",
    "pressure",
    "extra-life",
    "card-steal",
    "reverse",
    "shield",
  ];

  function move(state: GameState, rng: () => number): ActionInput {
    const view = hostView(state);
    const { phase } = state;
    const [pending] = view.pendingCards;
    if (pending)
      return {
        type: "resolveIncomingCard",
        pending: pending.id,
        discard: rng() < 0.5 ? "new" : 0,
      };
    if (rng() < 0.01)
      return { type: "playerLeaves", player: pick(rng, state.players).id };
    switch (phase.kind) {
      case "choosingTarget":
        return { type: "chooseTarget", target: pick(rng, view.targets) };
      case "choosingPosition":
        return {
          type: "choosePosition",
          position: Math.floor(rng() * view.tiles.length),
        };
      case "choosingSteal": {
        const from = pick(rng, state.players);
        const card = from.hand.length ? pick(rng, from.hand).card : "double";
        return { type: "chooseSteal", from: from.id, card };
      }
      case "reaction":
        return view.playable.length > 0 && rng() < 0.7
          ? { type: "playDefense", card: pick(rng, view.playable) as "reverse" }
          : { type: "letAttackThrough" };
      case "afterMiss":
        return rng() < 0.8
          ? { type: "playCard", player: phase.player, card: "second-chance" }
          : { type: "declineAfterMiss" };
      case "cutInGuess":
        return { type: "judgeGuess", correct: rng() < 0.3 };
      case "roundEnd":
        return view.lastPlaceCards
          ? { type: "closeLastPlaceCards" }
          : { type: "nextRound" };
    }
    const roll = rng();
    const cutter = view.cutIn[0];
    if (roll < 0.05 && cutter)
      return { type: "playCard", player: cutter, card: "cut-in" };
    if (roll < 0.5 && view.playable.length > 0)
      return {
        type: "playCard",
        player: state.turn!.player,
        card: pick(rng, view.playable),
      };
    if (roll < 0.58) return { type: "judgeGuess", correct: rng() < 0.4 };
    if (roll < 0.62) return { type: "passTurn" };
    return {
      type: "callLetter",
      letter: pick(rng, [..."ABCDEGIJLMNOPQRSTUV"] as Letter[]),
    };
  }

  /**
   * What `action` should do to the scores and to how many Doubles the turn
   * has, from the scope and from `n`, never from the Double effects.
   */
  function expected(
    before: GameState,
    action: ActionInput,
    after: GameState,
    n: number,
  ) {
    const { phase, turn, round } = before;
    const gain: Record<string, number> = {};
    const roundEnded = after.events.some((e) => e.kind === "roundEnded");
    let kept = n;
    let events: boolean[] = [];
    const lose = (event: boolean[]) => {
      if (n > 0) events = event;
      kept = 0;
    };
    const on = (card: CardId, id: string) =>
      before.effects.filter((e) => e.card === card && e.on === id);

    if (action.type === "playCard" && action.card === "double") kept = n + 1;
    if (action.type === "passTurn" || action.type === "declineAfterMiss")
      lose([false]);
    if (action.type === "playerLeaves" && action.player === turn?.player)
      lose([]);
    if (action.type === "callLetter" || action.type === "choosePosition") {
      const letter =
        action.type === "callLetter"
          ? action.letter
          : letterAt(round!.word, action.position)!;
      const found = positionsOf(round!.word, letter).length;
      const me = turn!.player;
      const base =
        action.type === "callLetter"
          ? on("curse", me).length > 0
            ? 0
            : found
          : found > 1
            ? found
            : 0;
      gain[me] = base * 2 ** n;
      if (roundEnded || (found === 0 && after.phase.kind !== "afterMiss"))
        lose([]);
    }
    if (action.type === "judgeGuess") {
      const cutIn = phase.kind === "cutInGuess";
      const by = phase.kind === "cutInGuess" ? phase.player : turn!.player;
      const hidden = hiddenCount(round!.word, round!.revealed);
      const bet =
        on("all-or-nothing", by).length > 0 &&
        hidden * 2 > letterCount(round!.word);
      if (action.correct) {
        let left = 2 * hidden * (cutIn ? 1 : 2 ** n) * (bet ? 3 : 1);
        for (const { from } of on("toll", by)) {
          const taken = Math.floor(left / 2);
          gain[from] = (gain[from] ?? 0) + taken;
          left -= taken;
        }
        gain[by] = left;
        lose(cutIn ? [] : [true]);
      } else {
        if (bet) gain[by] = -player(before, by).roundPoints;
        if (!cutIn && after.phase.kind !== "afterMiss") lose([false]);
      }
    }
    return { gain, kept, events };
  }

  it("for 150 random games, with undo", () => {
    const seen = { stacked: 0, saved: 0, beside: 0, cutIn: 0, undone: 0 };
    for (let seed = 1; seed <= 150; seed++) {
      const rng = createRng(seed, "double-scores");
      const deal = (s: GameState): GameState => ({
        ...s,
        players: s.players.map((p) => ({
          ...p,
          hand: [...new Set([0, 1, 2].map(() => pick(rng, deals)))].map(
            toHeldCard,
          ),
        })),
      });
      let state = deal(
        makeState({
          settings: { ...sampleSettings, gameEnd: { kind: "endless" } },
          players: ["ana", "bruno", "carla", "davi"].map((id) =>
            makePlayer(id),
          ),
        }),
      );
      let n = 0;
      let last: [GameState, number] | null = null;
      for (let i = 0; i < 80; i++) {
        if (last && rng() < 0.08) {
          [state, n] = last;
          last = null;
          seen.undone++;
          continue;
        }
        if (state.phase.kind === "turn" && rng() < 0.2) state = deal(state);
        const action = move(state, rng);
        const next = reduce(state, { ...action, now: i * 100_000, seed: i });
        if (next === state) continue;
        const story = `game ${seed}, step ${i}: ${JSON.stringify(action)}`;
        const { gain, kept, events } = expected(state, action, next, n);
        for (const p of next.players) {
          const was = player(state, p.id);
          expect(p.score - was.score, story).toBe(gain[p.id] ?? 0);
          if (next.roundNumber === state.roundNumber)
            expect(p.roundPoints - was.roundPoints, story).toBe(
              gain[p.id] ?? 0,
            );
          expect(times(next, p.id), story).toBe(
            p.id === next.turn?.player ? 2 ** kept : 1,
          );
          expect(p.hand.length, story).toBeLessThanOrEqual(3);
        }
        expect(ended(next), story).toEqual(events);
        if (kept > 1) seen.stacked++;
        if (kept > 0 && next.phase.kind === "afterMiss") seen.saved++;
        if (kept > 0 && next.phase.kind === "cutInGuess") seen.cutIn++;
        if (kept > 0 && player(next, next.turn!.player).hand.length === 3)
          seen.beside++;
        last = [state, n];
        state = next;
        n = kept;
      }
    }
    for (const [name, count] of Object.entries(seen))
      expect(count, name).toBeGreaterThan(0);
  }, 30_000);
});

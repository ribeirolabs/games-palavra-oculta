import { describe, expect, test } from "vitest";

import {
  DEFENDED_CLASH,
  DIRECT_HIT,
  DIRECT_LENGTH,
  HIT_CLASH,
  HIT_LENGTH,
} from "../animations/anim-attack-defend.timing";
import {
  CLASH,
  FALLBACK_LENGTH,
  REVERSE_LENGTH,
  REVERSE_TURN_AT,
} from "../animations/anim-attack-redirect.timing";
import { HOME_LANDS_AT } from "../animations/anim-steal.timing";
import { discardSteps } from "../animations/anim-discard.timing";
import { FLIP_AT, HELD_LENGTH } from "../animations/anim-earn-card.timing";
import { CLOSE } from "../animations/anim-last-place.timing";
import { letterSteps } from "../animations/anim-letter.timing";
import {
  DROP,
  endedSeconds,
  LANDS_AT,
} from "../animations/anim-played-card.timing";
import { roundEndSteps } from "../animations/anim-round-end.timing";
import { shopSteps } from "../animations/anim-shop.timing";
import {
  NOTICE_OUT,
  ROLL,
  SHOP_CLOSE,
  TAP,
} from "../animations/anim-shop-skip.timing";
import { FLY_DOWN } from "../animations/anim-ban-letter.timing";
import { LANDED_AT } from "../animations/card-details.timing";
import { allCards } from "../engine/cards";
import { toHeldCard } from "../engine/hand";
import { reduce } from "../engine/reduce";
import { capTurnTime, holdTurnTimer, startTimer } from "../engine/timer";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  Letter,
  Player,
  PublicGameEvent,
  PublicTimer,
  PublicView,
} from "../engine/types";
import { hostView } from "../engine/view";
import { positionsOf } from "../engine/word";
import {
  cardWait,
  makePlayer,
  makeRound,
  makeState,
  revealWait,
  sampleSettings,
} from "../fixtures";
import { reacting } from "../fixtures/wire-reaction";
import { sceneSeconds } from "../hooks/useRevealing";
import { restore } from "../storage/history";
import {
  attackOpenSounds,
  attackWarningSounds,
  buyerSounds,
  files,
  PICK_AFTER,
  roundStartSounds,
  selfPlaySounds,
  soundsFor,
  startIn,
  ticksFor,
  turnSounds,
  wrongWordSounds,
  type Cue,
} from "./cues";

const letter = (
  positions: number[],
  points: number,
  prize = false,
): PublicGameEvent => ({
  id: 1,
  kind: "letterRevealed",
  player: "ana",
  letter: "A",
  positions,
  prize,
  points,
});
const missed: PublicGameEvent = {
  id: 1,
  kind: "letterMissed",
  player: "ana",
  letter: "Z",
};

const hear = (
  event: PublicGameEvent,
  prizePosition: number | null = null,
  reduced = false,
) => soundsFor(event, { ...hostView(makeState()), prizePosition }, reduced);

/** Without the floating-point tails of the added times. */
const rounded = (cues: Cue[]) =>
  cues.map(({ name, at, speed }) => [name, Number(at.toFixed(3)), speed]);
/** The podium's sounds for these scores. */
const podium = (scores: number[], reduced = false) =>
  rounded(
    soundsFor(
      { id: 1, kind: "podium", winners: [] },
      hostView(
        makeState({
          phase: { kind: "podium", winners: [] },
          players: scores.map((score, i) => makePlayer(`p${i}`, { score })),
        }),
      ),
      reduced,
    ),
  );
const pointsOf = (cues: Cue[]) =>
  rounded(cues)
    .filter(([name]) => name === "points-up")
    .map(([, at, speed]) => [at, speed]);

test("one copy lands, turns and scores", () => {
  expect(rounded(hear(letter([2], 1)))).toEqual([
    ["letter-right", 0.68, 1],
    ["card-turn", 1, 1],
    ["points-up", 2.34, 1],
  ]);
});

test("two copies turn in a row and the second points are higher", () => {
  expect(rounded(hear(letter([2, 5], 2)))).toEqual([
    ["letter-right", 0.68, 1],
    ["card-turn", 1, 1],
    ["points-up", 2.34, 1],
    ["card-turn", 1.3, 1],
    ["points-up", 2.64, 1.12],
  ]);
});

test("points stop rising at the fifth copy", () => {
  const speeds = pointsOf(hear(letter([0, 1, 2, 3, 4, 5], 6))).map(
    ([, speed]) => speed,
  );
  expect(speeds).toEqual([1, 1.12, 1.26, 1.5, 1.68, 1.68]);
});

test("the star tile turns and scores later", () => {
  expect(rounded(hear(letter([2, 5], 2, true), 5)).slice(3)).toEqual([
    ["card-turn", 1.34, 1],
    ["points-up", 2.67, 1.12],
  ]);
});

test("X-Ray on the star has the normal times", () => {
  expect(hear(letter([2, 5], 2), 5)).toEqual(hear(letter([2, 5], 2)));
});

test("a doubled letter scores once per copy", () => {
  expect(pointsOf(hear(letter([2, 5], 4)))).toEqual([
    [2.34, 1],
    [2.64, 1.12],
  ]);
});

test("points that don't divide evenly arrive once, with the last tile", () => {
  expect(pointsOf(hear(letter([2, 5], 3)))).toEqual([[2.64, 1]]);
});

test("a letter that scores nothing has no points sound", () => {
  expect(hear(letter([2, 5], 0)).map((cue) => cue.name)).toEqual([
    "letter-right",
    "card-turn",
    "card-turn",
  ]);
});

test("a wrong letter only thuds, as the word shakes", () => {
  expect(hear(missed)).toEqual([{ name: "letter-wrong", at: 0.75, speed: 1 }]);
});

test("reduced motion plays each different sound once, at once", () => {
  const now = (name: string) => ({ name, at: 0, speed: 1 });
  expect(hear(letter([2, 5], 2), null, true)).toEqual(
    ["letter-right", "card-turn", "points-up"].map(now),
  );
  expect(hear(letter([2, 5], 0), null, true)).toEqual(
    ["letter-right", "card-turn"].map(now),
  );
  expect(hear(missed, null, true)).toEqual([now("letter-wrong")]);
});

/** Ana to play "aeroporto": one P, two Rs, three Os. */
const game = (
  ana: Partial<Player>,
  {
    called = "AT",
    prizePosition = null,
    ...overrides
  }: Partial<GameState> & {
    called?: string;
    prizePosition?: number | null;
  } = {},
) => {
  const letters = [...called] as Letter[];
  return makeState({
    players: [makePlayer("ana", ana), makePlayer("bruno")],
    round: makeRound({
      word: "aeroporto",
      called: letters,
      revealed: letters.flatMap((l) => positionsOf("aeroporto", l)),
      prizePosition,
    }),
    // Above the effects' ids
    nextId: 100,
    ...overrides,
  });
};
const after = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 0, seed: 1 });
const call = (state: GameState, letter: Letter) =>
  hostView(after(state, { type: "callLetter", letter }));
const guess = (state: GameState) =>
  hostView(after(state, { type: "guessWord", guess: "aeroporto" }));
const kinds = (view: PublicView) => view.events.map((event) => event.kind);
/** All the sounds of the view's events. */
const allOf = (view: PublicView, reduced = false) =>
  rounded(
    view.events.flatMap((event) => soundsFor(event, view, reduced, false, 0)),
  );
const streakOf = (view: PublicView, reduced = false) =>
  allOf(view, reduced).filter(([name]) => String(name).startsWith("streak"));
const held = (...cards: CardId[]) => cards.map(toHeldCard);
const seconds = (at: number) => Number(at.toFixed(3));

test("a new diamond sounds as it lands, after the last tile", () => {
  expect(streakOf(call(game({}), "P"))).toEqual([["streak-step", 2.6, 1]]);
  expect(streakOf(call(game({}), "R"))).toEqual([["streak-step", 2.9, 1]]);
});

test("each diamond is higher than the last, up to a streak of 5", () => {
  const speeds = [1, 1.12, 1.26, 1.5, 1.68];
  for (const streakLength of [3, 4, 5])
    for (let streak = 0; streak < streakLength; streak++) {
      const settings = { ...sampleSettings, streakLength };
      expect(
        streakOf(call(game({ streak }, { settings }), "P"))[0],
        `diamond ${streak + 1} of ${streakLength}`,
      ).toEqual(["streak-step", 2.6, speeds[streak]]);
    }
});

test("a star letter's diamond lands sooner", () => {
  expect(streakOf(call(game({}, { prizePosition: 4 }), "P"))).toEqual([
    ["streak-step", 2.5, 1],
  ]);
});

test("a full streak lands its diamond, then plays its card's fanfare", () => {
  expect(streakOf(call(game({ streak: 2 }), "R"))).toEqual([
    ["streak-step", 2.9, 1.26],
    ["streak-full", 4.4, 1],
  ]);
});

test("a streak's card turns over after the fanfare", () => {
  const turns = allOf(call(game({ streak: 2 }), "R")).filter(
    ([name]) => name === "card-turn",
  );
  expect(turns).toEqual([
    ["card-turn", 1, 1],
    ["card-turn", 1.3, 1],
    ["card-turn", 5.5, 1],
  ]);
});

test("a full hand doesn't change a full streak's sounds", () => {
  const hand = held("double", "x-ray", "curse");
  const view = call(game({ streak: 2, hand }), "R");
  expect(view.events.at(-1)).toMatchObject({ waits: true });
  expect(streakOf(view)).toEqual([
    ["streak-step", 2.9, 1.26],
    ["streak-full", 4.4, 1],
  ]);
});

/** Continuar on the streak card the letter `letter` earned. */
const continued = (state: GameState, letter: Letter) => {
  const shown = after(state, { type: "callLetter", letter });
  return hostView(
    after(shown, {
      type: "resolveIncomingCard",
      pending: shown.pendingCards[0]!.id,
      discard: 0,
    }),
  );
};

test("a prize card after the streak's adds no streak sound", () => {
  const state = game({ streak: 2 }, { prizePosition: 2 });
  const view = call(state, "R");
  // The prize card is drawn after Continuar.
  expect(view.events.slice(1)).toMatchObject([{ source: "streak" }]);
  // The star's diamond, and the scene's end, come 0.1 s sooner.
  expect(streakOf(view)).toEqual([
    ["streak-step", 2.8, 1.26],
    ["streak-full", 4.3, 1],
  ]);
  const next = continued(state, "R");
  expect(next.events).toMatchObject([
    { kind: "incomingCardResolved" },
    { source: "prize" },
  ]);
  expect(streakOf(next)).toEqual([]);
});

test("a cursed letter still lands its diamond", () => {
  const curse = {
    id: 1,
    card: "curse",
    from: "bruno",
    on: "ana",
    sinceRound: 1,
    spent: false,
  } as const;
  const names = allOf(call(game({}, { effects: [curse] }), "P")).map(
    ([name]) => name,
  );
  expect(names).toEqual(["letter-right", "card-turn", "streak-step"]);
});

test("a streak carried by a guess goes on with the next diamond", () => {
  const guessed = after(game({}), { type: "guessWord", guess: "aeroporto" });
  expect(guessed.players[0]!.streak).toBe(1);
  const next = game(
    { ...guessed.players[0], streakFrozen: true },
    { roundNumber: 2 },
  );
  expect(streakOf(call(next, "P"))).toEqual([["streak-step", 2.6, 1.12]]);
});

test("X-Ray lands no diamond", () => {
  const playing = after(game({ streak: 2, hand: held("x-ray") }), {
    type: "playCard",
    player: "ana",
    card: "x-ray",
  });
  const view = hostView(
    after(playing, { type: "choosePosition", position: 4 }),
  );
  expect(kinds(view)).toContain("letterRevealed");
  expect(view.players[0]!.streak).toBe(2);
  expect(streakOf(view)).toEqual([]);
});

test("the shop has no streak sounds", () => {
  const settings = { ...sampleSettings, shop: true };
  const view = call(game({ streak: 2 }, { settings }), "P");
  expect(kinds(view)).toEqual(["letterRevealed"]);
  expect(streakOf(view)).toEqual([]);
});

test("a full streak with no card left is silent", () => {
  const view = call(game({ streak: 2 }), "P");
  const noCard = { ...view, events: view.events.slice(0, 1) };
  expect(streakOf(noCard)).toEqual([]);
});

test("the letter that ends the round lands no diamond", () => {
  const view = call(game({}, { called: "AEROT" }), "P");
  expect(kinds(view)).toEqual(["letterRevealed", "roundEnded"]);
  expect(streakOf(view)).toEqual([]);
});

test("the letter that ends the round and fills the streak plays only the fanfare", () => {
  const view = call(game({ streak: 2 }, { called: "AEROT" }), "P");
  expect(kinds(view)).toEqual(["letterRevealed", "cardEarned", "roundEnded"]);
  expect(streakOf(view)).toEqual([
    ["streak-full", seconds(letterSteps(1, false).length + 0.4), 1],
  ]);
});

const roundEndOf = (view: PublicView) => {
  const event = view.events.find((e) => e.kind === "roundEnded")!;
  return roundEndSteps({
    end: event.end,
    revealed: event.revealed.length,
    players: view.players.length,
    freeCard: (view.afterRound?.lastPlace.length ?? 0) > 0,
  });
};
/** How long the results of a guess play, before its card. */
const resultsOf = (view: PublicView) => roundEndOf(view).length;
/** The results starting at `from`: a right guess's sound, then its letters' points. Otherwise the letters' flips. */
const turnsOf = (view: PublicView, from: number) => {
  const event = view.events.find((e) => e.kind === "roundEnded")!;
  const guessed = event.end.kind === "guessed";
  const turns = event.revealed.map((_, i) => {
    const at = from + 0.3 + roundEndOf(view).turnGap * i;
    return guessed
      ? ["points-up", seconds(at + 0.38), 1]
      : ["card-turn", seconds(at), 1];
  });
  return guessed ? [["word-right", seconds(from), 1], ...turns] : turns;
};
/** After its tiles, a guess's headline, its pedestal growing, then the last-place card. */
const wonOf = (view: PublicView, from: number) => {
  const { titleAt, risen, freeCardAt } = roundEndOf(view);
  return [
    ["round-end", seconds(from + titleAt), 1],
    ["score-grow", seconds(from + risen + 0.45), 1],
    ["card-free", seconds(from + freeCardAt), 1],
  ];
};
const flipsOf = (view: PublicView, reduced = false) =>
  allOf(view, reduced).filter(([name]) => name === "card-turn");

const rightOf = (view: PublicView, reduced = false) =>
  allOf(view, reduced).filter(([name]) => name === "word-right");
/** The view with its round end changed. */
const roundEndedAs = (
  view: PublicView,
  change: (
    event: Extract<PublicGameEvent, { kind: "roundEnded" }>,
  ) => PublicGameEvent,
): PublicView => ({
  ...view,
  events: view.events.map((e) => (e.kind === "roundEnded" ? change(e) : e)),
});

test("a right guess plays its own sound as the results start, and its letters turn in silence", () => {
  // All but the A and the T
  const view = guess(game({}));
  expect(rightOf(view)).toEqual([["word-right", 0, 1]]);
  expect(flipsOf(view)).toEqual([]);
});

test("a right Cut In guess sounds like any other", () => {
  const phase = { kind: "cutInGuess", player: "bruno" } as const;
  const view = guess(game({}, { phase }));
  expect(kinds(view)).toEqual(["roundEnded"]);
  expect(allOf(view)).toEqual([...turnsOf(view, 0), ...wonOf(view, 0)]);
});

test("a right guess with no letter left to turn plays its own sound, then the headline's", () => {
  const view = roundEndedAs(guess(game({})), (e) => ({ ...e, revealed: [] }));
  expect(allOf(view)).toEqual([["word-right", 0, 1], ...wonOf(view, 0)]);
});

test("only a right guess plays the right word sound", () => {
  expect(rightOf(nobody())).toEqual([]);
  expect(rightOf(call(game({}, { called: "AEROT" }), "P"))).toEqual([]);
});

test("with reduced motion a right guess plays each of its sounds once, at once", () => {
  expect(allOf(guess(game({})), true)).toEqual([
    ["word-right", 0, 1],
    ["points-up", 0, 1],
    ["round-end", 0, 1],
    ["card-free", 0, 1],
  ]);
});

test("each letter a right guess turns shows its points on the same note", () => {
  const points = allOf(guess(game({}))).filter(
    ([name]) => name === "points-up",
  );
  expect(points.map(([, , speed]) => speed)).toEqual(Array(7).fill(1));
  expect(points.slice(0, 2)).toEqual([
    ["points-up", 0.68, 1],
    ["points-up", seconds(0.68 + 1.6 / 6), 1],
  ]);
});

test("a guess that scores nothing has no points sound, and its pedestal doesn't grow", () => {
  const view = roundEndedAs(guess(game({})), (e) =>
    e.end.kind === "guessed" ? { ...e, end: { ...e.end, points: 0 } } : e,
  );
  const won = wonOf(view, 0).filter(([name]) => name !== "score-grow");
  expect(allOf(view)).toEqual([["word-right", 0, 1], ...won]);
});

/** The last player still in guesses wrong. */
const nobody = (effects: GameState["effects"] = []) => {
  const state = game({}, { effects });
  const settings = { ...state.settings, maxWrongGuesses: 1 };
  const players = state.players.map((p) =>
    p.id === "ana" ? p : { ...p, out: true },
  );
  return hostView(
    after(
      { ...state, settings, players },
      { type: "guessWord", guess: "aeroportu" },
    ),
  );
};

test("a round nobody got turns its letters fast", () => {
  const view = nobody();
  expect(kinds(view)).toEqual(["roundEnded"]);
  // Nobody scores: no points either.
  expect(allOf(view)).toEqual(flipsOf(view));
  expect(flipsOf(view)).toHaveLength(7);
  expect(flipsOf(view).slice(0, 2)).toEqual([
    ["card-turn", 0.3, 1],
    ["card-turn", 0.44, 1],
  ]);
  expect(flipsOf(view, true)).toEqual([["card-turn", 0, 1]]);
});

test("the round end's letters wait for a lost All or Nothing", () => {
  const view = nobody([
    {
      id: 1,
      card: "all-or-nothing",
      from: "ana",
      on: "ana",
      sinceRound: 1,
      spent: false,
      slot: 0,
    },
  ]);
  expect(kinds(view)).toEqual(["allOrNothingEnded", "roundEnded"]);
  const ended = view.events.find((e) => e.kind === "allOrNothingEnded")!;
  expect(flipsOf(view)).toEqual(
    turnsOf(view, endedSeconds(ended, view.events)),
  );
});

test("a word completed by its last letter turns only that letter", () => {
  const view = call(game({}, { called: "AEROT" }), "P");
  expect(flipsOf(view)).toEqual([["card-turn", 1, 1]]);
});

const only = (view: PublicView, names: string[], reduced = false) =>
  allOf(view, reduced).filter(([name]) => names.includes(String(name)));
/** Its headline, the pedestals passing, and the last-place card. */
const endOf = (view: PublicView, reduced = false) =>
  only(
    view,
    ["round-end", "score-grow", "turn-slide", "turn-change", "card-free"],
    reduced,
  );
/** Ana's two Rs complete the word and take her from 10 to 12. Bruno has `bruno`. */
const completed = (bruno: number, ana: Partial<Player> = {}) => {
  const state = game({ score: 10, ...ana }, { called: "AEPOT" });
  const players = state.players.map((p) =>
    p.id === "bruno" ? { ...p, score: bruno } : p,
  );
  return call({ ...state, players }, "R");
};

test("a completed word's headline sounds after its letter", () => {
  const view = completed(5);
  const before = letterSteps(2, false).length;
  expect(kinds(view)).toEqual(["letterRevealed", "roundEnded"]);
  // Nobody guessed: no pedestal grows, and nobody is overtaken.
  expect(endOf(view)).toEqual([
    ["round-end", seconds(before + 0.8), 1],
    ["card-free", seconds(before + roundEndOf(view).freeCardAt), 1],
  ]);
});

test("overtaking at the round end slides, then lands, before the last-place card", () => {
  const view = completed(11, { streak: 2 });
  expect(kinds(view)).toEqual(["letterRevealed", "cardEarned", "roundEnded"]);
  const { titleAt, risen, freeCardAt } = roundEndOf(view);
  const before = letterSteps(2, false).length + HELD_LENGTH;
  expect(endOf(view).map(([name]) => name)).toEqual([
    "round-end",
    "turn-slide",
    "turn-change",
    "card-free",
  ]);
  const [end, slide, pop, card] = endOf(view).map(([, at]) => Number(at));
  expect(slide! - end!).toBeCloseTo(risen + 0.8 - titleAt);
  expect(pop! - slide!).toBeCloseTo(0.55);
  expect(card! - end!).toBeCloseTo(freeCardAt - titleAt);
  expect(end).toBeGreaterThanOrEqual(before);
  expect(card).toBeGreaterThan(pop!);
});

test("a tie that keeps the order, or a guess, moves no pedestal", () => {
  const slides = (view: PublicView) =>
    only(view, ["turn-slide", "turn-change"]);
  // Ana comes first, so she is drawn ahead of Bruno before and after.
  expect(slides(completed(10))).toEqual([]);
  expect(slides(guess(game({ score: 0 })))).toEqual([]);
});

test("a guess that Tolls took whole grows no pedestal", () => {
  const view = roundEndedAs(guess(game({})), (e) =>
    e.end.kind === "guessed"
      ? {
          ...e,
          end: {
            ...e.end,
            tolls: [{ player: "bruno", points: e.end.points! }],
          },
        }
      : e,
  );
  const names = endOf(view).map(([name]) => name);
  expect(names).toContain("round-end");
  expect(names).not.toContain("score-grow");
});

test("the last-place card sounds once for tied players, and not without one", () => {
  const view = guess(game({}));
  const withLast = (...lastPlace: string[]) =>
    only({ ...view, afterRound: { lastPlace, podium: false } }, ["card-free"]);
  expect(withLast("ana", "bruno")).toHaveLength(1);
  expect(withLast()).toEqual([]);
});

test("a round nobody won has no headline sound, but its last-place card does", () => {
  const view = nobody();
  const card = {
    ...view,
    afterRound: { lastPlace: ["bruno"], podium: false },
  };
  expect(endOf(card)).toEqual([
    ["card-free", seconds(roundEndOf(card).freeCardAt), 1],
  ]);
});

test("the round that ends the game has its headline sound too", () => {
  const view = guess(game({}, { roundNumber: 5 }));
  expect(view.afterRound).toEqual({ lastPlace: [], podium: true });
  expect(endOf(view).map(([name]) => name)).toEqual([
    "round-end",
    "score-grow",
  ]);
});

test("with reduced motion no pedestal grows or moves, so neither sounds", () => {
  const now = [
    ["round-end", 0, 1],
    ["card-free", 0, 1],
  ];
  expect(endOf(guess(game({})), true)).toEqual(now);
  expect(endOf(completed(11), true)).toEqual(now);
});

test("a prize card turns over after its letter, with a full hand too", () => {
  for (const hand of [held(), held("double", "x-ray", "curse")]) {
    const view = call(game({ hand }, { prizePosition: 4 }), "P");
    expect(kinds(view)).toEqual(["letterRevealed", "cardEarned"]);
    expect(flipsOf(view).slice(1)).toEqual([
      ["card-turn", seconds(letterSteps(1, true).length + FLIP_AT), 1],
    ]);
  }
});

test("a prize card after the streak's turns over after its flight to the hand", () => {
  const view = continued(game({ streak: 2 }, { prizePosition: 2 }), "R");
  expect(flipsOf(view)).toEqual([
    ["card-turn", seconds(discardSteps(0).length + FLIP_AT), 1],
  ]);
});

test("a right guess that fills the streak plays the fanfare after the results", () => {
  const view = guess(game({ streak: 2 }));
  expect(kinds(view)).toEqual(["roundEnded", "cardEarned"]);
  expect(allOf(view)).toEqual([
    ...turnsOf(view, 0),
    ...wonOf(view, 0),
    ["streak-full", seconds(resultsOf(view) + 0.4), 1],
    ["card-turn", seconds(resultsOf(view) + 1.3), 1],
  ]);
});

test("a Double that scores on the guess comes before the results too", () => {
  const double = {
    id: 1,
    card: "double",
    from: "ana",
    on: "ana",
    sinceRound: 1,
    spent: false,
    slot: 0,
  } as const;
  const view = guess(game({ streak: 2 }, { effects: [double] }));
  expect(kinds(view)).toEqual(["doubleEnded", "roundEnded", "cardEarned"]);
  const ended = view.events.find((e) => e.kind === "doubleEnded")!;
  const doubleSeconds = endedSeconds(ended, view.events);
  const before = doubleSeconds + resultsOf(view);
  expect(allOf(view)).toEqual([
    ...turnsOf(view, doubleSeconds),
    ...wonOf(view, doubleSeconds),
    ["streak-full", seconds(before + 0.4), 1],
    ["card-turn", seconds(before + 1.3), 1],
  ]);
});

test("a wrong letter has no streak sounds", () => {
  expect(streakOf(call(game({ streak: 2 }), "Z"))).toEqual([]);
});

const faceUp = { faceDown: false, card: "x-ray", roundsLeft: null } as const;
const faceDown = { faceDown: true } as const;
type Earned = Extract<PublicGameEvent, { kind: "cardEarned" }>;
const earned = (source: Earned["source"], card: Earned["card"]): Earned => ({
  id: 1,
  kind: "cardEarned",
  player: "ana",
  card,
  source,
  waits: false,
});
const turn = (at: number): Cue => ({ name: "card-turn", at, speed: 1 });
const arrive = (at: number): Cue => ({ name: "card-arrive", at, speed: 1 });

test("a prize or lone last-place card arrives, then turns over", () => {
  for (const source of ["prize", "lastPlace"] as const) {
    expect(hear(earned(source, faceUp)), source).toEqual([
      arrive(0.45),
      turn(FLIP_AT),
    ]);
    expect(hear(earned(source, faceUp), null, true), source).toEqual([
      arrive(0),
    ]);
  }
});

const arrivalsOf = (view: PublicView, reduced = false) =>
  only(view, ["card-arrive"], reduced);

test("a prize card arrives after its letter, with a full hand too", () => {
  for (const hand of [held(), held("double", "x-ray", "curse")]) {
    const view = call(game({ hand }, { prizePosition: 4 }), "P");
    expect(arrivalsOf(view)).toEqual([
      ["card-arrive", seconds(letterSteps(1, true).length + 0.45), 1],
    ]);
    expect(arrivalsOf(view, true)).toEqual([["card-arrive", 0, 1]]);
  }
});

test("the prize card arrives after Continuar on the streak's, not before", () => {
  const state = game({ streak: 2 }, { prizePosition: 2 });
  expect(arrivalsOf(call(state, "R"))).toEqual([]);
  expect(arrivalsOf(continued(state, "R"))).toEqual([
    ["card-arrive", seconds(discardSteps(0).length + 0.45), 1],
  ]);
});

test("the last-place cards arrive once, however many", () => {
  const full = held("double", "x-ray", "curse");
  for (const last of [
    [makePlayer("ana")],
    [makePlayer("ana"), makePlayer("bruno")],
    [makePlayer("ana", { hand: full }), makePlayer("bruno")],
  ]) {
    const ended = makeState({
      phase: { kind: "roundEnd", end: { kind: "completed" } },
      turn: null,
      players: [
        ...last,
        makePlayer("carla", { score: 5 }),
        makePlayer("dora", { score: 9 }),
      ],
    });
    const view = hostView(after(ended, { type: "nextRound" }));
    expect(kinds(view)).toEqual([
      ...last.map(() => "cardEarned"),
      "lastPlaceShown",
    ]);
    expect(allOf(view)).toEqual([["card-arrive", 0.45, 1]]);
    expect(allOf(view, true)).toEqual([["card-arrive", 0, 1]]);
  }
});

test("the only last-place card arrives in its own scene when it goes to a full hand", () => {
  const ended = makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    players: [
      makePlayer("ana", { hand: held("double", "x-ray", "curse") }),
      makePlayer("dora", { score: 9 }),
    ],
  });
  const view = hostView(after(ended, { type: "nextRound" }));
  expect(kinds(view)).toEqual(["cardEarned"]);
  expect(arrivalsOf(view)).toEqual([["card-arrive", 0.45, 1]]);
});

test("a captured card doesn't arrive, nor a streak's", () => {
  for (const source of ["capture", "streak"] as const)
    expect(
      hear(earned(source, faceUp)).map((cue) => cue.name),
      source,
    ).not.toContain("card-arrive");
});

test("cards that don't turn in their own scene are silent", () => {
  for (const source of ["start", "shop"] as const)
    expect(hear(earned(source, faceUp)), source).toEqual([]);
  const view = { ...hostView(makeState()), lastPlaceCards: [] };
  expect(soundsFor(earned("lastPlace", faceUp), view, false)).toEqual([]);
});

test("a face-down defense arrives like any card, but never turns", () => {
  expect(hear(earned("lastPlace", faceDown))).toEqual([arrive(0.45)]);
  const streak = hear(earned("streak", faceDown));
  expect(streak.map((cue) => cue.name)).toEqual(["streak-full"]);
});

test("a bought card arrives as it comes forward, then turns over, but not a defense", () => {
  const bought = (
    discardedIndex: number | null,
    card: Earned["card"],
    reduced = false,
  ) => {
    const event: PublicGameEvent = {
      id: 1,
      kind: "shopBought",
      player: "ana",
      option: "common",
      discarded: null,
      discardedIndex,
    };
    const events = [event, { ...earned("shop", card), id: 2 }];
    const view = { ...hostView(makeState()), events };
    return allOf(view, reduced);
  };
  const { m, flipAt } = shopSteps(false, 1, false);
  const sounds = (later: number) => [
    ["card-arrive", seconds(m + later), 1],
    ["card-turn", seconds(flipAt + later), 1],
  ];
  expect(bought(null, faceUp)).toEqual(sounds(0));
  // The discard leaves first.
  expect(bought(0, faceUp)).toEqual(sounds(0.8));
  expect(bought(null, faceDown)).toEqual([["card-arrive", seconds(m), 1]]);
  for (const card of [faceUp, faceDown])
    expect(bought(null, card, true)).toEqual([["card-arrive", 0, 1]]);
});

test("a Reverse turns just after the clash, and a Deflect doesn't", () => {
  const redirected = (defense: "reverse" | "deflect"): PublicGameEvent => ({
    id: 1,
    kind: "attackRedirected",
    attack: { card: "curse", from: "bruno", target: "ana", chain: [] },
    defense,
  });
  expect(REVERSE_TURN_AT).toBeGreaterThan(CLASH);
  const back = (at: number): Cue => ({ name: "defense-return", at, speed: 1 });
  expect(hear(redirected("reverse"))).toEqual([
    back(CLASH),
    turn(REVERSE_TURN_AT),
  ]);
  expect(hear(redirected("reverse"), null, true)).toEqual([back(0)]);
  expect(hear(redirected("deflect"))).toEqual([back(CLASH)]);
});

test("reduced motion plays a full streak at once, at its diamond's speed", () => {
  expect(allOf(call(game({ streak: 2 }), "R"), true)).toEqual([
    ["letter-right", 0, 1],
    ["card-turn", 0, 1],
    ["points-up", 0, 1],
    ["streak-step", 0, 1.26],
    ["streak-full", 0, 1],
  ]);
  expect(allOf(guess(game({ streak: 2 })), true)).toEqual([
    ["word-right", 0, 1],
    ["points-up", 0, 1],
    ["round-end", 0, 1],
    ["card-free", 0, 1],
    ["streak-full", 0, 1],
  ]);
});

test("other events are silent", () => {
  expect(
    hear({ id: 1, kind: "doubleEnded", player: "ana", scored: false }),
  ).toEqual([]);
});

/** Ana to play in a round of three, with a full turn timer. */
const round3 = (
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
  others: Partial<Player> = {},
) =>
  startTimer(
    game(ana, {
      players: [
        makePlayer("ana", ana),
        makePlayer("bruno", others),
        makePlayer("carla", others),
      ],
      ...overrides,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    0,
  );
const effect = (card: CardId, on: string, slot?: number): ActiveEffect => ({
  id: 1,
  card,
  from: on,
  on,
  sinceRound: 1,
  spent: false,
  slot,
});
/** The turn's sounds between two states. */
const passing = (before: GameState, next: GameState, reduced = false) =>
  rounded(turnSounds(hostView(before), hostView(next), reduced));
const turnTo = (start: number) => [
  ["turn-slide", seconds(start), 1],
  ["turn-change", seconds(start + 0.55), 1],
];
const wrong: ActionInput = { type: "callLetter", letter: "Z" };
/** The host passes once the time is up. */
const pass = (state: GameState) =>
  reduce(state, { type: "passTurn", now: 60_000, seed: 1 });
/** Undoes `next` back to `before`. */
const undone = (before: GameState, next: GameState) =>
  restore({ state: before, at: 0 }, next, 0);

test("the turn passes after a wrong letter, once the word has said no", () => {
  const before = round3();
  const next = after(before, wrong);
  expect(next.turn).toEqual({ player: "bruno" });
  expect(passing(before, next)).toEqual(turnTo(1.2));
});

test("a waiting Double drops before the turn passes", () => {
  const before = round3({}, { effects: [effect("double", "ana", 0)] });
  const next = after(before, wrong);
  expect(next.turn).toEqual({ player: "bruno" });
  expect(passing(before, next)).toEqual(turnTo(1.2 + DROP));
});

const guessWrong: ActionInput = { type: "guessWord", guess: "avião" };
const judgeWrong: ActionInput = { type: "judgeGuess", correct: false };

test("the turn passes after a wrong word's wait, or a longer bet's end", () => {
  const before = round3();
  expect(passing(before, after(before, guessWrong))).toEqual(turnTo(0.6));

  const doubled = round3({}, { effects: [effect("double", "ana", 0)] });
  expect(passing(doubled, after(doubled, guessWrong))).toEqual(turnTo(0.6));

  const bet = round3({}, { effects: [effect("all-or-nothing", "ana", 0)] });
  const next = after(bet, guessWrong);
  const { events } = hostView(next);
  const ended = events.find((e) => e.kind === "allOrNothingEnded")!;
  expect(passing(bet, next)).toEqual(turnTo(endedSeconds(ended, events)));
});

describe("a wrong word guess", () => {
  const heard = (before: GameState, next: GameState) =>
    rounded(wrongWordSounds(hostView(before), hostView(next)));
  const once = [["word-wrong", 0, 1]];

  test("sounds once, at once, typed or judged", () => {
    const before = round3();
    for (const miss of [guessWrong, judgeWrong])
      expect(heard(before, after(before, miss))).toEqual(once);
  });

  test("sounds on a Cut In miss, with no turn change", () => {
    const before = round3(
      {},
      { phase: { kind: "cutInGuess", player: "carla" } },
    );
    const next = after(before, judgeWrong);
    expect(next.players[2]!.wrongGuesses).toBe(1);
    expect(heard(before, next)).toEqual(once);
    expect(passing(before, next)).toEqual([]);
  });

  test("sounds when it puts the player out, ends the round, or Extra Life saves them", () => {
    const last = { wrongGuesses: 1 };
    const out = round3(last);
    expect(after(out, guessWrong).players[0]!.out).toBe(true);
    expect(heard(out, after(out, guessWrong))).toEqual(once);

    const alone = round3(last, {}, { out: true });
    const over = after(alone, guessWrong);
    expect(over.phase.kind).toBe("roundEnd");
    expect(heard(alone, over)).toEqual(once);
    expect(passing(alone, over)).toEqual([]);

    const saved = round3(last, { effects: [effect("extra-life", "ana")] });
    expect(after(saved, guessWrong).players[0]!.out).toBe(false);
    expect(heard(saved, after(saved, guessWrong))).toEqual(once);
  });

  test("sounds on a missed bet", () => {
    const bet = round3({}, { effects: [effect("all-or-nothing", "ana", 0)] });
    expect(heard(bet, after(bet, guessWrong))).toEqual(once);
  });

  test("sounds as it opens the pause after a miss, not as the pause ends", () => {
    const before = round3({ hand: held("second-chance") });
    const paused = after(before, guessWrong);
    expect(paused.phase.kind).toBe("afterMiss");
    expect(heard(before, paused)).toEqual(once);
    expect(passing(before, paused)).toEqual([]);
    const next = after(paused, { type: "declineAfterMiss" });
    expect(heard(paused, next)).toEqual([]);
    expect(passing(paused, next)).toEqual(turnTo(0));
  });

  test("is the only thing that makes the sound", () => {
    const before = round3({ wrongGuesses: 1 });
    const right = after(before, { type: "guessWord", guess: "aeroporto" });
    for (const next of [right, after(before, wrong), pass(before)])
      expect(heard(before, next)).toEqual([]);

    const cards = after(right, { type: "nextRound" });
    const round = after(cards, { type: "closeLastPlaceCards" });
    expect(round.roundNumber).toBe(before.roundNumber + 1);
    expect(heard(right, cards)).toEqual([]);
    expect(heard(cards, round)).toEqual([]);
    // It brings the old count back.
    expect(heard(round, undone(cards, round))).toEqual([]);
    expect(heard(round, undone(right, round))).toEqual([]);
  });

  test("undone is silent, and so is undoing a leave", () => {
    const before = round3();
    const next = after(before, guessWrong);
    expect(heard(next, undone(before, next))).toEqual([]);
    const left = after(next, { type: "playerLeaves", player: "ana" });
    expect(left.players).toHaveLength(2);
    expect(heard(next, left)).toEqual([]);
    expect(heard(left, undone(next, left))).toEqual([]);
  });
});

describe("a card played from a hand", () => {
  /** What the change plays, apart from the turn passing. */
  const heard = (
    before: GameState,
    next: GameState,
    reduced = false,
    fromDetails = false,
  ) => {
    const view = hostView(next);
    return [
      ...rounded(
        view.events.flatMap((e) => soundsFor(e, view, reduced, fromDetails)),
      ),
      ...rounded(selfPlaySounds(hostView(before), view, reduced)),
    ];
  };
  const once = [["card-play", 0, 1]];
  const boosted = [
    ["card-play", 0, 1],
    ["boost", LANDS_AT, 1],
  ];
  const boosts = ["double", "all-or-nothing"] as const;
  const helpers: CardId[] = ["second-chance", "extra-life"];
  const ids = allCards()
    .filter((c) => c.timing !== "defense" && c.id !== "cut-in")
    .map((c) => c.id)
    .filter((id) => !helpers.includes(id));
  /** The state before the card is played, and after. */
  const played = (card: CardId): [GameState, GameState] => {
    // All or Nothing needs a point of this round to bet.
    const start = round3(
      { hand: held(card), roundPoints: 1 },
      {},
      { hand: held("block") },
    );
    const before = card === "second-chance" ? after(start, wrong) : start;
    return [before, after(before, { type: "playCard", player: "ana", card })];
  };
  const choices: Partial<Record<CardId, ActionInput>> = {
    "x-ray": { type: "choosePosition", position: 1 },
    "banned-letter": { type: "chooseLetter", letter: "Z" },
    "card-steal": { type: "chooseTarget", target: "bruno" },
    block: { type: "chooseTarget", target: "bruno" },
    curse: { type: "chooseTarget", target: "bruno" },
    toll: { type: "chooseTarget", target: "bruno" },
    pressure: { type: "chooseTarget", target: "bruno" },
  };
  const names = (cues: ReturnType<typeof heard>) => cues.map(([name]) => name);

  test.each(ids.filter((id) => !(boosts as readonly CardId[]).includes(id)))(
    "%s sounds once, at once, and its undo is silent",
    (card) => {
      const [before, next] = played(card);
      expect(next.players[0]!.hand).toEqual([]);
      // A Remove card's letters have their own sounds, tested below.
      const plays = (reduced?: boolean) =>
        heard(before, next, reduced).filter(([name]) => name === "card-play");
      expect(plays()).toEqual(once);
      expect(plays(true)).toEqual(once);
      expect(heard(next, undone(before, next))).toEqual([]);
      // The menu empties the events, and nothing sounds again.
      const menu = after(next, {
        type: "setPause",
        reason: "menu",
        paused: true,
      });
      expect(heard(next, menu)).toEqual([]);
    },
  );

  test.each(boosts)(
    "%s boosts as its icon reaches the word's value, and its undo is silent",
    (card) => {
      const [before, next] = played(card);
      expect(next.players[0]!.hand).toEqual([]);
      expect(heard(before, next)).toEqual(boosted);
      expect(heard(before, next, true)).toEqual([
        ["card-play", 0, 1],
        ["boost", 0, 1],
      ]);
      expect(heard(next, undone(before, next))).toEqual([]);
      const menu = after(next, {
        type: "setPause",
        reason: "menu",
        paused: true,
      });
      expect(heard(next, menu)).toEqual([]);
    },
  );

  test.each(boosts)(
    "%s from its details boosts once the big card lands",
    (card) => {
      const [before, next] = played(card);
      expect(heard(before, next, false, true)).toEqual([
        ["card-play", 0, 1],
        ["boost", seconds(LANDED_AT + LANDS_AT), 1],
      ]);
      expect(heard(before, next, true, true)).toEqual([
        ["card-play", 0, 1],
        ["boost", 0, 1],
      ]);
    },
  );

  test("a boost that pays off or is lost makes no boost", () => {
    const won = guess(
      game({ streak: 2 }, { effects: [effect("double", "ana", 0)] }),
    );
    const lost = nobody([effect("all-or-nothing", "ana", 0)]);
    expect(kinds(won)).toContain("doubleEnded");
    expect(kinds(lost)).toContain("allOrNothingEnded");
    for (const view of [won, lost])
      expect(names(allOf(view))).not.toContain("boost");
  });

  const helped = [
    ["card-play", 0, 1],
    ["card-help", 0.5, 1],
  ];
  const atOnce = [
    ["card-play", 0, 1],
    ["card-help", 0, 1],
  ];
  const use = (state: GameState, card: CardId, now = 0) =>
    reduce(state, { type: "playCard", player: "ana", card, now, seed: 1 });

  test.each(helpers)(
    "%s helps as it lands, at once with reduced motion, and its undo is silent",
    (card) => {
      const [before, next] = played(card);
      expect(next.players[0]!.hand).toEqual([]);
      expect(heard(before, next)).toEqual(helped);
      expect(heard(before, next, true)).toEqual(atOnce);
      expect(heard(next, undone(before, next))).toEqual([]);
      const menu = after(next, {
        type: "setPause",
        reason: "menu",
        paused: true,
      });
      expect(heard(next, menu)).toEqual([]);
    },
  );

  test("Second Chance helps after a wrong word, with a Double, and when the host plays it at zero", () => {
    const missedWord = after(
      round3({ hand: held("second-chance") }),
      guessWrong,
    );
    expect(missedWord.phase.kind).toBe("afterMiss");
    expect(heard(missedWord, use(missedWord, "second-chance"))).toEqual(helped);

    const doubled = after(round3({ hand: held("double", "second-chance") }), {
      type: "playCard",
      player: "ana",
      card: "double",
    });
    const missed = after(doubled, wrong);
    expect(missed.phase.kind).toBe("afterMiss");
    expect(heard(missed, use(missed, "second-chance"))).toEqual(helped);

    const [missedLetter] = played("second-chance");
    // Long after the pause reached zero, waiting for the host.
    const late = use(missedLetter, "second-chance", 60_000);
    expect(late.phase.kind).toBe("turn");
    expect(heard(missedLetter, late)).toEqual(helped);
  });

  test("Not using Second Chance is silent", () => {
    const [missed] = played("second-chance");
    expect(heard(missed, after(missed, { type: "declineAfterMiss" }))).toEqual(
      [],
    );
  });

  test("a second Extra Life helps too, and one played from its details", () => {
    const [, one] = played("extra-life");
    const again: GameState = {
      ...one,
      players: one.players.map((p) =>
        p.id === "ana" ? { ...p, hand: held("extra-life") } : p,
      ),
    };
    const two = use(again, "extra-life");
    const limit = (state: GameState) =>
      hostView(state).players[0]!.maxWrongGuesses;
    expect(limit(two)).toBe(limit(one) + 1);
    expect(heard(again, two)).toEqual(helped);

    const start = round3({ hand: held("block", "extra-life") });
    const open = after(start, {
      type: "openCardDetails",
      details: { owner: "ana", index: 1 },
    });
    expect(open.cardDetails).not.toBeNull();
    const closed = after(open, { type: "closeCardDetails" });
    const fromDetails = use(closed, "extra-life");
    expect(fromDetails.players[0]!.hand).toEqual(held("block"));
    expect(heard(closed, fromDetails)).toEqual(helped);
  });

  test("doesn't sound again when its choice is made", () => {
    const choosing = ids.filter((id) =>
      played(id)[1].phase.kind.startsWith("choosing"),
    );
    expect(Object.keys(choices).sort()).toEqual([...choosing].sort());
    for (const card of choosing) {
      const [, next] = played(card);
      const chosen = after(next, choices[card]!);
      expect(chosen).not.toBe(next);
      expect(names(heard(next, chosen))).not.toContain("card-play");
    }
  });

  test("sounds for a second Double, and for Pressure on another player's turn", () => {
    const [, one] = played("double");
    const again: GameState = {
      ...one,
      players: one.players.map((p) =>
        p.id === "ana" ? { ...p, hand: held("double") } : p,
      ),
    };
    const two = after(again, {
      type: "playCard",
      player: "ana",
      card: "double",
    });
    expect(heard(again, two)).toEqual(boosted);
    expect(heard(again, two, false, true)).toEqual([
      ["card-play", 0, 1],
      ["boost", seconds(LANDED_AT + LANDS_AT), 1],
    ]);

    const turn = round3({}, {}, { hand: held("pressure") });
    const pressed = after(turn, {
      type: "playCard",
      player: "bruno",
      card: "pressure",
    });
    expect(pressed.phase.kind).toBe("choosingTarget");
    expect(heard(turn, pressed)).toEqual(once);
  });

  test("undoing a later letter is silent", () => {
    for (const card of ["extra-life", "second-chance", "double"] as const) {
      const [, next] = played(card);
      const letter = after(next, { type: "callLetter", letter: "R" });
      expect(heard(letter, undone(next, letter))).toEqual([]);
    }
  });

  test("Cut In and a defense have their own sounds, so neither makes it", () => {
    const turn = round3({}, {}, { hand: held("cut-in") });
    const cutIn = after(turn, {
      type: "playCard",
      player: "bruno",
      card: "cut-in",
    });
    expect(cutIn.phase.kind).toBe("cutInGuess");
    expect(heard(turn, cutIn)).toEqual([]);

    for (const card of ["shield", "capture", "reverse", "deflect"] as const) {
      const start = round3({ hand: held("block") }, {}, { hand: held(card) });
      const attack = [
        { type: "playCard", player: "ana", card: "block" },
        { type: "chooseTarget", target: "bruno" },
      ] satisfies ActionInput[];
      const reaction = attack.reduce(after, start);
      expect(reaction.phase.kind).toBe("reaction");
      const defended = after(reaction, { type: "playDefense", card });
      expect(defended).not.toBe(reaction);
      expect(names(heard(reaction, defended))).not.toContain("card-play");
    }
  });
});

describe("letters removed by a card", () => {
  const outside = "BCDFGHIJKLMNQSUVWXYZ";
  /** Ana plays the card, with only `left` of the letters outside "aeroporto" still free. */
  const removing = (card: CardId, left = outside) => {
    const before = round3({ hand: held(card) });
    const used = [...outside].filter((l) => !left.includes(l)) as Letter[];
    const start: GameState = {
      ...before,
      round: { ...before.round!, called: [...before.round!.called, ...used] },
    };
    const next = after(start, { type: "playCard", player: "ana", card });
    return [start, next] as const;
  };
  const heard = (next: GameState, reduced = false) =>
    allOf(hostView(next), reduced);

  test("one letter goes out as its card lands", () => {
    const [, next] = removing("remove-1-letter");
    expect(heard(next)).toEqual([
      ["card-play", 0, 1],
      ["letter-out", 1.25, 1],
    ]);
  });

  test("three cards spread, then each letter goes out a step higher", () => {
    const [, next] = removing("remove-3-letters");
    expect(heard(next)).toEqual([
      ["card-play", 0, 1],
      ["card-spread", 0.55, 1],
      ["letter-out", 1.4, 1],
      ["letter-out", 1.55, 1.12],
      ["letter-out", 1.7, 1.26],
    ]);
  });

  test("with fewer letters left, only those go out, and one doesn't spread", () => {
    const [, two] = removing("remove-3-letters", "CV");
    expect(heard(two)).toEqual([
      ["card-play", 0, 1],
      ["card-spread", 0.55, 1],
      ["letter-out", 1.4, 1],
      ["letter-out", 1.55, 1.12],
    ]);
    const [, one] = removing("remove-3-letters", "V");
    expect(heard(one)).toEqual([
      ["card-play", 0, 1],
      ["letter-out", 1.25, 1],
    ]);
  });

  test("reduced motion: the letters go out once, at once, with no spread", () => {
    const [, next] = removing("remove-3-letters");
    expect(heard(next, true)).toEqual([
      ["card-play", 0, 1],
      ["letter-out", 0, 1],
    ]);
  });

  test("undone is silent", () => {
    for (const card of ["remove-1-letter", "remove-3-letters"] as const) {
      const [start, next] = removing(card);
      expect(heard(undone(start, next))).toEqual([]);
    }
  });
});

describe("a letter banned by a card", () => {
  /** Ana plays the Ban card, then picks Z. */
  const banning = () => {
    const played = after(round3({ hand: held("banned-letter") }), {
      type: "playCard",
      player: "ana",
      card: "banned-letter",
    });
    return [
      played,
      after(played, { type: "chooseLetter", letter: "Z" }),
    ] as const;
  };

  test("the letter is banned as the card lands on it", () => {
    const [played, next] = banning();
    expect(allOf(hostView(played))).toEqual([["card-play", 0, 1]]);
    expect(kinds(hostView(next))).toEqual(["letterBanned"]);
    expect(allOf(hostView(next))).toEqual([["letter-ban", FLY_DOWN, 1]]);
  });

  test("reduced motion: at once", () => {
    const [, next] = banning();
    expect(allOf(hostView(next), true)).toEqual([["letter-ban", 0, 1]]);
  });

  test("undone is silent", () => {
    const [played, next] = banning();
    expect(allOf(hostView(undone(played, next)))).toEqual([]);
  });
});

test("the turn passes at once when the host passes it", () => {
  const before = round3();
  const next = pass(before);
  expect(next.turn).toEqual({ player: "bruno" });
  expect(passing(before, next)).toEqual(turnTo(0));
});

test("the turn passes after the pause after a miss, not before it", () => {
  const before = round3({ hand: held("second-chance") });
  const missedIt = after(before, wrong);
  expect(missedIt.phase.kind).toBe("afterMiss");
  expect(passing(before, missedIt)).toEqual([]);
  const next = after(missedIt, { type: "declineAfterMiss" });
  expect(next.turn).toEqual({ player: "bruno" });
  expect(passing(missedIt, next)).toEqual(turnTo(0));

  const kept = after(missedIt, {
    type: "playCard",
    player: "ana",
    card: "second-chance",
  });
  expect(kept.phase.kind).toBe("turn");
  expect(passing(missedIt, kept)).toEqual([]);
});

test("a blocked player adds no turn sound", () => {
  const before = round3({}, { effects: [effect("block", "bruno")] });
  const next = pass(before);
  expect(next.turn).toEqual({ player: "carla" });
  expect(passing(before, next)).toEqual(turnTo(0));
});

test("the plate falls without sliding when the turn's player leaves", () => {
  const leave = (player: string): ActionInput => ({
    type: "playerLeaves",
    player,
  });
  const falls = [["turn-change", 0.4, 1]];
  for (const effects of [
    [],
    [effect("double", "ana", 0)],
    [effect("block", "bruno")],
  ]) {
    const before = round3({}, { effects });
    const next = after(before, leave("ana"));
    expect(next.players).toHaveLength(2);
    expect(passing(before, next)).toEqual(falls);
    expect(passing(next, undone(before, next))).toEqual([]);
  }
  const before = round3();
  expect(passing(before, after(before, leave("bruno")))).toEqual([]);
});

test("a turn that stays with the same player is silent", () => {
  const before = round3();
  expect(
    passing(before, after(before, { type: "callLetter", letter: "P" })),
  ).toEqual([]);

  const alone = round3({}, {}, { out: true });
  const again = after(alone, wrong);
  expect(again.turn).toEqual({ player: "ana" });
  expect(Number(again.turnTimer!.id)).toBeGreaterThan(
    Number(alone.turnTimer!.id),
  );
  expect(passing(alone, again)).toEqual([]);

  const capped = capTurnTime(before, 10_000, 0);
  expect(capped.turnTimer!.durationMs).not.toBe(before.turnTimer!.durationMs);
  expect(passing(before, capped)).toEqual([]);
});

test("undoing a turn change is silent", () => {
  const before = round3();
  for (const next of [after(before, wrong), pass(before)]) {
    const back = undone(before, next);
    expect(back.turn).toEqual({ player: "ana" });
    expect(passing(next, back)).toEqual([]);
  }
});

test("a round's end and the next round have no turn sound", () => {
  const before = round3();
  const ended = after(before, { type: "guessWord", guess: "aeroporto" });
  expect(ended.phase.kind).toBe("roundEnd");
  expect(passing(before, ended)).toEqual([]);
  // The last-place cards show first.
  const cards = after(ended, { type: "nextRound" });
  expect(passing(ended, cards)).toEqual([]);
  const next = after(cards, { type: "closeLastPlaceCards" });
  expect(next.roundNumber).toBe(before.roundNumber + 1);
  expect(next.turn).not.toBeNull();
  expect(next.turnTimer).not.toBeNull();
  expect(passing(cards, next)).toEqual([]);
});

test("reduced motion only lands the turn, at once", () => {
  const before = round3();
  const lands = [["turn-change", 0, 1]];
  expect(passing(before, after(before, wrong), true)).toEqual(lands);
  expect(passing(before, pass(before), true)).toEqual(lands);
});

/** The new word's sound between two states. */
const starting = (before: GameState, next: GameState, reduced = false) =>
  rounded(roundStartSounds(before, next, reduced));
const startsAt = (at: number) => [["round-start", seconds(at), 1]];
const lobby = () =>
  makeState({
    phase: { kind: "lobby" },
    round: null,
    turn: null,
    roundNumber: 0,
  });
/** After round 1. Ana is last, unless the scores are equal: then no card is given. */
const results = (ana: Partial<Player> = {}, others = 5) =>
  makeState({
    phase: { kind: "roundEnd", end: { kind: "nobody" } },
    turn: null,
    players: [
      makePlayer("ana", ana),
      makePlayer("bruno", { score: others }),
      makePlayer("carla", { score: others }),
    ],
    usedWords: ["pão de queijo"],
    nextId: 100,
  });
/** The shop, with `index` buying. */
const shopping = (index: number, option: "common" | "defense" | null = null) =>
  makeState({
    phase: { kind: "shop", order: ["ana", "bruno", "carla"], index, option },
    settings: { ...sampleSettings, shop: true },
    turn: null,
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { score: 10 }),
    ),
    usedWords: ["pão de queijo"],
    nextId: 100,
  });

test("a new game's first word sounds at once, and resuming it is silent", () => {
  const before = lobby();
  const next = after(before, { type: "createGame" });
  expect(next.pauseReasons).toEqual(["manual"]);
  expect(starting(before, next)).toEqual(startsAt(0));
  const resumed = after(next, {
    type: "setPause",
    reason: "manual",
    paused: false,
  });
  expect(resumed.pauseReasons).toEqual([]);
  expect(starting(next, resumed)).toEqual([]);
});

test("Play Again sounds at once, also after a game of one round", () => {
  const podium = after(results(), { type: "endGame" });
  expect(podium.phase.kind).toBe("podium");
  const next = after(podium, { type: "playAgain" });
  expect(next.roundNumber).toBe(podium.roundNumber);
  expect(starting(podium, next)).toEqual(startsAt(0));
});

test("the next round sounds at once, or once the last-place cards have gone", () => {
  const equal = results({}, 0);
  const next = after(equal, { type: "nextRound" });
  expect(next.turn).not.toBeNull();
  expect(starting(equal, next)).toEqual(startsAt(0));

  const cards = after(results(), { type: "nextRound" });
  expect(cards.phase.kind).toBe("roundEnd");
  expect(starting(results(), cards)).toEqual([]);
  const closed = after(cards, { type: "closeLastPlaceCards" });
  expect(starting(cards, closed)).toEqual(startsAt(CLOSE));
  expect(starting(cards, closed, true)).toEqual(startsAt(0));
});

test("the next round sounds after the full-hand choice's scene", () => {
  const hand = held("double", "x-ray", "curse");
  const choosing = after(results({ hand }), { type: "nextRound" });
  const pending = choosing.pendingCards[0]!.id;
  for (const discard of [0, "new"] as const) {
    const next = after(choosing, {
      type: "resolveIncomingCard",
      pending,
      discard,
    });
    expect(next.turn).not.toBeNull();
    const { length } = discardSteps(discard, true);
    expect(starting(choosing, next)).toEqual(startsAt(length));
    expect(starting(choosing, next, true)).toEqual(startsAt(0));
  }
});

test("the next round sounds once the shop closes on its last purchase's Continuar", () => {
  const before = shopping(2, "common");
  const bought = after(before, { type: "shopBuy" });
  expect(starting(before, bought)).toEqual([]);
  const next = after(bought, { type: "shopContinue" });
  expect(next.turn).not.toBeNull();
  expect(starting(bought, next)).toEqual(startsAt(TAP + SHOP_CLOSE));
  expect(starting(bought, next, true)).toEqual(startsAt(0));
});

test("the next round sounds once the shop closes on its last skip", () => {
  const before = shopping(2);
  const next = after(before, { type: "shopSkip" });
  expect(next.turn).not.toBeNull();
  expect(starting(before, next)).toEqual(startsAt(TAP + SHOP_CLOSE));
  expect(starting(before, next, true)).toEqual(startsAt(0));
});

test("the next round sounds once the notice's Continuar has played", () => {
  const notice: GameState = {
    ...shopping(0),
    phase: {
      kind: "shop",
      order: ["ana", "bruno", "carla"],
      index: 3,
      option: null,
      nobodyCanBuy: true,
    },
  };
  const next = after(notice, { type: "closeNobodyCanBuy" });
  expect(next.turn).not.toBeNull();
  expect(starting(notice, next)).toEqual(startsAt(NOTICE_OUT));
  expect(starting(notice, next, true)).toEqual(startsAt(0));
});

test("an undo never sounds a new word", () => {
  const equal = results({}, 0);
  const next = after(equal, { type: "nextRound" });
  expect(starting(next, undone(equal, next))).toEqual([]);

  // Back into a round, from its end and from an early podium.
  const playing = round3({}, { usedWords: ["aeroporto"] });
  for (const action of [
    { type: "guessWord", guess: "aeroporto" },
    { type: "endGame" },
  ] as const) {
    const over = after(playing, action);
    expect(over.turn).toBeNull();
    const back = undone(playing, over);
    expect(back.turn).not.toBeNull();
    expect(starting(over, back)).toEqual([]);
  }

  // The lobby forgets the words, and its undo brings them back.
  const podium = after(results(), { type: "endGame" });
  const reset = after(podium, { type: "backToLobby" });
  expect(reset.usedWords).toEqual([]);
  expect(starting(reset, undone(podium, reset))).toEqual([]);
});

test("nothing else in a round sounds a new word", () => {
  const before = round3();
  for (const next of [
    after(before, wrong),
    pass(before),
    after(before, { type: "guessWord", guess: "aeroporto" }),
    after(before, { type: "setScreenMode", mode: "split" }),
  ])
    expect(starting(before, next)).toEqual([]);
});

test("a sound that waited still starts on time, or is dropped when too late", () => {
  expect(startIn(1, 0)).toBe(1);
  expect(startIn(1, 0.25)).toBe(0.75);
  expect(startIn(1, 1.125)).toBe(0);
  expect(startIn(0, 0.2)).toBe(0);
  expect(startIn(1, 1.25)).toBeNull();
});

test("every sound has its file", () => {
  for (const [name, url] of Object.entries(files))
    expect(url, name).toContain(`${name}.mp3`);
});

describe("timer ticks", () => {
  /** Ana's turn, of 60 s, with `left` still to go. */
  const timed = (left: number, ana: Partial<Player> = {}, bruno = held()) =>
    startTimer(
      game(
        {},
        {
          players: [
            makePlayer("ana", ana),
            makePlayer("bruno", { hand: bruno }),
          ],
        },
      ),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60_000 },
      left * 1000 - 60_000,
    );
  const act = (state: GameState, action: ActionInput, now = 0) =>
    reduce(state, { ...action, now, seed: 1 });
  const ticks = (timer: PublicTimer | null, last = 10, now = 0) =>
    ticksFor(timer, last, now)
      .filter(({ name }) => name === "timer-tick")
      .map(({ at }) => seconds(at));
  const ends = (timer: PublicTimer | null, last = 10, now = 0) =>
    ticksFor(timer, last, now)
      .filter(({ name }) => name === "timer-up")
      .map(({ at }) => seconds(at));
  const each = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => seconds(from + i));
  const letterR: ActionInput = { type: "callLetter", letter: "R" };
  const menu = (paused: boolean): ActionInput => ({
    type: "setPause",
    reason: "menu",
    paused,
  });
  /** Bruno's Pressure lands on Ana, who has a defense and doesn't use it. */
  const pressed = (left: number) =>
    (
      [
        { type: "playCard", player: "bruno", card: "pressure" },
        { type: "chooseTarget", target: "ana" },
        { type: "letAttackThrough" },
      ] satisfies ActionInput[]
    ).reduce<GameState>(
      (state, action) => act(state, action),
      timed(left, { hand: held("shield") }, held("pressure")),
    );

  test("a turn ticks once a second for as long as the host chose", () => {
    const { turnTimer } = timed(60);
    expect(ticks(turnTimer, 10)).toEqual(each(50, 10));
    expect(ticks(turnTimer, 5)).toEqual(each(55, 5));
    expect(ticks(turnTimer, 15)).toEqual(each(45, 15));
    expect(ticks(turnTimer, 0)).toEqual([]);
    expect(ticksFor(turnTimer, 5, 0)[0]).toEqual({
      name: "timer-tick",
      at: 55,
      speed: 1,
    });
  });

  test("only a turn's countdown ticks: a defense, the pause after a miss and the shop are silent", () => {
    const reaction = reacting({ path: "countdown" }, "split", 0);
    expect(reaction.phase.kind).toBe("reaction");
    expect(reaction.countdown?.endsAt).not.toBeNull();
    expect(ticksFor(reaction.countdown, 10, 0)).toEqual([]);
    expect(ticks(reaction.turnTimer)).toEqual([]);
    const missedOne = act(timed(60, { hand: held("second-chance") }), {
      type: "callLetter",
      letter: "Z",
    });
    expect(missedOne.phase.kind).toBe("afterMiss");
    expect(ticksFor(missedOne.countdown, 10, 0)).toEqual([]);
    // The turn that follows still ticks.
    expect(ticks(timed(60).turnTimer)).toEqual(each(50, 10));
  });

  test("each buyer's time in the shop is silent", () => {
    const shop = act(
      makeState({
        settings: { ...sampleSettings, shop: true },
        turn: null,
        phase: { kind: "roundEnd", end: { kind: "nobody" } },
        players: ["ana", "bruno", "carla"].map((id, i) =>
          makePlayer(id, { score: 10 + i, joinedRound: 1 }),
        ),
        nextId: 100,
      }),
      { type: "nextRound" },
    );
    expect(shop.phase.kind).toBe("shop");
    expect(shop.countdown?.endsAt).not.toBeNull();
    expect(ticksFor(shop.countdown, 15, 0)).toEqual([]);
  });

  test("a stopped, missing or finished countdown is silent", () => {
    expect(ticks(null)).toEqual([]);
    expect(ticks(act(timed(8), menu(true)).turnTimer)).toEqual([]);
    expect(ticks(timed(8).turnTimer, 10, 8000)).toEqual([]);
    expect(ticks(timed(8).turnTimer, 10, 9000)).toEqual([]);
  });

  test("a resume ticks only the seconds still to come", () => {
    const paused = act(timed(3.4), menu(true));
    const resumed = act(paused, menu(false), 9000);
    expect(ticks(resumed.turnTimer, 10, 9000)).toEqual([0.4, 1.4, 2.4]);
  });

  test("a letter gives time back, up to the full turn", () => {
    expect(ticks(act(timed(3), letterR).turnTimer)).toEqual(each(3, 10));
    expect(ticks(act(timed(55), letterR).turnTimer)).toEqual(each(50, 10));
  });

  test("Pressure during a turn ticks after its scene, with 5 seconds or less", () => {
    expect(ticks(pressed(40).turnTimer)).toEqual(
      each(cardWait("letThrough") / 1000, 5),
    );
    expect(ticks(pressed(3.4).turnTimer)).toEqual([4.19, 5.19, 6.19]);
  });

  test("a letter under Pressure ticks for the 5 seconds again", () => {
    const state = pressed(40);
    const now = state.turnTimer!.endsAt! - 1000;
    expect(ticks(act(state, letterR, now).turnTimer, 10, now)).toEqual(
      each(0, 5),
    );
  });

  test("the first tick of a whole countdown still plays a moment late, and no other", () => {
    const state = pressed(40);
    const now = state.turnTimer!.endsAt! - 1000;
    const { turnTimer } = act(state, letterR, now);
    expect(ticks(turnTimer, 10, now + 30)).toEqual([
      -0.03, 0.97, 1.97, 2.97, 3.97,
    ]);
    expect(ticks(turnTimer, 10, now + 1030)).toEqual([0.97, 1.97, 2.97]);
  });

  test("the pause after a wiped All or Nothing is silent", () => {
    const bet = act(
      timed(60, {
        hand: held("all-or-nothing", "second-chance"),
        score: 10,
        roundPoints: 4,
      }),
      { type: "playCard", player: "ana", card: "all-or-nothing" },
    );
    const { phase, countdown } = act(bet, {
      type: "judgeGuess",
      correct: false,
    });
    expect(phase.kind).toBe("afterMiss");
    expect(countdown?.endsAt).not.toBeNull();
    expect(ticksFor(countdown, 10, 0)).toEqual([]);
  });

  test("a held turn ticks nothing until its scene ends", () => {
    const { turnTimer } = holdTurnTimer(timed(4.2), 3000, 0);
    expect(ticks(turnTimer)).toEqual(each(3.2, 4));
  });

  test("an undo ticks what the time it brings back has left", () => {
    const before = timed(3.4);
    const next = act(act(before, letterR), {
      type: "setTickSeconds",
      seconds: 5,
    });
    const back = restore({ state: before, at: 0 }, next, 2000);
    expect(ticks(back.turnTimer, 10, 2000)).toEqual([0.4, 1.4, 2.4]);
    expect(back.settings.tickSeconds).toBe(5);
  });

  test("the buzzer sounds once as a turn reaches zero, with the ticks on or off", () => {
    const { turnTimer } = timed(60);
    expect(ends(turnTimer)).toEqual([60]);
    expect(ends(turnTimer, 0)).toEqual([60]);
    // The other countdowns end with no buzzer.
    expect(ends(reacting({ path: "countdown" }, "split", 0).countdown)).toEqual(
      [],
    );
    expect(ends(pressed(40).turnTimer)).toEqual([8.79]);
    expect(ends(act(timed(3), letterR).turnTimer)).toEqual([13]);
  });

  test("the buzzer is silent while stopped and doesn't sound again after zero", () => {
    expect(ends(null)).toEqual([]);
    const paused = act(timed(8), menu(true));
    expect(ends(paused.turnTimer)).toEqual([]);
    expect(ends(act(paused, menu(false), 9000).turnTimer, 10, 9000)).toEqual([
      8,
    ]);
    expect(ends(timed(8).turnTimer, 10, 9000)).toEqual([]);
    // The menu opened and closed while the turn waits at zero.
    const atZero = act(act(timed(8), menu(true), 9000), menu(false), 12_000);
    expect(ends(atZero.turnTimer, 10, 12_000)).toEqual([]);
  });
});

describe("the shop's buyers", () => {
  const buying = (before: GameState, next: GameState, reduced = false) =>
    rounded(buyerSounds(hostView(before), hostView(next), reduced));
  const popAt = (at: number) => [["turn-change", seconds(at), 1]];
  /** Round 1 over with equal scores, so no last-place card comes first. */
  const ended = () =>
    makeState({
      settings: { ...sampleSettings, shop: true },
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
      turn: null,
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { score: 10 }),
      ),
      usedWords: ["pão de queijo"],
      nextId: 100,
    });

  test("each new buyer pops once their scene ends", () => {
    const results = ended();
    const open = after(results, { type: "nextRound" });
    expect(open.phase.kind).toBe("shop");
    expect(buying(results, open)).toEqual(popAt(0));

    const skipped = after(shopping(0), { type: "shopSkip" });
    expect(buying(shopping(0), skipped)).toEqual(
      popAt(
        hostView(skipped).events.reduce(
          (sum, e) => sum + sceneSeconds(e, hostView(skipped), false),
          0,
        ),
      ),
    );

    // A purchase waits on its buyer: the next one comes with Continuar.
    const before = shopping(0, "common");
    const bought = after(before, { type: "shopBuy" });
    expect(buying(before, bought)).toEqual([]);
    const next = after(bought, { type: "shopContinue" });
    expect(buying(bought, next)).toEqual(popAt(TAP + ROLL));
    expect(buying(bought, next, true)).toEqual(popAt(0));
    expect(allOf(hostView(next))).toEqual([]);

    const left = after(shopping(0), { type: "playerLeaves", player: "ana" });
    expect(left.phase).toMatchObject({ kind: "shop", index: 0 });
    expect(buying(shopping(0), left)).toEqual(popAt(0));
  });

  test("a broke player's turn pops too, with no clock", () => {
    const before = shopping(0);
    const broke = {
      ...before,
      players: before.players.map((p) =>
        p.id === "bruno" ? { ...p, score: 0 } : p,
      ),
    };
    const next = after(broke, { type: "shopSkip" });
    expect(next.phase).toMatchObject({ kind: "shop", index: 1 });
    expect(next.countdown).toBeNull();
    // After the skip's scene, as any buyer.
    const view = hostView(next);
    expect(buying(broke, next)).toEqual(
      popAt(
        view.events.reduce((sum, e) => sum + sceneSeconds(e, view, false), 0),
      ),
    );
  });

  test("the nobody-can-buy notice has no pop", () => {
    const results = ended();
    const poor = {
      ...results,
      players: results.players.map((p) => ({ ...p, score: 0 })),
    };
    const notice = after(poor, { type: "nextRound" });
    expect(notice.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    expect(buying(poor, notice)).toEqual([]);

    // The last one who could pay leaves.
    const last = shopping(0);
    const alone = {
      ...last,
      players: last.players.map((p) =>
        p.id === "ana" ? p : { ...p, score: 0 },
      ),
    };
    const left = after(alone, { type: "playerLeaves", player: "ana" });
    expect(left.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    expect(buying(alone, left)).toEqual([]);
  });

  test("an undo in the shop is silent", () => {
    const first = shopping(0);
    const second = after(first, { type: "shopSkip" });
    expect(buying(second, undone(first, second))).toEqual([]);

    const bought = after(shopping(0, "common"), { type: "shopBuy" });
    const next = after(bought, { type: "shopContinue" });
    expect(buying(next, undone(bought, next))).toEqual([]);

    const last = shopping(2);
    const round = after(last, { type: "shopSkip" });
    expect(round.phase.kind).toBe("turn");
    expect(buying(round, undone(last, round))).toEqual([]);

    const results = ended();
    const open = after(results, { type: "nextRound" });
    expect(buying(open, undone(results, open))).toEqual([]);
  });

  test("the same view twice is silent", () => {
    expect(buying(shopping(1), shopping(1))).toEqual([]);
  });

  test("a pause and resume in the shop is silent", () => {
    const pause = (state: GameState, paused: boolean) =>
      after(state, { type: "setPause", reason: "manual", paused });
    const paused = pause(shopping(1), true);
    expect(buying(shopping(1), paused)).toEqual([]);
    expect(buying(paused, pause(paused, false))).toEqual([]);
  });

  test("the round after the shop gets round-start and no pop", () => {
    for (const option of [null, "common"] as const) {
      const buyer = shopping(2, option);
      const before = option ? after(buyer, { type: "shopBuy" }) : buyer;
      const next = after(before, {
        type: option ? "shopContinue" : "shopSkip",
      });
      expect(next.turn).not.toBeNull();
      expect(buying(before, next)).toEqual([]);
      expect(starting(before, next)).toHaveLength(1);
    }
    const poor = {
      ...ended(),
      players: ended().players.map((p) => ({ ...p, score: 0 })),
    };
    const notice = after(poor, { type: "nextRound" });
    const round = after(notice, { type: "closeNobodyCanBuy" });
    expect(round.turn).not.toBeNull();
    expect(buying(notice, round)).toEqual([]);
    expect(starting(notice, round)).toHaveLength(1);
  });
});

/** Ana attacks Bruno, who holds `bruno`; Carla, unless `two`, holds nothing. */
const aimed = (
  bruno: (CardId | HeldCard)[],
  { card = "block" as CardId, two = false } = {},
) => {
  const hand = bruno.map((c) => (typeof c === "string" ? toHeldCard(c) : c));
  const start = round3({ hand: held(card) });
  const players = start.players
    .filter((p) => !two || p.id !== "carla")
    .map((p) => (p.id === "bruno" ? { ...p, hand } : p));
  const attack: ActionInput[] = [
    { type: "playCard", player: "ana", card },
    { type: "chooseTarget", target: "bruno" },
  ];
  return attack.reduce(after, { ...start, players });
};

describe("an attack that lands", () => {
  const hits = (state: GameState, reduced = false) =>
    allOf(hostView(state), reduced).filter(([name]) => name === "attack-hit");
  /** The sound starts this long before the impact. */
  const hitAt = (impact: number) => [["attack-hit", seconds(impact - 0.3), 1]];

  test("with no defense, it sounds as the card flies, with its chord on the target's name", () => {
    const hit = aimed([]);
    expect(kinds(hostView(hit))).toEqual(["attackHit"]);
    expect(hits(hit)).toEqual(hitAt(DIRECT_HIT));
  });

  test("let through after a countdown, its chord comes at the clash", () => {
    const reaction = aimed(["shield"]);
    expect(reaction.phase.kind).toBe("reaction");
    expect(hits(reaction)).toEqual([]);
    const hit = after(reaction, { type: "letAttackThrough" });
    expect(hits(hit)).toEqual(hitAt(HIT_CLASH));
  });

  test("a Shield or a Capture is no hit", () => {
    for (const card of ["shield", "capture"] as const) {
      const defended = after(aimed([card]), { type: "playDefense", card });
      expect(kinds(hostView(defended))).toContain("attackDefended");
      expect(hits(defended)).toEqual([]);
    }
  });

  test("sent back by a Reverse, it waits for the Reverse's scene", () => {
    const back = after(aimed(["reverse"]), {
      type: "playDefense",
      card: "reverse",
    });
    expect(kinds(hostView(back))).toEqual(["attackRedirected", "attackHit"]);
    expect(hits(back)).toEqual(hitAt(REVERSE_LENGTH + DIRECT_HIT));
  });

  test("sent back by a Deflect with nobody to pick, it waits for the fall", () => {
    const back = after(aimed(["deflect"], { two: true }), {
      type: "playDefense",
      card: "deflect",
    });
    expect(kinds(hostView(back))).toEqual(["attackRedirected", "attackHit"]);
    expect(hits(back)).toEqual(hitAt(FALLBACK_LENGTH + DIRECT_HIT));
  });

  test("on a Deflect's picked target, it waits for nothing", () => {
    const picking = after(aimed(["deflect"]), {
      type: "playDefense",
      card: "deflect",
    });
    expect(picking.phase.kind).toBe("choosingRedirectTarget");
    expect(hits(picking)).toEqual([]);
    const hit = after(picking, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    expect(kinds(hostView(hit))).toEqual(["attackHit"]);
    expect(hits(hit)).toEqual(hitAt(DIRECT_HIT));
  });

  test("sent back when the only one left to pick leaves, it flies at once", () => {
    const picking = after(aimed(["deflect"]), {
      type: "playDefense",
      card: "deflect",
    });
    const left = after(picking, { type: "playerLeaves", player: "carla" });
    expect(kinds(hostView(left))).toContain("attackHit");
    expect(hits(left)).toEqual(hitAt(DIRECT_HIT));
  });

  test("Card Steal sounds once as it lands, and the stolen card only arrives", () => {
    const xRay = { ...toHeldCard("x-ray"), faceUp: true };
    const toll = { ...toHeldCard("toll"), faceUp: true };
    const stealing = aimed([xRay, toll], { card: "card-steal" });
    expect(stealing.phase.kind).toBe("choosingSteal");
    expect(hits(stealing)).toEqual(hitAt(DIRECT_HIT));
    const stolen = after(stealing, {
      type: "chooseSteal",
      from: "bruno",
      card: "x-ray",
    });
    expect(allOf(hostView(stolen))).toEqual([
      ["card-arrive", seconds(HOME_LANDS_AT), 1],
    ]);
  });

  test("a steal with no pick arrives after the attack's scenes", () => {
    const xRay = { ...toHeldCard("x-ray"), faceUp: true };
    const card = "card-steal";
    const landing = (state: GameState) =>
      only(hostView(state), ["card-arrive"]);
    const arrives = (at: number) => [
      ["card-arrive", seconds(at + HOME_LANDS_AT), 1],
    ];
    const direct = aimed([xRay], { card });
    expect(hits(direct)).toEqual(hitAt(DIRECT_HIT));
    expect(landing(direct)).toEqual(arrives(DIRECT_LENGTH));
    const through = after(aimed(["shield"], { card }), {
      type: "letAttackThrough",
    });
    expect(landing(through)).toEqual(arrives(HIT_LENGTH));
  });

  test("with reduced motion, it sounds at once", () => {
    expect(hits(aimed([]), true)).toEqual([["attack-hit", 0, 1]]);
    const hit = after(aimed(["shield"]), { type: "letAttackThrough" });
    expect(hits(hit, true)).toEqual([["attack-hit", 0, 1]]);
    const back = after(aimed(["reverse"]), {
      type: "playDefense",
      card: "reverse",
    });
    expect(hits(back, true)).toEqual([["attack-hit", 0, 1]]);
  });
});

describe("an attack opens and waits for a defense", () => {
  /** Ana, holding `ana` too, attacks with `card`; Bruno holds `bruno`, Carla `carla`. */
  const start = (
    bruno: CardId[],
    {
      card = "block" as CardId,
      ana = [] as CardId[],
      carla = [] as CardId[],
      two = false,
    } = {},
  ) => {
    const begin = round3({ hand: held(card, ...ana) });
    const hands: Record<string, CardId[]> = { bruno, carla };
    return {
      ...begin,
      players: begin.players
        .filter((p) => !two || p.id !== "carla")
        .map((p) =>
          p.id === "ana" ? p : { ...p, hand: held(...hands[p.id]!) },
        ),
    };
  };
  const play = (state: GameState, card: CardId = "block") =>
    after(state, { type: "playCard", player: "ana", card });
  const pick = (state: GameState, target = "bruno") =>
    after(state, { type: "chooseTarget", target });
  const opening = (state: GameState, reduced = false) => {
    const view = hostView(state);
    return rounded(
      view.events.flatMap((e) => attackOpenSounds(e, view, reduced)),
    );
  };
  const warning = (before: GameState, next: GameState, reduced = false) =>
    rounded(attackWarningSounds(hostView(before), hostView(next), reduced));
  const sword = [["attack-open", 0.79, 1]];
  const warnAt = (at: number) => [["attack-warning", seconds(at), 1]];

  test.each(["block", "curse", "toll", "card-steal", "pressure"] as const)(
    "%s opens its board with the sword",
    (card) => {
      const begin = start([], { card });
      // Card Steal needs a face-up card to take.
      const bruno = { ...toHeldCard("x-ray"), faceUp: true };
      const ready =
        card === "card-steal"
          ? {
              ...begin,
              players: begin.players.map((p) =>
                p.id === "bruno" ? { ...p, hand: [bruno] } : p,
              ),
            }
          : begin;
      const played = play(ready, card);
      expect(played.phase.kind).toBe("choosingTarget");
      expect(opening(played)).toEqual(sword);
      // No board with reduced motion.
      expect(opening(played, true)).toEqual([]);
    },
  );

  test.each(["banned-letter", "x-ray", "double"] as const)(
    "%s has no board and no sword",
    (card) => {
      expect(opening(play(start([], { card }), card))).toEqual([]);
    },
  );

  test("another player's Pressure has no board and no sword", () => {
    const begin = start(["pressure"]);
    const played = after(begin, {
      type: "playCard",
      player: "bruno",
      card: "pressure",
    });
    expect(played.phase.kind).toBe("choosingTarget");
    expect(opening(played)).toEqual([]);
  });

  test("a pick on a player with a defense opens the countdown with the low hit", () => {
    const aiming = play(start(["shield"]));
    const reaction = pick(aiming);
    expect(reaction.phase.kind).toBe("reaction");
    expect(warning(aiming, reaction)).toEqual(warnAt(PICK_AFTER));
    expect(warning(aiming, reaction, true)).toEqual(warnAt(0));
  });

  test("a pick on a player with no defense has no countdown and no low hit", () => {
    const aiming = play(start([]));
    expect(warning(aiming, pick(aiming))).toEqual([]);
  });

  test("the same low hit whatever the defense", () => {
    for (const card of ["shield", "capture", "reverse", "deflect"] as const) {
      const aiming = play(start([card]));
      expect(warning(aiming, pick(aiming))).toEqual(warnAt(PICK_AFTER));
      // Nothing tells the defense before it is played.
      const names = allOf(hostView(pick(aiming))).map(([name]) => name);
      expect(names.filter((n) => String(n).startsWith("defense"))).toEqual([]);
    }
  });

  test("a Reverse onto a defended attacker plays it as its scene ends", () => {
    const reaction = pick(play(start(["reverse"], { ana: ["shield"] })));
    const back = after(reaction, { type: "playDefense", card: "reverse" });
    expect(back.phase.kind).toBe("reaction");
    expect(warning(reaction, back)).toEqual(warnAt(REVERSE_LENGTH));
    expect(warning(reaction, back, true)).toEqual(warnAt(0));
  });

  test("a Deflect with nobody to pick plays it after the fall", () => {
    const reaction = pick(
      play(start(["deflect"], { ana: ["shield"], two: true })),
    );
    const back = after(reaction, { type: "playDefense", card: "deflect" });
    expect(back.phase.kind).toBe("reaction");
    expect(warning(reaction, back)).toEqual(warnAt(FALLBACK_LENGTH));
  });

  test("a Deflect's pick plays it once the new target is picked", () => {
    const reaction = pick(play(start(["deflect"], { carla: ["shield"] })));
    const picking = after(reaction, { type: "playDefense", card: "deflect" });
    expect(picking.phase.kind).toBe("choosingRedirectTarget");
    expect(warning(reaction, picking)).toEqual([]);
    const next = after(picking, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    expect(next.phase.kind).toBe("reaction");
    expect(warning(picking, next)).toEqual(warnAt(PICK_AFTER));
  });

  test("a pause and its resume, a defense, letting it through: no low hit", () => {
    const reaction = pick(play(start(["shield"])));
    const paused = after(reaction, {
      type: "setPause",
      reason: "manual",
      paused: true,
    });
    expect(warning(reaction, paused)).toEqual([]);
    const resumed = after(paused, {
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    expect(warning(paused, resumed)).toEqual([]);
    const defended = after(reaction, { type: "playDefense", card: "shield" });
    expect(warning(reaction, defended)).toEqual([]);
    const through = after(reaction, { type: "letAttackThrough" });
    expect(warning(reaction, through)).toEqual([]);
  });

  test.each([false, true])(
    "each face-down defense turns with the same sound, at its time (reduced motion: %s)",
    (reduced) => {
      const turns = (bruno: CardId[], late = 0) => {
        const view = hostView(pick(play(start(bruno))));
        const now = view.countdown!.heldUntil! - revealWait(bruno.length);
        return rounded(
          view.events.flatMap((e) =>
            soundsFor(e, view, reduced, false, now + late),
          ),
        );
      };
      for (const card of ["shield", "capture", "reverse", "deflect"] as const)
        expect(turns([card])).toEqual([["card-turn", seconds(1.37), 1]]);
      expect(turns(["shield", "reverse", "capture"])).toEqual(
        [1.37, 1.61, 1.85].map((at) => ["card-turn", seconds(at), 1]),
      );
      // The board was still opening: the sound comes as the card turns.
      expect(turns(["shield"], 250)).toEqual([["card-turn", seconds(1.12), 1]]);
    },
  );

  test("an undo back into a countdown is silent", () => {
    const reaction = pick(play(start(["shield"])));
    // A second into the countdown, Bruno defends; the undo brings back 4 s.
    const now = reaction.countdown!.heldUntil! + 1000;
    const defended = reduce(reaction, {
      type: "playDefense",
      card: "shield",
      now,
      seed: 1,
    });
    const back = restore({ state: reaction, at: now }, defended, now);
    expect(back.phase.kind).toBe("reaction");
    expect(warning(defended, back)).toEqual([]);
  });
});

describe("a defense is used", () => {
  const defend = (state: GameState, card: DefenseCardId) =>
    after(state, { type: "playDefense", card });
  const heard = (state: GameState, reduced = false) =>
    allOf(hostView(state), reduced);
  const at = (name: string, when: number) => [name, seconds(when), 1];
  const returned = at("defense-return", CLASH);
  const turned = at("card-turn", REVERSE_TURN_AT);
  // Ana's Shield turns up after the Reverse's scene and the suspense.
  const revealed = at("card-turn", 2.03 + 0.8);
  const silentUndo = (before: GameState, next: GameState) =>
    expect(allOf(hostView(undone(before, next)))).toEqual([]);
  /** Ana also holds a Shield when the attack comes back. */
  const shielded = (state: GameState) => ({
    ...state,
    players: state.players.map((p) =>
      p.id === "ana" ? { ...p, hand: held("shield") } : p,
    ),
  });

  test("a Shield clangs at the clash, and there is no hit", () => {
    const before = aimed(["shield"]);
    const next = defend(before, "shield");
    expect(heard(next)).toEqual([at("defense-block", DEFENDED_CLASH)]);
    silentUndo(before, next);
  });

  test("a Capture swallows it at the clash, and there is no hit", () => {
    const before = aimed(["capture"]);
    const next = defend(before, "capture");
    expect(heard(next)).toEqual([at("defense-capture", DEFENDED_CLASH)]);
    silentUndo(before, next);
  });

  test("a Reverse onto a defended attacker sends it back and turns, then the defense turns up", () => {
    const before = shielded(aimed(["reverse"]));
    const next = defend(before, "reverse");
    expect(next.phase.kind).toBe("reaction");
    expect(heard(next)).toEqual([returned, turned, revealed]);
    silentUndo(before, next);
  });

  test("a Deflect sends it off without a turn, and the pick only hits", () => {
    const before = aimed(["deflect"]);
    const picking = defend(before, "deflect");
    expect(picking.phase.kind).toBe("choosingRedirectTarget");
    expect(heard(picking)).toEqual([returned]);
    silentUndo(before, picking);
    const hit = after(picking, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    expect(heard(hit)).toEqual([at("attack-hit", DIRECT_HIT - 0.3)]);
  });

  test("a Deflect with nobody to pick sends it back, then it hits after the fall", () => {
    const next = defend(aimed(["deflect"], { two: true }), "deflect");
    expect(heard(next)).toEqual([
      returned,
      at("attack-hit", FALLBACK_LENGTH + DIRECT_HIT - 0.3),
    ]);
  });

  test("a Reverse onto an undefended attacker sends it back, turns, then hits", () => {
    const next = defend(aimed(["reverse"]), "reverse");
    expect(heard(next)).toEqual([
      returned,
      turned,
      at("attack-hit", REVERSE_LENGTH + DIRECT_HIT - 0.3),
    ]);
  });

  test("in a chain, each defense sounds only in its own action", () => {
    const reversed = defend(shielded(aimed(["reverse"])), "reverse");
    expect(heard(reversed)).toEqual([returned, turned, revealed]);
    const blocked = defend(reversed, "shield");
    expect(heard(blocked)).toEqual([at("defense-block", DEFENDED_CLASH)]);
  });

  test("with reduced motion, each sounds at once and a Reverse doesn't turn", () => {
    const now = (name: string) => [name, 0, 1];
    expect(heard(defend(aimed(["shield"]), "shield"), true)).toEqual([
      now("defense-block"),
    ]);
    expect(heard(defend(aimed(["capture"]), "capture"), true)).toEqual([
      now("defense-capture"),
    ]);
    const reversed = defend(shielded(aimed(["reverse"])), "reverse");
    expect(heard(reversed, true)).toEqual([now("defense-return"), revealed]);
    const deflected = defend(aimed(["deflect"]), "deflect");
    expect(heard(deflected, true)).toEqual([now("defense-return")]);
    const back = defend(aimed(["reverse"]), "reverse");
    expect(heard(back, true)).toEqual([
      now("defense-return"),
      now("attack-hit"),
    ]);
  });
});

test("the podium's groups rise each higher than the one before, then the winner has its own sounds", () => {
  expect(podium([10, 50, 30, 20, 40])).toEqual([
    ["pedestal-rise", 0.9, 1],
    ["pedestal-rise", 2, 1.12],
    ["pedestal-rise", 3.15, 1.26],
    ["pedestal-rise", 4.5, 1.5],
    ["podium-roll", 6.25, 1],
    ["podium-win", 8.25, 1],
  ]);
});

test("tied players rise to one sound, also as winners", () => {
  expect(podium([10, 10, 30, 30]).map(([name, at]) => [name, at])).toEqual([
    ["pedestal-rise", 0.9],
    ["podium-roll", 2.4],
    ["podium-win", 4.4],
  ]);
});

test("podium groups that start almost together make one sound", () => {
  const eight = podium([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(eight.filter(([name]) => name === "pedestal-rise")).toEqual([
    ["pedestal-rise", 0.9, 1],
    ["pedestal-rise", 2.3, 1.12],
    ["pedestal-rise", 3.45, 1.26],
    ["pedestal-rise", 4.8, 1.5],
  ]);
});

test("with everyone tied only the winners' sounds play", () => {
  expect(podium([5, 5, 5])).toEqual([
    ["podium-roll", 0.9, 1],
    ["podium-win", 2.9, 1],
  ]);
});

test("with reduced motion the podium plays only the win, at once", () => {
  expect(podium([10, 20, 30], true)).toEqual([["podium-win", 0, 1]]);
});

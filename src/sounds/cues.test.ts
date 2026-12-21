import { expect, test } from "vitest";

import { letterSteps } from "../animations/anim-letter.timing";
import { endedSeconds } from "../animations/anim-played-card.timing";
import { roundEndSteps } from "../animations/anim-round-end.timing";
import { toHeldCard } from "../engine/hand";
import { reduce } from "../engine/reduce";
import type {
  ActionInput,
  CardId,
  GameState,
  Letter,
  Player,
  PublicGameEvent,
  PublicView,
} from "../engine/types";
import { hostView } from "../engine/view";
import { positionsOf } from "../engine/word";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { files, soundsFor, startIn, type Cue } from "./cues";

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
  rounded(view.events.flatMap((event) => soundsFor(event, view, reduced)));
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
  expect(view.events.at(-1)).toMatchObject({ fullHand: true });
  expect(streakOf(view)).toEqual([
    ["streak-step", 2.9, 1.26],
    ["streak-full", 4.4, 1],
  ]);
});

test("a prize card after the streak's adds no sound", () => {
  const view = call(game({ streak: 2 }, { prizePosition: 2 }), "R");
  expect(view.events.slice(1)).toMatchObject([
    { source: "streak" },
    { source: "prize" },
  ]);
  // The star's diamond, and the scene's end, come 0.1 s sooner.
  expect(streakOf(view)).toEqual([
    ["streak-step", 2.8, 1.26],
    ["streak-full", 4.3, 1],
  ]);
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

/** How long the results of a guess play, before its card. */
const resultsOf = (view: PublicView) => {
  const event = view.events.find((e) => e.kind === "roundEnded")!;
  return roundEndSteps({
    end: event.end,
    revealed: event.revealed.length,
    players: view.players.length,
    freeCard: (view.afterRound?.lastPlace.length ?? 0) > 0,
  }).length;
};

test("a right guess that fills the streak plays the fanfare after the results", () => {
  const view = guess(game({ streak: 2 }));
  expect(kinds(view)).toEqual(["roundEnded", "cardEarned"]);
  expect(allOf(view)).toEqual([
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
  const before = endedSeconds(ended, view.events) + resultsOf(view);
  expect(allOf(view)).toEqual([
    ["streak-full", seconds(before + 0.4), 1],
    ["card-turn", seconds(before + 1.3), 1],
  ]);
});

test("a wrong letter has no streak sounds", () => {
  expect(streakOf(call(game({ streak: 2 }), "Z"))).toEqual([]);
});

test("a card that isn't the streak's is silent", () => {
  const sources = [
    "start",
    "prize",
    "lastPlace",
    "shop",
    "capture",
    "steal",
  ] as const;
  for (const source of sources)
    expect(
      hear({
        id: 1,
        kind: "cardEarned",
        player: "ana",
        card: { faceDown: true },
        source,
        fullHand: false,
      }),
      source,
    ).toEqual([]);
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
    ["streak-full", 0, 1],
  ]);
});

test("other events are silent", () => {
  expect(
    hear({ id: 1, kind: "cardPlayed", player: "ana", card: "x-ray", index: 0 }),
  ).toEqual([]);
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

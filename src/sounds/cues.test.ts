import { expect, test } from "vitest";

import type { PublicGameEvent } from "../engine/types";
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
) => soundsFor(event, { prizePosition }, reduced);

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
